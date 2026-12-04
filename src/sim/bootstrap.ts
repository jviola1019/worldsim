/**
 * Seeding a new world: wildlife, optional fantasy monsters, and starting
 * peoples. In prehistoric starts, peoples are wandering bands. Later-era
 * presets (Age of Kingdoms, Industrializing, Modern) generate developed
 * civilizations: their techs, cities and roads are CONSTRUCTED BY GENERATION
 * (not by simulated history) — this is recorded in the world history so it is
 * never presented as emergent.
 */
import { realWorld } from '../powers/powerSet';
import { makeName } from '../culture/language';
import { phonOfCulture } from '../population/persons';
import { makeTreaty } from '../politics/diplomacy';
import { ensureRelation, getRelation } from '../civilizations/knowledge';
import type { IntlOrg } from './types';
import { eraToTier } from '../civilizations/buildingTypes';
import { BUILDINGS } from '../civilizations/buildings';
import { getSites, freeLabour, markSitesDirty } from '../economy/production';
import { findSite, placeBuilding } from '../civilizations/urban';
import { hasUnlocked } from '../technology/research';
import { cohortTotal, workforceFromCohorts } from '../population/demography';
import { BLDF } from '../world/tilemap';
import { BALANCE } from '../config/balance';
import { cropSuitability } from '../economy/production';
import type { Sim } from './context';
import type { Civ, Herd, Settlement, SpeciesKey } from './types';
import type { WorldConfig } from '../config/laws';
import { Simulation } from './simulation';
import { createWorldState } from './world';
import { SPECIES_BY_KEY, SPECIES, MONSTERS, type SpeciesDef } from '../ecology/species';
import { habitat, spawnHerd, spawnMonster, herdsNear, preyShare, huntNeed, hunts, herdCaps, herdCapacityOf, HOME_SEARCH } from '../ecology/ecology';
import { spawnBand } from '../population/bands';
import { TERRAIN, isWaterTerrain } from '../world/terrain';
import { createCiv, createCulture } from '../civilizations/civ';
import { foundSettlement } from '../civilizations/settlement';
import { TECHS } from '../technology/techData';
import { grantTech, computeCaps, techState, eraOf } from '../technology/research';
import { planConstruction } from '../civilizations/urban';
import { infrastructureYearly } from '../economy/trade';
import { GOOD_COUNT, Good } from '../world/resources';
import { logEvent } from '../history/events';
import { recomputeTerritory } from '../civilizations/territory';
import { makeContact } from '../civilizations/knowledge';
import { createLeader, crown } from '../politics/succession';
import { foundReligion } from '../culture/religion';
import { deriveGovForm, civDisplayName } from '../politics/govforms';
import { ERA_NAMES } from '../technology/techData';
import { clamp } from '../core/math';
import type { WorldGenResult } from '../world/worldgen';
import { removeBuilding } from '../civilizations/urban';
import { B } from '../civilizations/buildingTypes';
import { forgetTech } from '../technology/research';

export function createSimulation(cfg: WorldConfig, gen?: WorldGenResult): Simulation {
  const w = createWorldState(cfg, gen);
  const sim = new Simulation(w);
  seedLife(sim);
  return sim;
}

