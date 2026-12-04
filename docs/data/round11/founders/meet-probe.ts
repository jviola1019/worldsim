/**
 * Founders diagnostic (round 11, Task 2): do lone people meet? Measurement only; nothing here changes src.
 *
 * Modes (argv[2]):
 *   A      Realistic, 128 map, seeds meet-1..meet-20. Ten young adults (alternating woman and man) placed one per call
 *          with applyPower, scattered within 6 tiles of a start site. 50 years. Per seed: the first year two human bands
 *          were within 2 tiles, the months (of 600) with a pair that close, merges, and the year everyone was dead.
 *   Aover  The same seeds with a probe-only override (not in src): every tick, each human band with fewer than
 *          bandMergeSize members aims at the nearest other human band within 12 tiles (this replaces the camp choice,
 *          so chooseCamp's crowding penalty no longer decides where it goes); the merge pass also runs at every month
 *          start. The override does NOT remove the crowding term inside chooseCamp itself: it is bypassed by overwriting
 *          the target after each tick, which is the only hook a probe can reach without editing src.
 *   B      Couples. Seeds couple-1..couple-20, Realistic. Arm "couple": one woman and one man (young adults) on one tile.
 *          Arm "band10": ten (5 women, 5 men) on one tile. 300 years, scanned monthly. Per seed and arm: the year the
 *          first founder paired, births (children whose mother or father is a founder), children alive at 50, and the
 *          population at 50, 100 and 300.
 *
 * Run (one mode at a time): node_modules/.bin/tsx docs/data/round11/founders/meet-probe.ts A|Aover|B
 */
import { defaultConfig, presetByKey } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { applyPower } from '../../../../src/powers/powers';
import { mergeSmallBands } from '../../../../src/population/bands';
import { boundaryPopulation } from '../../../../src/population/ledger';
import { BALANCE } from '../../../../src/config/balance';
import { TICKS_PER_MONTH, TICKS_PER_YEAR } from '../../../../src/core/time';
import type { Simulation } from '../../../../src/sim/simulation';
import type { Band } from '../../../../src/sim/types';

const MODE = process.argv[2] ?? 'A';
const YEARS_A = 50;
const YEARS_B = 300;

function world(seed: string): Simulation {
  const c = defaultConfig();
  c.name = 'Meet';
  c.gen.seed = seed;
  c.gen.width = 128;
  c.gen.height = 128;
  presetByKey('realistic')!.apply(c);
  c.gen.width = 128;
  c.gen.height = 128;
  return createSimulation(c);
}

function dry(sim: Simulation, x: number, y: number): boolean {
  const m = sim.w.map;
  return m.inBounds(x, y) && !m.isWater(m.idx(x, y));
}

function startSite(sim: Simulation): { x: number; y: number } {
  for (let k = 0; k < 20000; k++) {
    const x = sim.rng.int(8, sim.w.map.w - 9);
    const y = sim.rng.int(8, sim.w.map.h - 9);
    if (dry(sim, x, y)) return { x, y };
  }
  throw new Error('no dry start site');
}

function humanBands(sim: Simulation): Band[] {
  return [...sim.w.bands.values()].filter((b) => b.species === 'human');
}

function minPairDistance(sim: Simulation): number {
  const bs = humanBands(sim);
  let best = Infinity;
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const d = Math.hypot(bs[i].x - bs[j].x, bs[i].y - bs[j].y);
      if (d < best) best = d;
    }
  }
  return best;
}

function aliveHumans(sim: Simulation): number {
  let n = 0;
  for (const p of sim.w.persons.values()) if (p.died === undefined && p.species === 'human') n++;
  return n;
}

/** Probe-only override: each small human band aims at the nearest other human band within 12 tiles, every tick. */
function pullSmallBands(sim: Simulation): void {
  const bs = humanBands(sim);
  for (const b of bs) {
    if (b.members.length >= BALANCE.bandMergeSize) continue;
    let best: Band | undefined;
    let bestD2 = 144;
    for (const o of bs) {
      if (o === b) continue;
      const d2 = (o.x - b.x) ** 2 + (o.y - b.y) ** 2;
      if (d2 <= bestD2) {
        bestD2 = d2;
        best = o;
      }
    }
    if (best) {
      b.tx = best.x;
      b.ty = best.y;
    }
  }
}

/** Merges counted by world state at each month start: a band that vanished while its living members moved into a band that existed before. */
function mergesBetween(before: Map<number, number[]>, sim: Simulation): number {
  let n = 0;
  for (const [id, members] of before) {
    if (sim.w.bands.has(id)) continue;
    const living = members.map((m) => sim.w.persons.get(m)).filter((p) => p && p.died === undefined);
    if (living.some((p) => p && p.bandId !== id && before.has(p.bandId))) n++;
  }
  return n;
}

