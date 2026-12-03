/**
 * Founders (round 11, Task 2): regression probe.
 *
 * Rows 1-3: the default Observer world at era 1 (the same settings scripts/mode-audit.ts configFor uses for 'observer')
 * for seeds hash-a, hash-b and hash-c. Prints the sha256 of the encoded world (meta.createdAt zeroed) at year 0 and
 * year 2, and the world population at year 50.
 *
 * Row 4: a Realistic world on hash-a with 10 adults placed by hand (alternating woman and man, scattered within 6 tiles
 * through applyPower('spawn_human')). Observer allows no powers, so the placing row cannot run there. Prints the
 * population at year 50, with the merges and the wars below.
 *
 * Merges and wars are counted from world state only, once a year: a band that vanished while living members of it
 * moved into a band that existed before the year (a merge; settling or dying out does not count); a war that was open
 * at the start of the year and ended in it with a participant dead (killCiv or peaceCheck ending a war with a dead
 * belligerent).
 *
 * Run: node_modules/.bin/tsx docs/data/round11/founders/merge-probe.ts
 */
import { createHash } from 'node:crypto';
import { defaultConfig, presetByKey } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { encodeWorld } from '../../../../src/persistence/serialize';
import { boundaryPopulation } from '../../../../src/population/ledger';
import { applyPower } from '../../../../src/powers/powers';
import { TICKS_PER_YEAR } from '../../../../src/core/time';
import type { Simulation } from '../../../../src/sim/simulation';

interface Tally {
  merges: number;
  warsEndedDead: number;
}

function world(seed: string, preset: 'observer' | 'realistic'): Simulation {
  const c = defaultConfig();
  c.name = 'Probe';
  c.gen.seed = seed;
  c.gen.width = 128;
  c.gen.height = 128;
  presetByKey(preset)!.apply(c);
  c.gen.width = 128;
  c.gen.height = 128;
  return createSimulation(c);
}

function hashOf(sim: Simulation): string {
  sim.w.meta.createdAt = 0;
  return createHash('sha256').update(encodeWorld(sim.w)).digest('hex');
}

/** Runs `advance` and adds the merges and dead-belligerent war endings it caused (from world state) to the tally. */
function tallied(sim: Simulation, t: Tally, advance: () => void): void {
  const w = sim.w;
  const bandsBefore = new Map([...w.bands.values()].map((b) => [b.id, [...b.members]]));
  const warsOpen = new Map([...w.wars.values()].filter((x) => !x.end).map((x) => [x.id, [...x.attackers, ...x.defenders]]));
  advance();
  for (const [id, members] of bandsBefore) {
    if (w.bands.has(id)) continue;
    const living = members.map((m) => w.persons.get(m)).filter((p) => p && p.died === undefined);
    if (living.some((p) => p && p.bandId !== id && bandsBefore.has(p.bandId))) t.merges++;
  }
  for (const [id, parts] of warsOpen) {
    const war = w.wars.get(id);
    if (war?.end !== undefined && parts.some((c) => !w.civs.get(c)?.alive)) t.warsEndedDead++;
  }
}

function runYears(sim: Simulation, years: number, t: Tally): void {
  for (let y = 0; y < years; y++) tallied(sim, t, () => sim.runYears(1));
}

for (const seed of ['hash-a', 'hash-b', 'hash-c']) {
  const t: Tally = { merges: 0, warsEndedDead: 0 };
  const sim = world(seed, 'observer');
  const year0 = hashOf(sim);
  runYears(sim, 2, t);
  const year2 = hashOf(sim);
  runYears(sim, 48, t);
  console.log(`${seed} year0 ${year0} year2 ${year2} pop50 ${boundaryPopulation(sim)} merges ${t.merges} warsEndedDead ${t.warsEndedDead}`);
}

// Row 4: ten adults placed by hand in a Realistic world, so the merge pass has to fire.
const placing = world('hash-a', 'realistic');
const m = placing.w.map;
const OFFSETS = [[0, 0], [2, 1], [4, 3], [1, 4], [5, 0], [3, 6], [6, 5], [0, 3], [4, 6], [2, 5]];
let origin: { x: number; y: number } | undefined;
for (let y = 8; y < m.h - 8 && !origin; y++) {
  for (let x = 8; x < m.w - 8 && !origin; x++) {
    if (OFFSETS.every(([dx, dy]) => !m.isWater(m.idx(x + dx, y + dy)))) origin = { x, y };
  }
}
if (!origin) throw new Error('no dry ground for the placing row');
let placed = 0;
OFFSETS.forEach(([dx, dy], i) => {
  const refused = applyPower(placing, 'spawn_human', origin!.x + dx, origin!.y + dy, 0, { selectedCiv: 0, person: { female: i % 2 === 0, age: 'adult' } });
  if (refused) console.log(`refused: ${refused}`);
  else placed++;
});
const tp: Tally = { merges: 0, warsEndedDead: 0 };
runYears(placing, 50, tp);
console.log(`placed10 hash-a realistic placed ${placed} pop50 ${boundaryPopulation(placing)} merges ${tp.merges} warsEndedDead ${tp.warsEndedDead}`);

// Row 5: the pass fires in a run. A woman and a man placed 4 tiles apart form two bands. The pass runs on the tick that
// starts each year (sim.step increments the tick first), and bands wander during the year before it, so as a setup
// step (not a rule) both bands are set 2 tiles apart on the tick before that boundary; the single step then runs the pass.
const pair = world('hash-a', 'realistic');
const pmap = pair.w.map;
let row: { x: number; y: number } | undefined;
for (let y = 8; y < pmap.h - 8 && !row; y++) {
  for (let x = 8; x < pmap.w - 8 && !row; x++) {
    if ([0, 1, 2, 3, 4].every((k) => !pmap.isWater(pmap.idx(x + k, y)))) row = { x, y };
  }
}
if (!row) throw new Error('no dry row for the pair row');
applyPower(pair, 'spawn_human', row.x, row.y, 0, { selectedCiv: 0, person: { female: true, age: 'adult' } });
applyPower(pair, 'spawn_human', row.x + 4, row.y, 0, { selectedCiv: 0, person: { female: false, age: 'adult' } });
pair.runTicks(TICKS_PER_YEAR - 1);
const bandsAtStart = pair.w.bands.size;
const [womanBand, manBand] = [...pair.w.bands.values()];
for (const [b, x] of [[womanBand, row.x + 0.5], [manBand, row.x + 2.5]] as const) {
  b.x = x;
  b.y = row.y + 0.5;
  b.tx = b.x;
  b.ty = b.y;
}
const tq: Tally = { merges: 0, warsEndedDead: 0 };
tallied(pair, tq, () => pair.runTicks(1)); // the tick that starts year 1
runYears(pair, 49, tq);
console.log(`pair2 hash-a realistic bands before the setup step ${bandsAtStart} (woman band ${womanBand.id}, man band ${manBand.id} set 2 tiles apart) bands at year50 ${pair.w.bands.size} pop50 ${boundaryPopulation(pair)} merges ${tq.merges} warsEndedDead ${tq.warsEndedDead}`);