export function seedLife(sim: Sim): void {
  const w = sim.w;
  const m = w.map;
  const st = w.meta.settings;
  logEvent(sim, { type: 'world_created', cat: 'founding', title: `The world of ${w.meta.name} was created`, importance: 3 });
  if (st.empty) return;
  seedWildlife(sim);
  let land = 0;
  for (let i = 0; i < m.n; i++) if (m.isLand(i)) land++;
  if ((w.laws.fantasyCreatures || st.fantasy) && !realWorld(st)) {
    for (let k = 0; k < Math.round(land / 4000) + 2; k++) {
      const def = sim.rng.pick(MONSTERS);
      for (let t = 0; t < 30; t++) {
        const i = sim.rng.int(0, m.n - 1);
        if (def.biomes.includes(m.terrain[i])) {
          spawnMonster(sim, def.kind, m.xOf(i), m.yOf(i));
          break;
        }
      }
    }
  }
  // peoples
  const species: SpeciesKey[] = st.fantasy ? ['human', 'sylvan', 'delver', 'grakk'] : ['human'];
  const sites = pickStartSites(sim, st.startCivs);
  sites.forEach((i, k) => {
    const sp = species[k % species.length];
    if (st.startEra <= 1) spawnBand(sim, m.xOf(i), m.yOf(i), sp, sim.rng.int(18, 30));
    else developedCiv(sim, m.xOf(i), m.yOf(i), sp, st.startEra);
  });
  if (st.startEra > 1) {
    // a nation founded later can claim tiles an earlier one farmed (territory is taken as each founds), so every
    // town is fitted to its land again once all nations stand
    // fit, then cap to labour, then top up farms on land that the cap or later nations opened (the layout stops at the
    // staffable count, so a top-up cannot add farms the workers cannot staff; a refit after the cap would shrink people)
    for (const civ of w.civs.values()) { fitNationToLand(sim, civ); capFarmsToLabour(sim, civ); }
    for (const civ of w.civs.values()) layOutFarmland(sim, civ); // after every nation is capped: territory changes during the pass
    // everyone nearby knows each other at the start of a developed world
    const civs = [...w.civs.values()];
    for (const a of civs) for (const b of civs) if (a.id < b.id) {
      const ca = w.settlements.get(a.capital);
      const cb = w.settlements.get(b.capital);
      // round 10: from era 9 (telegraph, radio, flight) every nation knows every other; earlier, only neighbours
      if (ca && cb && (st.startEra >= 9 || Math.hypot(ca.x - cb.x, ca.y - cb.y) < 25 + st.startEra * 5)) makeContact(sim, a.id, b.id);
    }
    if (st.startEra >= 9) seedDiplomaticPast(sim);
    logEvent(sim, {
      type: 'generated_start',
      cat: 'founding',
      title: `The chronicle begins in the ${ERA_NAMES[st.startEra]} era`,
      text: 'Starting civilizations, cities and roads were generated for this preset; history from this point on is simulated.',
      importance: 3,
    });
  }
  if (w.meta.scenario === 'collapse') applyCollapseScenario(sim);
}

/**
 * Task 5 (owner option A, mature ecosystems): a natural world starts with its wildlife near carrying capacity, as an
 * untouched planet would be. Herbivores and omnivores fill BALANCE.wildFill (at most BALANCE.wildFillMax) of the land share of the herd limit (one
 * herd per 30 tiles), fish and whales the water share, each herd on good habitat (at least 0.5) at 60-100% of its
 * capacity; then predators are placed where their realm's prey biomass within 12 tiles (the home search) supports
 * them at BALANCE.predatorPreyBiomass, counting predators already there, and no more than their hunting territory can
 * feed (their share of what its prey replaces each month). Before, a world began with about 20 herds
 * at seed size, and predators placed then starved before the prey multiplied (life audit).
 */