function bandSnapshot(sim: Simulation): Map<number, number[]> {
  return new Map([...sim.w.bands.values()].map((b) => [b.id, [...b.members]]));
}

function runA(seed: string, override: boolean): string {
  const sim = world(seed);
  const site = startSite(sim);
  let placed = 0;
  let attempts = 0;
  while (placed < 10 && attempts < 5000) {
    attempts++;
    const x = site.x + sim.rng.int(-6, 6);
    const y = site.y + sim.rng.int(-6, 6);
    if (Math.hypot(x - site.x, y - site.y) > 6 || !dry(sim, x, y)) continue;
    const refused = applyPower(sim, 'spawn_human', x, y, 0, { selectedCiv: 0, person: { female: placed % 2 === 0, age: 'adult' } });
    if (!refused) placed++;
  }
  let snap = bandSnapshot(sim);
  let firstClose = -1;
  let monthsClose = 0;
  let merges = 0;
  let allDead = -1;
  const ticks = YEARS_A * TICKS_PER_YEAR;
  for (let t = 1; t <= ticks; t++) {
    sim.runTicks(1);
    if (override) pullSmallBands(sim);
    if (sim.w.tick % TICKS_PER_MONTH !== 0) continue;
    const d = minPairDistance(sim);
    if (d <= 2) {
      monthsClose++;
      if (firstClose < 0) firstClose = sim.year;
    }
    merges += mergesBetween(snap, sim);
    snap = bandSnapshot(sim);
    if (allDead < 0 && aliveHumans(sim) === 0) allDead = sim.year;
  }
  const alive = aliveHumans(sim);
  return `${seed} placed ${placed} firstWithin2Year ${firstClose < 0 ? 'none' : firstClose} monthsWithin2 ${monthsClose}/${YEARS_A * 12} merges ${merges} allDeadYear ${allDead < 0 ? 'none' : allDead} aliveAt50 ${alive} pop50 ${boundaryPopulation(sim)}`;
}

function runB(seed: string, arm: 'couple' | 'band10'): string {
  const sim = world(seed);
  const site = startSite(sim);
  const before = new Set(sim.w.persons.keys());
  const n = arm === 'couple' ? 2 : 10;
  for (let i = 0; i < n; i++) {
    const refused = applyPower(sim, 'spawn_human', site.x, site.y, 0, { selectedCiv: 0, person: { female: arm === 'couple' ? i === 0 : i % 2 === 0, age: 'young' } });
    if (refused) throw new Error(`placement refused: ${refused}`);
  }
  const founders = [...sim.w.persons.keys()].filter((id) => !before.has(id));
  const F = new Set(founders);
  const children = new Set<number>();
  const pairedKids = new Set<number>(); // children who had a spouse in any month
  let pairedYear = -1;
  const pop: Record<number, number> = {};
  let childrenAt50 = 0;
  let foundersAt50 = 0;
  for (let y = 1; y <= YEARS_B; y++) {
    for (let m = 0; m < 12; m++) {
      sim.runTicks(TICKS_PER_MONTH);
      for (const p of sim.w.persons.values()) {
        if (F.has(p.id) && pairedYear < 0 && p.spouseId) pairedYear = sim.year;
        if ((F.has(p.motherId) || F.has(p.fatherId)) && !F.has(p.id)) children.add(p.id);
        if (children.has(p.id) && p.spouseId) pairedKids.add(p.id);
      }
    }
    if (y === 50) {
      childrenAt50 = [...children].filter((id) => sim.w.persons.get(id)?.died === undefined).length;
      foundersAt50 = founders.filter((id) => sim.w.persons.get(id)?.died === undefined).length;
    }
    if (y === 50 || y === 100 || y === 300) pop[y] = boundaryPopulation(sim);
  }
  // the group's civ ledger (cumulative, all years): deaths and famine deaths of everyone in the civ
  const L = sim.w.civs.get(sim.w.persons.get(founders[0])?.civId ?? 0)?.ledger;
  return `${seed} ${arm} paired ${pairedYear < 0 ? 'never' : pairedYear} births ${children.size} childrenWhoPaired ${pairedKids.size} foundersAliveAt50 ${foundersAt50}/${founders.length} childrenAliveAt50 ${childrenAt50} pop50 ${pop[50]} pop100 ${pop[100]} pop300 ${pop[300]} ledgerDeaths ${L?.deaths ?? 0} ledgerFamine ${L?.famine ?? 0} ledgerBirths ${L?.births ?? 0}`;
}

if (MODE === 'A' || MODE === 'Aover') {
  for (let i = 1; i <= 20; i++) console.log(runA(`meet-${i}`, MODE === 'Aover'));
} else if (MODE === 'B') {
  for (let i = 1; i <= 20; i++) {
    console.log(runB(`couple-${i}`, 'couple'));
    console.log(runB(`couple-${i}`, 'band10'));
  }
} else throw new Error(`unknown mode ${MODE}`);
