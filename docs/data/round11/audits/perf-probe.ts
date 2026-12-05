/**
 * Round 11 Part 1.3 (brief §4): large-map tick cost, and finding F2 (herds that have stayed are re-picked every
 * other tick by pickTarget, with no cooldown, so a cooldown would change the random stream).
 *
 *   npx tsx docs/data/round11/audits/perf-probe.ts [size=320] [preset=default|realistic] [years=100]
 *
 * Timings are wall-clock on this machine with whatever else was running (noted in the audit VALIDATION section).
 * The F2 counts are exact for the herd tick: before each step the probe replays herdsTick's call condition
 * (d < 0.3, or (tick + id) % 60 === 0, on the half of herds that move this tick). The per-call cost and draw count
 * are measured by calling pickTarget on herds that have arrived, on a throwaway copy of the state.
 */
import { defaultConfig, presetByKey } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { pickTarget } from '../../../../src/ecology/ecology';
import { SPECIES_BY_KEY } from '../../../../src/ecology/species';
import { TICKS_PER_YEAR } from '../../../../src/core/time';
import type { Simulation } from '../../../../src/sim/simulation';
import type { Herd } from '../../../../src/sim/types';

const SIZE = Number(process.argv[2] ?? 320);
const PRESET = process.argv[3] ?? 'default';
const YEARS = Number(process.argv[4] ?? 100);

const cfg = defaultConfig();
cfg.name = 'Perf probe';
if (PRESET !== 'default') presetByKey(PRESET === 'realistic' ? 'observer' : PRESET)!.apply(cfg); // as scripts/modernization.ts
cfg.gen.seed = 'perf-probe';
cfg.gen.width = SIZE;
cfg.gen.height = SIZE;

const t0 = performance.now();
const sim: Simulation = createSimulation(cfg);
const createMs = performance.now() - t0;
const herds0 = sim.w.herds.size;

const timeYears = (n: number): number => {
  const t = performance.now();
  sim.runYears(n);
  return (performance.now() - t) / n;
};
const yr0 = timeYears(3); // years 0-3, includes first-touch allocation
sim.runYears(Math.max(0, YEARS - 3));
const yr100 = timeYears(3); // years YEARS-3 .. YEARS

// F2: replay herdsTick's call condition before each step (exact for the herd tick)
let arrived = 0, timer = 0;
let draws = 0;
const rng = sim.rng as unknown as { u32: () => number };
const inner = rng.u32.bind(rng);
let counting = false;
rng.u32 = () => { if (counting) draws++; return inner(); };
let drawsInStays = 0, staysN = 0; // draws made by pickTarget calls for herds that had arrived
const stepCounted = (): void => {
  const w = sim.w;
  const t = w.tick + 1;
  const par = t & 1;
  for (const h of w.herds.values()) {
    if ((h.id & 1) !== par) continue;
    const d = Math.hypot(h.tx - h.x, h.ty - h.y);
    if (d < 0.3) arrived++;
    else if ((t + h.id) % 60 === 0) timer++;
  }
  sim.step();
};
for (let k = 0; k < 3 * TICKS_PER_YEAR; k++) stepCounted();

// per-call cost and draws for herds that have arrived (state at the probe year)
const arrivedHerds: Herd[] = [...sim.w.herds.values()].filter((h) => Math.hypot(h.tx - h.x, h.ty - h.y) < 0.3).slice(0, 400);
const sample = arrivedHerds.slice(0, 200);
counting = true;
const tc = performance.now();
for (const h of sample) {
  const before = draws;
  pickTarget(sim, h, SPECIES_BY_KEY[h.species]);
  drawsInStays += draws - before;
  staysN++;
}
const callMs = (performance.now() - tc) / Math.max(1, sample.length);
counting = false;
const drawsPerCall = drawsInStays / Math.max(1, staysN);

const callsPerYear = (arrived + timer) / 3;
const arrivedPerYear = arrived / 3;
const timerPerYear = timer / 3;
const ms = yr100;
const shareOfYear = (callsPerYear * callMs) / ms;

const lines = [
  `perf probe · ${SIZE}² · preset ${PRESET} · seed perf-probe · ${YEARS} years · node ${process.version} · ${process.platform}`,
  `world created in ${createMs.toFixed(0)} ms · herds at start ${herds0} · herds at year ${YEARS} ${sim.w.herds.size} · monsters ${sim.w.monsters.size}`,
  `ms per sim-year: years 0-3 ${yr0.toFixed(1)} (${(yr0 / TICKS_PER_YEAR).toFixed(3)} ms per tick) · years ${YEARS - 3}-${YEARS} ${yr100.toFixed(1)} (${(yr100 / TICKS_PER_YEAR).toFixed(3)} ms per tick)`,
  `F2 herd tick, per sim-year (mean over the last 3 years): pickTarget calls on arrived herds ${arrivedPerYear.toFixed(0)} · timer re-picks ${timerPerYear.toFixed(0)} · total ${callsPerYear.toFixed(0)}`,
  `F2 cost: ${callMs.toFixed(4)} ms per pickTarget call (${sample.length} arrived herds), ${drawsPerCall.toFixed(2)} rng draws per arrived re-pick; estimated share of the year ${(100 * shareOfYear).toFixed(2)}%`,
];
console.log(lines.join('\n'));