function seedWildlife(sim: Sim): void {
  const w = sim.w;
  const m = w.map;
  const st = w.meta.settings;
  const rng = sim.rng;
  const limit = Math.floor(m.n / 30);
  let land = 0;
  for (let i = 0; i < m.n; i++) if (m.isLand(i)) land++;
  // task 8 part C (review F4/F5): sea and land herds have caps of their own (herdCaps), and seeding stops at each. Above
  // biodiversity about 1.21 the fill stops at BALANCE.wildFillMax (85%) of the caps: at 1.8 it was 126% of them, so every realm filled before a
  // predator was placed, and the sea took the land's share too
  const caps = herdCaps(sim);
  const fill = Math.min(BALANCE.wildFill * st.biodiversity, BALANCE.wildFillMax);
  const allowed = SPECIES.filter((s) => (st.alien ? s.alien || s.flying : !s.alien) && (!s.megafauna || st.startEra <= 2));
  const grazers = allowed.filter((s) => !s.aquatic && s.diet !== 'predator');
  const placed: { x: number; y: number; key: string; count: number; meat: number; pred: boolean; aquatic: boolean; claim: number }[] = [];
  const total = () => placed.length;
  const full = (aquatic: boolean) => placed.filter((o) => o.aquatic === aquatic).length >= (aquatic ? caps.sea : caps.land);
  const spawnAt = (sp: SpeciesDef, i: number, count: number) => {
    const h = spawnHerd(sim, sp.key, m.xOf(i), m.yOf(i), count);
    if (h) placed.push({ x: h.x, y: h.y, key: sp.key, count, meat: sp.meat, pred: sp.diet === 'predator', aquatic: !!sp.aquatic, claim: 0 });
  };
  const seed = (budget: number, onTile: (i: number) => boolean, pick: (i: number) => SpeciesDef | undefined) => {
    for (let tries = 0, n = 0; tries < budget * 8 && n < budget && total() < limit; tries++) {
      const i = rng.int(0, m.n - 1);
      if (!onTile(i)) continue;
      const sp = pick(i);
      if (!sp || full(!!sp.aquatic) || habitat(sim, sp, i) < 0.5) continue; // good habitat only, within the realm's cap
      const x = m.xOf(i) + 0.5, y = m.yOf(i) + 0.5;
      if (placed.some((o) => Math.hypot(o.x - x, o.y - y) < 2)) continue; // a herd to a place
      const rivals = placed.filter((o) => o.key === sp.key && Math.hypot(o.x - x, o.y - y) <= 5).length;
      const capacity = Math.min(sp.maxHerd, herdCapacityOf(sp, rivals));
      spawnAt(sp, i, Math.max(sp.start[0], Math.round(capacity * rng.range(0.6, 1))));
      n++;
    }
  };
  // herbivores and omnivores on land, picked by how well each lives on the tile
  seed(Math.round(limit * fill * (land / m.n)), (i) => m.isLand(i), (i) => {
    const k = rng.weighted(grazers.map((sp) => habitat(sim, sp, i)));
    return k >= 0 ? grazers[k] : undefined;
  });
  // fish shoals, and whales in the deep ocean
  seed(Math.round(limit * fill * ((m.n - land) / m.n)), (i) => m.isWater(i), (i) => SPECIES_BY_KEY[m.terrain[i] === 0 && rng.chance(0.3) ? 'whale' : 'fish']);
  // predators at about 1% of the prey biomass of their realm around them; no random draws
  const predators = allowed.filter((s) => s.diet === 'predator');
  const R = HOME_SEARCH;
  for (let y = 2; y < m.h; y += 4)
    for (let x = 2; x < m.w; x += 4) {
      if (total() >= limit) return;
      const i = y * m.w + x;
      if (full(m.isWater(i))) continue;
      let best: SpeciesDef | undefined;
      let bestHab = 0.5;
      for (const sp of predators) { const hb = habitat(sim, sp, i); if (hb >= bestHab && (sp.aquatic ? m.isWater(i) : !m.isWater(i))) { bestHab = hb; best = sp; } }
      if (!best) continue;
      const sp = best;
      // each prey herd supports its share of predator biomass once: what is still unclaimed within reach
      const near = placed.filter((o) => {
        const q = SPECIES_BY_KEY[o.key];
        return !o.pred && o.aquatic === !!sp.aquatic && hunts(sp, q) && q.meat >= 0.01 && Math.hypot(o.x - x - 0.5, o.y - y - 0.5) <= R;
      });
      // task 8 part C: sea prey is weighed by head, one prey unit per predator unit (the feeding model's own measure: every
      // hunter needs the same prey units a month whatever the prey). A fish shoal's `meat` (0.01 a unit, a whole shoal less
      // food than one whale) is a fishing catch value, not the biomass the shoal stands for, so weighed by it no sea held
      // the fish a founding group of seals needed, and seals were placed only beside whales, which they do not eat
      const weight = (o: (typeof placed)[number]) => (sp.aquatic ? sp.meat : o.meat);
      const free = (o: (typeof placed)[number]) => Math.max(0, o.count * weight(o) * BALANCE.predatorPreyBiomass - o.claim);
      const avail = near.reduce((s, o) => s + free(o), 0);
      // and no more than its territory can feed now: a full-sized pack's share of what the prey there replaces each
      // month (the hunters already there, wolves, cats and bears, take theirs)
      sim.cache.herdGrid = undefined;
      const spot: Herd = { id: 0, species: sp.key, x: x + 0.5, y: y + 0.5, tx: x + 0.5, ty: y + 0.5, count: sp.start[1], hunger: 0, genes: [0.5, 0.5, 0.5, 0.5, 0.5], subspeciesId: 0, owner: 0 };
      const fed = herdsNear(sim, spot.x, spot.y, BALANCE.huntReach).reduce((s, o) => {
        const q = SPECIES_BY_KEY[o.species];
        return hunts(sp, q) && !!q!.aquatic === !!sp.aquatic ? s + preyShare(sim, o, spot) : s;
      }, 0) / (huntNeed(spot, sp) / spot.count); // over what one of them needs a month
      const units = Math.min(avail / sp.meat, fed);
      if (units < sp.start[0]) continue;
      const n = Math.min(units, sp.start[1]);
      const share = (n * sp.meat) / avail;
      for (const o of near) o.claim += free(o) * share;
      spawnAt(sp, i, n);
      sim.cache.herdGrid = undefined;
    }
}

