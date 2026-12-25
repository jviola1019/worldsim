/**
 * Nomadic bands (individual-level hunter-gatherer groups).
 *
 * Bands wander toward richer foraging grounds, hunt real herds, grow or
 * starve, split when large (daughter bands either stay in the tribe or found
 * a new one), and settle — becoming villages — with a probability that rises
 * with local richness (fish, rivers, game) and sharply once agriculture is
 * known. This is how civilizations spread across an empty planet.
 */
import { paceMult } from '../sim/pace';
import { record, transfer, residents } from './ledger';
import type { Sim } from '../sim/context';
import type { Band, Civ, Settlement, SpeciesKey } from '../sim/types';
import { AGE_BANDS, BALANCE } from '../config/balance';
import { clamp, clamp01 } from '../core/math';
import { forageCapacity } from '../economy/production';
import { huntHerds } from '../ecology/ecology';
import { absorbPerson, createPerson, phonOfCulture } from './persons';
import { emptyFlows, healthIndices, individualMonth, membersToCohorts, mortalitySchedule, tfrFor } from './demography';
import { createCiv, killCiv } from '../civilizations/civ';
import { foundSettlement } from '../civilizations/settlement';
import { revealAround } from '../civilizations/knowledge';
import { logEvent } from '../history/events';
import type { Rng } from '../core/rng';
import { TERRAIN, isWaterTerrain } from '../world/terrain';
import { createLeader, crown, handleVacancy, pickHeir } from '../politics/succession';
import { createCulture } from '../civilizations/civ';
import { TICKS_PER_MONTH, TICKS_PER_YEAR } from '../core/time';

export type AgeBand = 'child' | 'young' | 'adult' | 'elder';
export interface PersonChoice { female: boolean; age: AgeBand }
/** What a tap with the Humans tool places: one person, by chance, or a tribe of about 20. */
export type Placing = 'one' | 'tribe';
/** Founders: the ages a placed person can be drawn at (inclusive). */
const AGE_RANGE: Record<AgeBand, [number, number]> = { child: [5, 12], young: [16, 25], adult: [26, 45], elder: [55, 70] };

/** Somebody by chance: woman or man is a fair coin, most are young adults (45 % young, 35 % adult, 12 % child, 8 % elder). */
export function rollPerson(rng: Rng): PersonChoice {
  const female = rng.chance(0.5), r = rng.float();
  return { female, age: r < 0.45 ? 'young' : r < 0.8 ? 'adult' : r < 0.92 ? 'child' : 'elder' };
}

/** `fixed` makes a band of one person with that sex and age (placePerson founding a tribe). */
export function spawnBand(sim: Sim, x: number, y: number, species: SpeciesKey, size: number, civ?: Civ, quiet = false, fixed?: { female: boolean; age: number }): Band | null {
  const w = sim.w;
  const m = w.map;
  if (!m.inBounds(x, y) || m.isWater(m.idx(x, y))) return null;
  const c = civ ?? createCiv(sim, { species, x, y, quiet, cause: 'A band of people gathered here' });
  const b: Band = {
    id: ++w.ids.band,
    civId: c.id,
    species,
    x: x + 0.5,
    y: y + 0.5,
    tx: x + 0.5,
    ty: y + 0.5,
    members: [],
    food: size * 0.4,
    cultureId: c.cultureId,
    languageId: c.languageId,
    religionId: 0,
    think: 0,
    founded: sim.year,
  };
  w.bands.set(b.id, b);
  c.bands.push(b.id);
  const adults: number[] = [];
  for (let k = 0; k < size; k++) {
    const age = fixed ? fixed.age : k < size * 0.35 ? sim.rng.int(0, 14) : sim.rng.int(15, 45);
    const p = createPerson(sim, { born: sim.year - age, female: fixed?.female, species, civId: c.id, bandId: b.id, cultureId: c.cultureId, religionId: 0, job: age < 10 ? 'child' : 'forager' });
    b.members.push(p.id);
    if (age >= 16) adults.push(p.id);
  }
  // pair up some adults
  const F = adults.map((id) => w.persons.get(id)!).filter((p) => p.female);
  const M = adults.map((id) => w.persons.get(id)!).filter((p) => !p.female);
  for (let k = 0; k < Math.min(F.length, M.length); k++) {
    F[k].spouseId = M[k].id;
    M[k].spouseId = F[k].id;
  }
  if (!c.rulerId) {
    const elder = adults.map((id) => w.persons.get(id)!).sort((a, b2) => a.born - b2.born)[0];
    if (elder) crown(sim, c, elder, 'founded');
  }
  revealAround(sim, c, x, y, 8);
  return b;
}