function pickStartSites(sim: Sim, count: number): number[] {
  const m = sim.w.map;
  const out: number[] = [];
  const minDist = Math.max(10, Math.sqrt(m.n / Math.max(1, count)) * 0.55);
  for (let tries = 0; tries < 4000 && out.length < count; tries++) {
    const i = sim.rng.int(0, m.n - 1);
    const def = TERRAIN[m.terrain[i]];
    if (isWaterTerrain(m.terrain[i]) || def.habitability < 0.6 || !def.buildable) continue;
    // round 10 addendum: people begin beside water (river, lake or sea) as real first settlements did; a dry
    // site is taken only in the last quarter of the search, when the map has no wet land left (was: dry
    // sites accepted 30% of the time, so every start could land inland by chance)
    if (!m.hasFreshWater(i) && !m.isCoastal(i) && tries < 3000) continue;
    const x = m.xOf(i);
    const y = m.yOf(i);
    if (out.some((j) => Math.hypot(m.xOf(j) - x, m.yOf(j) - y) < minDist)) continue;
    out.push(i);
  }
  return out;
}

/** Generate a civilization at roughly the given era (starting conditions, not simulated history). */
export function developedCiv(sim: Sim, x: number, y: number, species: SpeciesKey, era: number): Civ {
  const w = sim.w;
  const rng = sim.rng;
  const culture = createCulture(sim, { originCiv: 0 });
  const civ = createCiv(sim, { species, x, y, cultureId: culture.id, quiet: true });
  culture.originCiv = civ.id;
  // techs: all of earlier eras (with some gaps), part of the current era
  for (const t of TECHS) {
    if (t.era < era || (t.era === era && rng.chance(0.4))) {
      if (t.advancedWeapon && !w.laws.advancedWeapons) continue;
      if (t.era < era - 1 || rng.chance(0.85)) {
        const st = techState(civ, t.id);
        st.known = true;
        st.year = 0;
        st.adoption = 1;
      }
    }
  }
  // remove techs whose prerequisites are missing
  let changed = true;
  while (changed) {
    changed = false;
    for (const t of TECHS) if (civ.techs[t.id]?.known && t.prereqs.some((p) => !civ.techs[p]?.known)) {
      civ.techs[t.id].known = false;
      civ.techs[t.id].adoption = 0;
      changed = true;
    }
  }
  // round 10 (mode audit): the grants above average ~34% of the start era's techs, against the 35% that eraOf
  // needs, so developed starts came out one era low. Top up with techs whose prerequisites are known (start era
  // first) until the nation really stands in the promised era.
  for (let guard = 0; guard < 200 && eraOf(civ) < era; guard++) {
    const ready = TECHS.filter((t) => t.era <= era && !civ.techs[t.id]?.known && !(t.advancedWeapon && !w.laws.advancedWeapons) && t.prereqs.every((p) => civ.techs[p]?.known));
    if (!ready.length) break;
    const now = ready.filter((t) => t.era === era);
    const t = rng.pick(now.length ? now : ready);
    const st = techState(civ, t.id);
    st.known = true;
    st.year = 0;
    st.adoption = 1;
  }
  computeCaps(civ);
  // institutions plausible for the era
  const i = civ.inst;
  i.centralization = clamp(0.3 + era * 0.04, 0, 0.8);
  i.capacity = clamp(0.1 + era * 0.05, 0, 0.7);
  i.hereditary = era >= 9 ? (rng.chance(0.3) ? 0.7 : 0.1) : rng.chance(0.8) ? 0.8 : 0.2;
  i.participation = era >= 9 ? rng.range(0.2, 0.8) : rng.range(0.05, 0.3);
  i.competition = i.participation * rng.range(0.3, 1);
  i.liberties = rng.range(0.2, 0.7);
  i.ruleOfLaw = clamp(0.2 + era * 0.04, 0, 0.8);
  i.welfare = era >= 9 ? rng.range(0.1, 0.6) : 0.05;
  // every institution varies, so developed worlds start with genuinely different states
  i.religiousAuthority = rng.range(0.05, era >= 9 ? 0.6 : 0.85);
  i.militaryInfluence = rng.range(0.1, 0.75);
  i.stateEconomy = era >= 8 ? rng.range(0.05, 0.8) : rng.range(0.05, 0.3);
  i.federalism = rng.range(0.1, 0.8);
  i.techGovernance = era >= 11 ? rng.range(0, 0.7) : 0;
  // population scaled by era
  const capPop = Math.round([0, 200, 1500, 5000, 12000, 20000, 40000, 80000, 200000, 400000, 800000, 1500000, 2000000][Math.min(12, era)] * rng.range(0.6, 1.3));
  // round 11 (famine v2): the nation's people follow one rank-size distribution over its towns (the k-th largest holds
  // 1/k of the largest, BALANCE.startTownZipf = 1) instead of a capital plus small satellites. The total is the old one
  // in expectation (the capital plus a satellite of 0.25 capital each); the capital is rank 1 with probability
  // BALANCE.capitalLargest, else a lower rank, so a satellite can be the largest town (as in China's largest cities).
  const others = rng.int(2, 3 + Math.floor(era / 2));
  const total = capPop * (1 + 0.25 * others);
  const weights = Array.from({ length: others + 1 }, (_, r) => 1 / Math.pow(r + 1, BALANCE.startTownZipf));
  const wSum = weights.reduce((a, b) => a + b, 0);
  const sizes = weights.map((v) => Math.round((total * v) / wSum)).sort((a, b) => b - a);
  const capRank = rng.chance(BALANCE.capitalLargest) ? 0 : rng.int(1, others);
  const cap = foundSettlement(sim, civ, x, y, { pop: sizes[capRank], quiet: true });
  const satellites = sizes.filter((_, r) => r !== capRank);
  for (let k = 0; k < others; k++) {
    for (let t = 0; t < 30; t++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(6, 10 + era);
      const sx = Math.round(x + Math.cos(a) * r);
      const sy = Math.round(y + Math.sin(a) * r);
      if (!w.map.inBounds(sx, sy)) continue;
      const ii = w.map.idx(sx, sy);
      if (w.map.isWater(ii) || w.map.settle[ii] || !TERRAIN[w.map.terrain[ii]].buildable) continue;
      if ([...w.settlements.values()].some((s) => Math.hypot(s.x - sx, s.y - sy) < 5)) continue;
      foundSettlement(sim, civ, sx, sy, { pop: satellites[k], quiet: true });
      break;
    }
  }
  // the national food pool starts at the land's share of the planned people (the towns are fitted to their land below)
  const fit = landFit(sim, civ);
  // stock materials so generated cities can be built
  for (let g = 0; g < GOOD_COUNT; g++) civ.stock[g] = Math.max(civ.stock[g], 200 * era * era);
  civ.stock[Good.FOOD] = capPop * 0.5 * fit;
  for (const sid of civ.settlements) {
    const s = w.settlements.get(sid)!;
    s.food = s.pop * 0.6;
    s.education = clamp(civ.caps.literacy * 0.6, 0, 0.95);
    s.prosperity = 1 + era * 0.25;
    const projects = Math.round(4 + Math.sqrt(s.pop) / 12);
    for (let k = 0; k < projects; k++) {
      planConstruction(sim, s, civ);
      const job = s.construction;
      if (!job) break;
      completeNow(sim, s.id, civ); // starting conditions: complete instantly
      if (s.housing >= s.pop * 1.05 && k > projects / 2) break;
    }
    recomputeTerritory(sim, s);
  }
  layOutFarmland(sim, civ);
  fitNationToLand(sim, civ);
  for (let k = 0; k < 6; k++) infrastructureYearly(sim, civ);
  if (era >= 3 && rng.chance(0.85)) {
    const r = foundReligion(sim, cap, civ);
    for (const sid of civ.settlements) {
      const s = w.settlements.get(sid)!;
      s.religions = [{ id: r.id, f: rng.range(0.6, 0.95) }, { id: 0, f: 0.1 }];
    }
    civ.stateReligion = r.id;
  }
  civ.govForm = deriveGovForm(civ, civ.settlements.length);
  civ.name = civDisplayName(civ);
  if (!civ.rulerId) crown(sim, civ, createLeader(sim, civ), 'founded');
  civ.population = [...civ.settlements].reduce((a, id) => a + (w.settlements.get(id)?.pop ?? 0), 0);
  civ.treasury = civ.population * 0.05;
  return civ;
}