/**
 * Places one person on dry land: the chosen one, or somebody by chance (rollPerson). They join the nearest same-species band or
 * settlement whose centre is within founderJoinRadius (on a tie, a band before a settlement, then the lowest id),
 * or else found a new tribe. Draws only from sim.rng.
 */
export function placePerson(sim: Sim, x: number, y: number, species: SpeciesKey, chosen?: PersonChoice): { joined: 'band' | 'settlement' | 'new'; groupId: number } | null {
  const w = sim.w;
  const m = w.map;
  if (!m.inBounds(x, y) || m.isWater(m.idx(x, y))) return null;
  const choice = chosen ?? rollPerson(sim.rng);
  const [lo, hi] = AGE_RANGE[choice.age];
  const age = sim.rng.int(lo, hi);
  const groups: { joined: 'band' | 'settlement'; id: number; gx: number; gy: number }[] = [];
  for (const b of w.bands.values()) if (b.species === species) groups.push({ joined: 'band', id: b.id, gx: b.x, gy: b.y });
  for (const s of w.settlements.values()) if (w.civs.get(s.civId)?.species === species) groups.push({ joined: 'settlement', id: s.id, gx: s.x + 0.5, gy: s.y + 0.5 });
  const R2 = BALANCE.founderJoinRadius ** 2;
  const hit = groups
    .map((g) => ({ ...g, d2: (g.gx - x - 0.5) ** 2 + (g.gy - y - 0.5) ** 2 }))
    .filter((g) => g.d2 <= R2)
    .sort((a, b) => a.d2 - b.d2 || (a.joined === b.joined ? 0 : a.joined === 'band' ? -1 : 1) || a.id - b.id)[0];
  if (hit?.joined === 'band') {
    const b = w.bands.get(hit.id)!;
    const p = createPerson(sim, { born: sim.year - age, female: choice.female, species, civId: b.civId, bandId: b.id, cultureId: b.cultureId, religionId: b.religionId, job: age < 10 ? 'child' : 'forager' });
    b.members.push(p.id);
    return { joined: 'band', groupId: b.id };
  }
  if (hit?.joined === 'settlement') {
    const s = w.settlements.get(hit.id)!;
    const civ = w.civs.get(s.civId)!;
    if (s.mode === 'cohort') {
      s.cohorts[Math.min(AGE_BANDS - 1, Math.floor(age / 5))]++;
    } else {
      const p = createPerson(sim, { born: sim.year - age, female: choice.female, species, civId: civ.id, settlementId: s.id, bandId: 0, cultureId: s.cultures[0]?.id ?? civ.cultureId, religionId: s.religions[0]?.id ?? 0 });
      s.members.push(p.id);
    }
    s.pop++;
    return { joined: 'settlement', groupId: s.id };
  }
  const b = spawnBand(sim, x, y, species, 1, undefined, false, { female: choice.female, age });
  return b ? { joined: 'new', groupId: b.id } : null;
}

/**
 * Founders: small human bands that meet merge into the larger, once a year at month 0 (before the bands' monthly life).
 * Bands are taken in id order and each takes part in at most one merge a year. A pair merges when the bands are
 * within bandMergeRadius (Euclidean, as placePerson measures) and the smaller has fewer than bandMergeSize members;
 * on equal sizes the higher id is the smaller. Draws no RNG.
 */
export function mergeSmallBands(sim: Sim): void {
  const w = sim.w;
  const R2 = BALANCE.bandMergeRadius ** 2;
  const ids = [...w.bands.keys()].sort((p, q) => p - q);
  const used = new Set<number>();
  for (const aid of ids) {
    const a = w.bands.get(aid);
    if (!a || used.has(aid) || a.species !== 'human') continue;
    for (const bid of ids) {
      const b = w.bands.get(bid);
      if (!b || bid <= aid || used.has(bid) || b.species !== 'human') continue;
      if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > R2) continue;
      const small = a.members.length < b.members.length ? a : b;
      const large = small === a ? b : a;
      if (small.members.length >= BALANCE.bandMergeSize) continue;
      mergeBand(sim, small, large);
      used.add(aid);
      used.add(bid);
      break;
    }
  }
}

/** The smaller band's people, food and place in the ledger go to the larger; an emptied tribe ends as merged. */
function mergeBand(sim: Sim, small: Band, large: Band): void {
  const w = sim.w;
  const n = small.members.length;
  const moved = small.members.slice();
  for (const id of moved) {
    const p = w.persons.get(id);
    if (p) {
      p.bandId = large.id;
      p.civId = large.civId;
      p.cultureId = large.cultureId;
    }
  }
  large.members.push(...moved);
  large.food += small.food;
  small.members = [];
  transfer(sim, small.civId, large.civId, n);
  removeBand(sim, small);
  const smallCiv = w.civs.get(small.civId);
  const largeCiv = w.civs.get(large.civId);
  if (!smallCiv?.alive || !largeCiv) return;
  // an emptied band is removed only later (bandMonthly), so count bands with living members
  const living = smallCiv.bands.some((id) => (w.bands.get(id)?.members.length ?? 0) > 0);
  if (!living && smallCiv.settlements.length === 0) {
    killCiv(sim, smallCiv, 'Merged into ' + largeCiv.name, largeCiv, { type: 'dispersal' });
    return;
  }
  // a tribe that stays keeps its leadership in its own people: a ruler or heir who merged away is replaced as on a death
  // (the same vacancy and heir picks as onNotableDeath)
  const ruler = w.persons.get(smallCiv.rulerId);
  if (ruler && moved.includes(ruler.id)) {
    for (const r of ruler.reigns) if (r.civId === smallCiv.id && r.end === undefined) r.end = sim.year;
    smallCiv.rulerId = 0;
    handleVacancy(sim, smallCiv, ruler);
  } else if (moved.includes(smallCiv.heirId)) {
    smallCiv.heirId = pickHeir(sim, smallCiv)?.id ?? 0;
  }
}

/** Per-tick wandering. */
export function bandsTick(sim: Sim): void {
  if (sim.w.tick % TICKS_PER_YEAR === 0) mergeSmallBands(sim);
  const m = sim.w.map;
  for (const b of sim.w.bands.values()) {
    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.2) continue;
    const i = Math.floor(b.y) * m.w + Math.floor(b.x);
    const cost = Math.max(1, m.landMoveCost(i));
    const step = Math.min(d, 0.05 / cost);
    const nx = b.x + (dx / d) * step;
    const ny = b.y + (dy / d) * step;
    const ni = Math.floor(ny) * m.w + Math.floor(nx);
    if (m.isWater(ni)) {
      b.tx = b.x;
      b.ty = b.y;
      continue;
    }
    b.x = nx;
    b.y = ny;
  }
}

/**
 * Founders (owner 2026-12-10): the band a small human band drifts toward, the nearest larger human band within
 * bandSeekRadius (on equal size the lower id counts as larger, as in mergeSmallBands), or none. Only bands under
 * bandMergeSize seek; the larger band of a pair waits, so the two never swap places. Draws no RNG.
 */