import { progressConstruction } from '../civilizations/urban';
function completeNow(sim: Sim, sid: number, civ: Civ): void {
  const s = sim.w.settlements.get(sid);
  if (!s || !s.construction) return;
  s.construction.labor = 0;
  s.construction.need.fill(0);
  // the starting stock is not rush-built: the planner saw creation-time overflow (population set before housing) and
  // no crisis is under way at year 0, so a start gets full-condition buildings and no rushing city
  delete s.construction.rush;
  s.rushing = false;
  progressConstruction(sim, s, civ, 1000);
}

/** After the Collapse: ruins of a lost civilization and forgotten techs. */
function applyCollapseScenario(sim: Sim): void {
  const w = sim.w;
  const m = w.map;
  const rng = sim.rng;
  for (let k = 0; k < Math.round(m.n / 900); k++) {
    const i = rng.int(0, m.n - 1);
    if (m.isLand(i) && !m.bld[i] && !m.settle[i]) {
      m.bld[i] = B.RUINS;
      m.bldFlags[i] = rng.chance(0.5) ? 5 : 0;
    }
  }
  for (const civ of w.civs.values()) {
    for (const t of TECHS) if (t.era >= 3 && civ.techs[t.id]?.known && rng.chance(0.3)) forgetTech(sim, civ, t.id, 'Lost in the great collapse');
    civ.stability = 0.4;
  }
  logEvent(sim, { type: 'scenario', cat: 'founding', title: 'Survivors emerge among the ruins of a fallen age', importance: 3 });
  void removeBuilding;
  void grantTech;
}