export function seekTarget(sim: Sim, b: Band): Band | undefined {
  if (b.species !== 'human' || b.members.length >= BALANCE.bandMergeSize) return undefined;
  let best: Band | undefined;
  let bd = BALANCE.bandSeekRadius ** 2;
  for (const o of sim.w.bands.values()) {
    if (o === b || o.species !== 'human') continue;
    if (o.members.length < b.members.length || (o.members.length === b.members.length && o.id > b.id)) continue;
    const d = (o.x - b.x) ** 2 + (o.y - b.y) ** 2;
    if (d < bd && dryLine(sim, b, o)) { bd = d; best = o; }
  }
  return best;
}

function chooseCamp(sim: Sim, b: Band): void {
  const m = sim.w.map;
  const rng = sim.rng;
  const seek = seekTarget(sim, b);
  const d0 = seek ? Math.hypot(seek.x - b.x, seek.y - b.y) : 0;
  if (seek && d0 <= 9) {
    // within one move of the band it seeks: go to its camp (mergeSmallBands joins them at the year's turn)
    b.tx = seek.x;
    b.ty = seek.y;
    return;
  }
  let best = -1;
  let bx = b.x;
  let by = b.y;
  for (let k = 0; k < 8; k++) {
    const x = clamp(Math.floor(b.x + rng.range(-9, 9)), 1, m.w - 2);
    const y = clamp(Math.floor(b.y + rng.range(-9, 9)), 1, m.h - 2);
    const i = m.idx(x, y);
    if (m.isWater(i) || m.owner[i] && m.owner[i] !== b.civId) continue;
    let score = forageCapacity(sim, x, y, 3) + (m.hasFreshWater(i) ? 10 : 0) - crowding(sim, b, x, y, seek) * 15 + rng.float() * 3;
    score *= TERRAIN[m.terrain[i]].habitability + 0.2;
    if (seek) score += BALANCE.bandSeekPull * (d0 - Math.hypot(seek.x - (x + 0.5), seek.y - (y + 0.5)));
    if (score > best) {
      best = score;
      bx = x + 0.5;
      by = y + 0.5;
    }
  }
  b.tx = bx;
  b.ty = by;
}

/** shortcut: a straight line of land between two bands (bands have no pathfinding); upgrade if bands learn to route around water. */
function dryLine(sim: Sim, a: Band, b: Band): boolean {
  const m = sim.w.map;
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y));
  for (let k = 1; k < n; k++) {
    if (m.isWater(m.idx(Math.floor(a.x + ((b.x - a.x) * k) / n), Math.floor(a.y + ((b.y - a.y) * k) / n)))) return false;
  }
  return true;
}

/** Bands within 6 tiles and villages within 5 (count 2). `partner`: the band this one seeks is no crowd. */
function crowding(sim: Sim, b: Band, x: number, y: number, partner?: Band): number {
  let c = 0;
  for (const o of sim.w.bands.values()) if (o !== b && o !== partner && (o.x - x) ** 2 + (o.y - y) ** 2 < 36) c++;
  for (const s of sim.w.settlements.values()) if ((s.x - x) ** 2 + (s.y - y) ** 2 < 25) c += 2;
  return c;
}

/**
 * The pace part of a band's settle chance (exactly 1 at Standard pace). Slow pace: rarer settling (paceMult), none in
 * the lineage's first slowSettleDelayYears on new land, then a linear ramp; round 10 addendum: population pressure,
 * so crowding by other bands and villages nearby raises it (as foraging land fills, settling becomes the better choice).
 */
export function slowSettleFactor(sim: Sim, b: Band): number {
  const st = sim.w.meta.settings;
  if (st.pace !== 'slow') return 1;
  const ramp = clamp((sim.year - b.founded - BALANCE.slowSettleDelayYears) / BALANCE.slowSettleRampYears, 0, 1);
  return paceMult(st, 'settle') * ramp * (1 + BALANCE.slowPressureSettle * crowding(sim, b, b.x, b.y));
}

const qScratch = new Float64Array(17);