/**
 * Share of the planned starting population the civ's land can feed (≤ 1): arable land within reach of its
 * towns (not water, not another nation's), a third of it farmed at the civ's technology, plus foraging.
 * An a-priori estimate that sizes only the starting national food pool (a nation is fitted to its land by fitNationToLand).
 */
function landFit(sim: Sim, civ: Civ): number {
  const w = sim.w;
  const m = w.map;
  const caps = civ.caps;
  const irrigated = caps.irrigation > 0;
  const bonus = Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15;
  const seen = new Set<number>();
  let farmland = 0;
  let pop = 0;
  for (const sid of civ.settlements) {
    const s = w.settlements.get(sid)!;
    pop += s.pop;
    m.forRadius(s.x, s.y, 9, (i) => {
      if (seen.has(i) || m.isWater(i) || (m.owner[i] && m.owner[i] !== civ.id)) return;
      seen.add(i);
      farmland += (m.fert[i] / 255) * cropSuitability(m.temp[i], m.moist[i], irrigated);
    });
  }
  const capacity = farmland * 0.33 * BALANCE.farmYield * (1 + (caps.farming > 0 ? bonus : 0));
  const need = pop * BALANCE.foodNeedPerCapita;
  return need > 0 ? clamp(capacity / need, 0.05, 1) : 1;
}

/**
 * What a town's land must yield a year at the start: its people's food and a refilled reserve (BALANCE.foodReserveYears).
 * Land that only covers the people starved in years 1-10 (0.17-0.35M per era-10 world, docs/data/round11/t8d-famine/need-only).
 */
export function townFoodTarget(pop: number): number {
  return pop * BALANCE.foodNeedPerCapita * (1 + BALANCE.foodReserveYears);
}