/** Monthly band life (staggered by band id). */
export function bandMonthly(sim: Sim, b: Band): void {
  const w = sim.w;
  const civ = w.civs.get(b.civId);
  if (!civ) return;
  const size = b.members.length;
  if (size === 0) {
    removeBand(sim, b);
    return;
  }
  // foraging & hunting
  const caps = civ.caps;
  const need = (size * BALANCE.foodNeedPerCapita) / 12;
  const cap = forageCapacity(sim, b.x, b.y, 4) * (1 + caps.forage * 0.5);
  const workers = size * 0.55;
  const labour = (workers * BALANCE.foragerProductivity * (1 + caps.forage)) / 12;
  const plants = Math.min(cap / 12, labour * 0.65);
  const meat = huntHerds(sim, b.x, b.y, 7, labour * 0.35, 1 + caps.forage);
  b.food += plants + meat;
  const eaten = Math.min(b.food, need);
  b.food = Math.max(0, b.food - eaten) * 0.97;
  const adequacy = need > 0 ? eaten / need : 1;
  // demography
  const q = mortalitySchedule(healthIndices(civ, 1), b.species, qScratch);
  const flows = emptyFlows();
  individualMonth(sim, b.members, { q, tfr: tfrFor(civ, { education: 0, prosperity: 1, pop: size }, q[0], adequacy, b.species), adequacy }, { settlementId: 0, bandId: b.id, civId: civ.id, cultureId: b.cultureId, religionId: b.religionId, species: b.species }, flows);
  record(sim, b.civId, 'births', flows.births);
  record(sim, b.civId, 'deaths', flows.deaths);
  record(sim, b.civId, 'famine', flows.famine);
  // move on when local food runs thin
  if (adequacy < 0.9 || sim.rng.chance(0.08) || seekTarget(sim, b)) chooseCamp(sim, b); // a seeking band moves every month
  // yearly decisions on the band's own month slot
  if ((w.tick / TICKS_PER_MONTH | 0) % 12 === b.id % 12) bandYearly(sim, b, civ, cap, size);
}

/** Yearly band decisions (settle, join a village, split); exported for tests. */
export function bandYearly(sim: Sim, b: Band, civ: Civ, cap: number, size: number): void {
  const w = sim.w;
  const m = w.map;
  const rng = sim.rng;
  revealAround(sim, civ, b.x, b.y, 7);
  const i = m.idx(Math.floor(b.x), Math.floor(b.y));
  const richness = clamp01(cap / Math.max(1, size * 1.4) / 3) + (m.hasFreshWater(i) ? 0.15 : 0) + (m.isCoastal(i) ? 0.1 : 0);
  // settle: farmers put down roots where there is water to drink and irrigate (a river or lake, or a
  // coast to fish); dry spots are passed over while the band keeps moving toward water
  const water = m.hasFreshWater(i) ? 1 : m.isCoastal(i) ? 0.7 : 0.15;
  // round 10, Slow pace: rarer settling, only after the band has learned the land, and more likely as the land fills
  // (slowSettleFactor; a lucky draw let a pace-b band settle at year 27 before the delay existed)
  const pSettle = ((0.03 + 0.15 * richness) * (0.5 + 0.5 * water) + (civ.caps.farming > 0 ? 0.5 * water : 0)) * slowSettleFactor(sim, b);
  if (size >= 12 && !m.settle[i] && !isWaterTerrain(m.terrain[i]) && TERRAIN[m.terrain[i]].buildable && rng.float() < pSettle) {
    const s = foundSettlement(sim, civ, Math.floor(b.x), Math.floor(b.y), { members: b.members, species: b.species, cultureId: b.cultureId, religionId: b.religionId, cause: civ.caps.farming > 0 ? 'Agriculture made permanent settlement possible' : 'Rich foraging grounds encouraged a permanent camp' });
    s.food = b.food;
    b.members = [];
    removeBand(sim, b);
    return;
  }
  // round 10 addendum, Slow pace: a band camped on land a village already claims cannot found its own there, so on the
  // same draw it joins that village (foragers taken in by settled neighbours). Without this, Slow-pace bands that
  // outlived the first villages foraged and split on village land for ever: 13,420 bands and 794,595 individual
  // foragers by year 800 on one seed, a world too large to save. Standard pace never gets here (no draw is made), as
  // its bands all settle long before the land fills.
  const host = m.settle[i] ? w.settlements.get(m.settle[i]) : undefined;
  if (host && w.meta.settings.pace === 'slow' && rng.float() < pSettle) {
    joinSettlement(sim, b, host);
    return;
  }
  // split when large
  if (size > BALANCE.bandSplitSize) {
    const leaving = b.members.slice(Math.floor(size * 0.55));
    b.members = b.members.slice(0, Math.floor(size * 0.55));
    const ang = rng.range(0, Math.PI * 2);
    const dist = rng.range(12, 22);
    const tx = clamp(Math.floor(b.x + Math.cos(ang) * dist), 1, m.w - 2);
    const ty = clamp(Math.floor(b.y + Math.sin(ang) * dist), 1, m.h - 2);
    const nearOwn = civ.settlements.some((sid) => {
      const s = w.settlements.get(sid);
      return s && Math.hypot(s.x - tx, s.y - ty) < 25;
    });
    let target = civ;
    if (!nearOwn && rng.chance(0.6)) {
      // a new tribe: daughter culture and language
      const culture = createCulture(sim, { parentId: b.cultureId, originCiv: 0 });
      target = createCiv(sim, { species: b.species, x: Math.floor(b.x), y: Math.floor(b.y), cultureId: culture.id, parentId: civ.id, inheritFrom: civ, cause: `Split from the ${civ.adjective} people` });
      culture.originCiv = target.id;
    }
    transfer(sim, civ.id, target.id, leaving.length);
    const nb: Band = { ...b, id: ++w.ids.band, civId: target.id, members: leaving, food: b.food * 0.4, tx: tx + 0.5, ty: ty + 0.5, cultureId: target.cultureId, languageId: target.languageId, founded: b.founded }; // round 10 addendum: keeps the lineage's arrival year (each split used to restart the Slow settle delay, so fast-splitting bands never settled)
    b.food *= 0.6;
    w.bands.set(nb.id, nb);
    target.bands.push(nb.id);
    for (const id of leaving) {
      const p = w.persons.get(id);
      if (p) {
        p.bandId = nb.id;
        p.civId = target.id;
        p.cultureId = target.cultureId;
      }
    }
    if (target !== civ && !target.rulerId) {
      const leader = createLeader(sim, target);
      crown(sim, target, leader, 'founded');
    }
  }
}

/** A band's people move into a settlement (any nation's): records become residents, or cohort counts when it is large. */
export function joinSettlement(sim: Sim, b: Band, s: Settlement): void {
  const w = sim.w;
  transfer(sim, b.civId, s.civId, b.members.length);
  for (const id of b.members) {
    const p = w.persons.get(id);
    if (p) { p.settlementId = s.id; p.bandId = 0; p.civId = s.civId; }
  }
  if (s.mode === 'cohort') {
    const add = membersToCohorts(sim, b.members);
    for (let k = 0; k < add.length; k++) s.cohorts[k] += add[k];
    for (const id of b.members) {
      const p = w.persons.get(id);
      if (p && !p.notable && p.role === 'commoner') absorbPerson(sim, p); // as in convertToCohorts
    }
  } else s.members.push(...b.members);
  s.pop = residents(s);
  s.food += b.food;
  b.members = [];
  removeBand(sim, b);
}

export function removeBand(sim: Sim, b: Band): void {
  const w = sim.w;
  record(sim, b.civId, 'destroyed', b.members.length);
  for (const id of b.members) {
    const p = w.persons.get(id);
    if (p && !p.notable) w.persons.delete(id);
  }
  w.bands.delete(b.id);
  const civ = w.civs.get(b.civId);
  if (civ) civ.bands = civ.bands.filter((x) => x !== b.id);
}

export function bandsMonthly(sim: Sim): void {
  const slot = sim.w.tick % TICKS_PER_MONTH;
  for (const b of [...sim.w.bands.values()]) if (b.id % TICKS_PER_MONTH === slot) bandMonthly(sim, b);
}

export { phonOfCulture };
void logEvent;