/** Labour one farm tile needs (production.ts: farmLabor, less mechanisation). */
function farmLabourPerTile(civ: Civ): number {
  return BALANCE.farmLabor * Math.max(0.03, 1 - clamp(civ.caps.farmMechanization, 0, 0.97));
}

/** The farm tiles a town's free labour can staff (the rest produce nothing, so they are not counted or kept). */
export function staffableFarms(sim: Sim, civ: Civ, s: Settlement): number {
  return Math.floor(freeLabour(sim, s, civ) / farmLabourPerTile(civ));
}

/** A town's annual farm + forage output at the start (the farmland pass and the per-town fit both use it). */
export function ownFoodYear(sim: Sim, civ: Civ, s: Settlement): number {
  const bonus = Math.max(0, civ.caps.farming - 1) + civ.caps.biotech * 0.4 + civ.caps.irrigation * 0.15;
  const st = getSites(sim, s);
  const staffed = st.farms > 0 ? Math.min(st.farms, staffableFarms(sim, civ, s)) / st.farms : 0;
  return st.farmPot * staffed * BALANCE.farmYield * (1 + bonus) + st.forage;
}

/**
 * A developed start begins with the farmland that feeds each town: farms go on that town's own free land, capital
 * first, until its annual output covers its people (or no suitable land remains). Was one civ-wide target spent
 * round-robin, which left the capital under-farmed while satellites ran surpluses (era 10 metric: short-town share
 * 0.58-0.68 of people at year 0, see developedFood.test.ts).
 */
function layOutFarmland(sim: Sim, civ: Civ): void {
  if (civ.caps.farming <= 0 || !hasUnlocked(civ, B.FARM)) return;
  const w = sim.w;
  const tier = eraToTier(civ.era);
  const towns = [...civ.settlements].map((id) => w.settlements.get(id)!).sort((a, b) => Number(b.capital) - Number(a.capital));
  for (const s of towns) {
    const need = townFoodTarget(s.pop);
    for (let guard = 0; guard < 2000 && ownFoodYear(sim, civ, s) < need && getSites(sim, s).farms < staffableFarms(sim, civ, s); guard++) {
      const tile = findSite(sim, s, BUILDINGS[B.FARM]);
      if (tile === null) break;
      placeBuilding(sim, s, B.FARM, tile, tier);
    }
  }
}

/**
 * Round 11 (famine v7, owner decision "rule 2 + farm fit"): after the nation fit, a town keeps only the farm tiles its
 * post-fit workforce can staff (BALANCE.farmLabor people per tile, the production.ts rule). The layout was made before
 * the fit shrank the town, so the surplus tiles produce nothing and would be counted as food the town does not have.
 * The removed tiles are the last ones found in the town's radius (the layout has no yield order to keep).
 */
export function capFarmsToLabour(sim: Sim, civ: Civ): void {
  const w = sim.w;
  for (const id of civ.settlements) {
    const s = w.settlements.get(id)!;
    if (s.mode !== 'cohort') continue;
    const excess = getSites(sim, s).farms - staffableFarms(sim, civ, s);
    if (excess <= 0) continue;
    const tiles: number[] = [];
    w.map.forRadius(s.x, s.y, Math.max(2, s.radius + 1), (i) => {
      if (w.map.settle[i] === s.id && w.map.bld[i] === B.FARM && !(w.map.bldFlags[i] & BLDF.PART)) tiles.push(i);
    });
    for (const t of tiles.slice(0, excess)) removeBuilding(sim, t);
    markSitesDirty(sim, s.id);
  }
}

/**
 * Round 11 (famine v2, owner decision): a developed nation feeds its towns together, since food moves between the towns of
 * a nation each month (production.ts national pool). A nation shrinks only when its own land cannot feed its whole
 * population: then every town is scaled by the same factor (no lower than 150 people). A town with too little land of its
 * own is never shrunk for that alone (it was, before, so the capital and the largest towns lost their people).
 */
function fitNationToLand(sim: Sim, civ: Civ): void {
  const towns = [...civ.settlements].map((id) => sim.w.settlements.get(id)!).filter((s) => s.mode === 'cohort');
  const need = towns.reduce((a, s) => a + townFoodTarget(s.pop), 0);
  const have = towns.reduce((a, s) => a + ownFoodYear(sim, civ, s), 0);
  const fit = need > 0 ? Math.min(1, have / need) : 1;
  if (fit >= 1) return;
  for (const s of towns) {
    const k = Math.min(1, Math.max(fit, 150 / Math.max(1, s.pop)));
    s.cohorts = s.cohorts.map((v) => v * k);
    s.pop = cohortTotal(s.cohorts);
    s.food *= k;
  }
}

/**
 * Round 10 (mode audit): a developed modern world begins with a diplomatic past instead of every pair neutral.
 * Nations whose cultures hold similar values are friends with trust and a defensive pact; the most different
 * neighbours start cold (tense borders). From the atomic age (era 10) the largest bloc has founded a treaty
 * organization. Measured before: no alliance or organization formed in 100 years of an era-10 world.
 */
function seedDiplomaticPast(sim: Sim): void {
  const w = sim.w;
  const rng = sim.rng;
  const civs = [...w.civs.values()].filter((c) => c.alive);
  if (civs.length < 3) return;
  const dist = (a: Civ, b: Civ) => {
    const va = w.cultures.get(a.cultureId)?.values, vb = w.cultures.get(b.cultureId)?.values;
    if (!va || !vb) return 1;
    const ks = Object.keys(va) as (keyof typeof va)[];
    return Math.sqrt(ks.reduce((t, k) => t + (va[k] - vb[k]) ** 2, 0) / ks.length);
  };
  // two blocs, like a cold war: the two most different cultures anchor them; each nation joins the nearer one
  let seedA = civs[0], seedB = civs[1], far = -1;
  for (const a of civs) for (const b of civs) if (a.id < b.id && dist(a, b) > far) { far = dist(a, b); seedA = a; seedB = b; }
  const blocOf = new Map<number, number>();
  for (const c of civs) blocOf.set(c.id, dist(c, seedA) <= dist(c, seedB) ? 0 : 1);
  blocOf.set(seedA.id, 0); blocOf.set(seedB.id, 1);
  const pairs: { a: Civ; b: Civ; d: number }[] = [];
  for (const a of civs) for (const b of civs) if (a.id < b.id && a.knownCivs.includes(b.id)) pairs.push({ a, b, d: dist(a, b) });
  const across = pairs.filter((p) => blocOf.get(p.a.id) !== blocOf.get(p.b.id)).sort((x, y) => y.d - x.d);
  for (const p of pairs) {
    if (blocOf.get(p.a.id) !== blocOf.get(p.b.id)) continue;
    const rel = ensureRelation(sim, p.a.id, p.b.id);
    rel.opinion = rng.range(35, 55);
    rel.trust = rng.range(0.55, 0.75);
    makeTreaty(sim, p.a, p.b, 'defensive', 40, true);
  }
  for (const p of across.slice(0, Math.max(1, Math.ceil(across.length / 2)))) {
    const rel = ensureRelation(sim, p.a.id, p.b.id);
    rel.opinion = rng.range(-40, -22);
    rel.trust = rng.range(0.1, 0.25);
  }
  // from the atomic age the larger bloc has a treaty organization, unless founding one is the scenario's own goal
  if (w.meta.settings.startEra < 10 || w.meta.scenario === 'standoff') return;
  const big = [0, 1].map((k) => civs.filter((c) => blocOf.get(c.id) === k)).sort((x, y) => y.length - x.length)[0];
  const members = big.filter((c) => big.some((o) => o.id !== c.id && c.knownCivs.includes(o.id))).slice(0, 7).map((c) => c.id);
  if (members.length < 3) return;
  const founder = w.civs.get(members[0])!;
  const phon = phonOfCulture(sim, founder.cultureId);
  const word = phon ? makeName(rng, phon, 'word') : 'Concord';
  const org: IntlOrg = { id: ++w.ids.org, name: `${word} ${rng.pick(['Treaty Organization', 'Pact', 'Alliance', 'Compact'])}`, kind: 'alliance', founded: w.meta.startYear, founder: founder.id, members, atStart: true };
  w.orgs.set(org.id, org);
  logEvent(sim, { type: 'org_founded', cat: 'diplomacy', title: `The ${org.name} binds ${org.members.length} nations in mutual defence`, civs: org.members, importance: 3 });
}
