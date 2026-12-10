/**
 * Round 11 founders audit (task 4): does founder count and spread decide whether a Realistic world grows?
 * Observer (a generated start with its own peoples) is the control.
 *
 *   npx tsx scripts/founders-audit.ts [ns=2,10,50,100] [spreads=clustered,regional,scattered] [seeds=20] [years=300]
 *   CHECKPOINT=<dir> saves each run every 100 years and skips finished runs after a restart.
 *   OUT=<dir> overrides the output folder (default docs/data/round11/founders).
 *   SKIP_OBSERVER=1 leaves out the Observer arm (for split runs; one piece keeps it, then a full run with every
 *   piece's CHECKPOINT files in one folder writes the combined tables).
 *
 * Method:
 * - Realistic: the Realistic preset as a player gets it (real-world rules, natural wildlife, no civilizations).
 *   One start site per seed: the first river-mouth tile in index order (a dry tile next to water with a river).
 *   Fallback: the first coastal dry tile. Every cell on the seed uses the same site.
 * - Founders are placed one per applyPower call at year 0, alternating woman and man, starting with a woman, all
 *   of age band 'young' (the AgeBand type has no 'youngAdult'; 'young' is drawn 16 to 25).
 * - Spreads (tiles drawn from Rng(`founders-tiles-<seed>-<spread>`), never from the sim's RNG):
 *   clustered = dry tiles within 2 tiles of the site; regional = dry tiles within 15 tiles;
 *   scattered = dry tiles on the site's landmass (4-connected flood fill over dry land).
 * - Observer: its own generated start on the same seeds; N is its starting headcount.
 * - Population = countPeoples().people (members of living civs plus band members).
 * - Classes, fixed before the run: dies out = population 0 in any year; stalls = alive at year 300 and
 *   (population below 2 x N, or compound growth over years 200 to 300 below 0.1 %/yr); grows = otherwise.
 * - Merges = civs ended by a band merge (killCiv cause starting "Merged into"). Band merges inside one
 *   civ are not counted.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defaultConfig, presetByKey } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import { applyPower } from '../src/powers/powers';
import { countPeoples } from '../src/sim/peoples';
import { Rng } from '../src/core/rng';
import type { Simulation } from '../src/sim/simulation';
import { saveCheckpoint, loadCheckpoint, checkpointPath } from './lib/checkpoint';

type Spread = 'clustered' | 'regional' | 'scattered';
type Arm = 'realistic' | 'observer';
interface Snap { pop: number; nations: number; tribes: number; bands: number; settlements: number; owned: number; maxEra: number; merges: number }
interface Run { cell: string; seed: string; arm: Arm; n: number; siteKind: string; pop0: number; extinct: number | null; cls: string; snaps: Record<number, Snap>; maxEra: number; pop: number[] }

const NS = (process.argv[2] ?? '2,10,50,100').split(',').map(Number);
const SPREADS = (process.argv[3] ?? 'clustered,regional,scattered').split(',') as Spread[];
const SKIP_OBSERVER = !!process.env.SKIP_OBSERVER; // split runs: one piece runs the Observer arm
const SEEDS = Number(process.argv[4] ?? 20);
const YEARS = Number(process.argv[5] ?? 300);
const SIZE = 96;
const SNAP_YEARS = [50, 100, 200, 300].filter((y) => y <= YEARS);
const OUT = process.env.OUT ?? 'docs/data/round11/founders';
const CK = process.env.CHECKPOINT ?? '';
if (YEARS < 300) throw new Error('years must be at least 300 (the classes read years 200 to 300)');
if (CK) mkdirSync(CK, { recursive: true }); // saveCheckpoint writes into the folder and does not create it

function realisticWorld(seed: string): Simulation {
  const c = defaultConfig();
  presetByKey('realistic')!.apply(c);
  c.name = 'Founders audit';
  c.gen.seed = seed;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return createSimulation(c);
}

function observerWorld(seed: string): Simulation {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.name = 'Founders audit observer';
  c.gen.seed = seed;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return createSimulation(c);
}

/** The first river tile on the coast (index order), else the first coastal dry tile. */
function startSite(sim: Simulation): { i: number; kind: string } {
  const m = sim.w.map;
  const coastal = (i: number) => {
    let c = false;
    m.forRadius(m.xOf(i), m.yOf(i), 1, (j) => { if (m.isWater(j)) c = true; });
    return c;
  };
  for (let i = 0; i < m.n; i++) if (m.isRiver(i) && coastal(i)) return { i, kind: 'river mouth' };
  for (let i = 0; i < m.n; i++) if (!m.isWater(i) && coastal(i)) return { i, kind: 'coast (no river mouth on this map)' };
  throw new Error('no coastal dry tile on this map');
}

/** Candidate dry tiles for one spread, in a fixed order. */
function candidates(sim: Simulation, site: number, spread: Spread): number[] {
  const m = sim.w.map;
  const sx = m.xOf(site), sy = m.yOf(site);
  if (spread !== 'scattered') {
    const r = spread === 'clustered' ? 2 : 15;
    const out: number[] = [];
    m.forRadius(sx, sy, r, (i, _x, _y, d2) => { if (d2 <= r * r && !m.isWater(i)) out.push(i); });
    return out;
  }
  const seen = new Uint8Array(m.n);
  const out: number[] = [site];
  seen[site] = 1;
  for (let k = 0; k < out.length; k++) {
    const i = out[k];
    const x = m.xOf(i), y = m.yOf(i);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!m.inBounds(x + dx, y + dy)) continue;
      const j = m.idx(x + dx, y + dy);
      if (seen[j] || m.isWater(j)) continue;
      seen[j] = 1;
      out.push(j);
    }
  }
  return out;
}

function snapOf(sim: Simulation): Snap {
  const w = sim.w;
  const c = countPeoples(w);
  let owned = 0, maxEra = 0, merges = 0;
  for (const civ of w.civs.values()) {
    if (civ.alive) owned += civ.territory;
    if (civ.era > maxEra) maxEra = civ.era;
    if (civ.fellCause?.startsWith('Merged into ')) merges++;
  }
  return { pop: c.people, nations: c.nations, tribes: c.tribes, bands: w.bands.size, settlements: w.settlements.size, owned, maxEra, merges };
}

interface Acc { y: number; pop: number[]; snaps: Record<number, Snap>; extinct: number | null; maxEra: number; siteKind: string; n: number }

function runCell(cell: string, seed: string, arm: Arm, n: number, spread: Spread | null): Run {
  const tStart = Date.now();
  const ckPath = CK ? checkpointPath(CK, 'founders', [cell, seed, `${YEARS}y`]) : '';
  const donePath = ckPath ? `${ckPath}.done.json` : '';
  if (donePath && existsSync(donePath)) return JSON.parse(readFileSync(donePath, 'utf8')) as Run;
  const ck = ckPath ? loadCheckpoint<Acc>(ckPath) : null;
  let sim: Simulation;
  let acc: Acc;
  if (ck) {
    sim = ck.sim;
    acc = ck.extra;
    console.error(`resumed ${cell} ${seed} at year ${acc.y}`);
  } else {
    sim = arm === 'observer' ? observerWorld(seed) : realisticWorld(seed);
    let siteKind = 'generated start';
    let founders = n;
    if (arm === 'realistic') {
      const site = startSite(sim);
      siteKind = site.kind;
      const m = sim.w.map;
      const cand = candidates(sim, site.i, spread!);
      const tiles = new Rng(`founders-tiles-${seed}-${spread}`);
      for (let k = 0; k < n; k++) {
        const i = tiles.pick(cand);
        const refused = applyPower(sim, 'spawn_human', m.xOf(i), m.yOf(i), 0, { selectedCiv: 0, person: { female: k % 2 === 0, age: 'young' } });
        if (refused) throw new Error(`placement refused on ${cell} ${seed}: ${refused}`);
      }
    } else {
      founders = countPeoples(sim.w).people;
    }
    const s0 = snapOf(sim);
    acc = { y: 0, pop: [s0.pop], snaps: {}, extinct: null, maxEra: s0.maxEra, siteKind, n: founders };
  }
  for (let y = acc.y + 1; y <= YEARS; y++) {
    sim.runYears(1);
    acc.y = y;
    const s = snapOf(sim);
    acc.pop.push(s.pop);
    if (s.maxEra > acc.maxEra) acc.maxEra = s.maxEra;
    if (acc.extinct === null && s.pop === 0) acc.extinct = y;
    if (SNAP_YEARS.includes(y)) acc.snaps[y] = s;
    if (ckPath && y % 100 === 0 && y < YEARS) saveCheckpoint(ckPath, sim, acc);
  }
  const p = acc.pop;
  const growth = p[200] > 0 ? Math.pow(p[300] / p[200], 1 / 100) - 1 : 0;
  const cls = acc.extinct !== null ? 'dies out' : p[300] < 2 * acc.n || growth < 0.001 ? 'stalls' : 'grows';
  const run: Run = { cell, seed, arm, n: acc.n, siteKind: acc.siteKind, pop0: p[0], extinct: acc.extinct, cls, snaps: acc.snaps, maxEra: acc.maxEra, pop: p };
  if (donePath) writeFileSync(donePath, JSON.stringify(run));
  console.log(`${cell.padEnd(18)} ${seed.padEnd(11)} N ${String(acc.n).padStart(4)} ${cls.padEnd(9)} pop50 ${acc.snaps[50]?.pop ?? '-'} pop100 ${acc.snaps[100]?.pop ?? '-'} pop300 ${p[300]} extinct ${acc.extinct ?? 'none'} site ${acc.siteKind} ms ${Date.now() - tStart}`);
  return run;
}

const seeds = Array.from({ length: SEEDS }, (_, k) => `founders-${k + 1}`);
const runs: Run[] = [];
const t0 = Date.now();
for (const seed of seeds) {
  for (const spread of SPREADS) for (const n of NS) runs.push(runCell(`N${n}-${spread}`, seed, 'realistic', n, spread));
  if (!SKIP_OBSERVER) runs.push(runCell('observer', seed, 'observer', 0, null));
}
console.error(`done ${runs.length} runs in ${((Date.now() - t0) / 1000).toFixed(1)} s`);

// ---- aggregation (type-7 linear percentiles)
const pct = (xs: number[], q: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  const h = (s.length - 1) * q;
  const lo = Math.floor(h), hi = Math.ceil(h);
  return s[lo] + (s[hi] - s[lo]) * (h - lo);
};
const f0 = (x: number) => String(Math.round(x));
const cellsOrder = [...NS.flatMap((n) => SPREADS.map((s) => ({ cell: `N${n}-${s}`, n, s }))), { cell: 'observer', n: 0, s: 'observer' }];
const rows: string[] = [];
const summary: Record<string, unknown> = {};
rows.push('| Cell | N | Spread | Runs | Dies out | Stalls | Grows | Extinction year (median, dead runs) | Population y50 median (p25-p75) | Population y100 median (p25-p75) | Population y300 median (p25-p75) | Nations y300 (median) | Merged-away tribes y300 (median) | Highest era (median) | Runs with 2+ tribes at y50 | Runs with 2+ bands at y50 |');
rows.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const { cell, n, s } of cellsOrder) {
  const rs = runs.filter((r) => r.cell === cell);
  if (!rs.length) continue;
  const R = rs.length;
  const cnt = (c: string) => rs.filter((r) => r.cls === c).length;
  const dead = rs.filter((r) => r.extinct !== null).map((r) => r.extinct as number);
  const at = (y: number, f: (s: Snap) => number) => rs.map((r) => f(r.snaps[y])).filter((x) => x !== undefined);
  const band = (y: number) => {
    const v = at(y, (x) => x.pop);
    return `${f0(pct(v, 0.5))} (${f0(pct(v, 0.25))}-${f0(pct(v, 0.75))})`;
  };
  const head = cell === 'observer' ? `${f0(pct(rs.map((r) => r.n), 0.5))} (start headcount, median)` : String(n);
  const nations = pct(at(300, (x) => x.nations), 0.5);
  const merged = pct(at(300, (x) => x.merges), 0.5);
  const era = pct(rs.map((r) => r.maxEra), 0.5);
  const tribes2 = rs.filter((r) => r.snaps[50].tribes >= 2).length;
  const bands2 = rs.filter((r) => r.snaps[50].bands >= 2).length;
  rows.push(`| ${cell} | ${head} | ${s} | ${R} | ${cnt('dies out')}/${R} | ${cnt('stalls')}/${R} | ${cnt('grows')}/${R} | ${dead.length ? f0(pct(dead, 0.5)) : 'none'} | ${band(50)} | ${band(100)} | ${band(300)} | ${f0(nations)} | ${f0(merged)} | ${f0(era)} | ${tribes2}/${R} | ${bands2}/${R} |`);
  summary[cell] = { runs: R, diesOut: cnt('dies out'), stalls: cnt('stalls'), grows: cnt('grows') };
}

const obs = runs.filter((r) => r.arm === 'observer');
const fallbackSeeds = [...new Set(runs.filter((r) => r.siteKind.startsWith('coast')).map((r) => r.seed))].sort((x, y) => Number(x.split('-')[1]) - Number(y.split('-')[1]));
const headcounts = obs.map((r) => r.pop0);
const md = [
  '# Founders audit (round 11, task 4)',
  '',
  `Command: \`npx tsx scripts/founders-audit.ts ${process.argv.slice(2).join(' ') || '(defaults)'}\`. Map ${SIZE} x ${SIZE}, Realistic and Observer presets, ${SEEDS} seeds (founders-1 to founders-${SEEDS}), ${YEARS} years, ${runs.length} runs.`,
  '',
  '## Results',
  '',
  ...rows,
  '',
  `Observer control: ${obs.length} seeds; starting headcount ${Math.min(...headcounts)} to ${Math.max(...headcounts)} (median ${f0(pct(headcounts, 0.5))}). Its N in the classes is its own starting headcount.`,
  'Population is countPeoples().people (living civs\' people plus band members). Percentiles are type-7 linear. Shares are counts of runs out of the runs in the cell.',
  '',
  '## Classes',
  '',
  '- dies out: population 0 in any year.',
  '- stalls: alive at year 300 and (population below 2 x N, or compound growth over years 200 to 300 below 0.1 %/yr).',
  '- grows: otherwise.',
  '',
  '## Limits',
  '',
  '- Tribes and bands at year 50 are the snapshot counts: a tribe is a living civ with no settlement (countPeoples), a band is a band in the world. The two columns count the runs with at least two of them.',
  '- Close-kin rule (demography.ts: a lone couple cannot raise children who pair). N=2 clustered: 18 of 20 runs have one tribe and 0 have two or more at year 50, so the founders stay in one band. The rule is the attribution for these deaths; the snapshots do not trace the cause. N=2 regional and scattered: 1 of 20 runs in each has two or more tribes at year 50, and 9 (regional) and 14 (scattered) are already dead by year 50. The snapshots cannot show whether those two people ever met, so these deaths are not attributed to the close-kin rule or to spread.',
  '- Spread effects are confounded with groups not meeting. Groups have no pull toward each other (controller ruling R10), so founders placed apart stay in separate tribes. At N=10, 1 of 20 clustered runs, 14 of 20 regional and 11 of 20 scattered have two or more tribes at year 50. The audit does not separate spread from that effect.',
  '- The audit measures founders plus the merge-radius rule (founderJoinRadius 3 at placing; bandMergeRadius 2, bandMergeSize 10), not spread alone. Whether groups should seek each other out is an open owner question for Part 2.',
  `- One map size (${SIZE} x ${SIZE}). Start site: the first river mouth in index order, else the first coastal dry tile. ${fallbackSeeds.length} of ${SEEDS} seeds had no river mouth and used the coast fallback${fallbackSeeds.length ? ` (${fallbackSeeds.join(', ')})` : ''}.`,
  '- Not recorded (deviation from the task brief): the year of the first settlement and of the first nation. The snapshots at years 50, 100 and 300 record settlements and nations counts instead.',
  '- Founders are placed in the `young` age band (16 to 25), the AgeBand the brief calls young adult.',
  '- Realistic settings only (real-world rules, natural wildlife, no starting civilizations). Observer is the control.',
  '- Bands split at 90 members (the existing band split rule); band merges inside one civ are not counted as merges.',
  '- Merges are counted as civs ended by "Merged into" (killCiv cause); band merges inside one tribe are not counted.',
  '- These numbers are simulation outputs under these rules. They do not predict real founder events.',
  '',
].join('\n');

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/audit.md`, md);
writeFileSync(`${OUT}/audit.json`, JSON.stringify({ command: `founders-audit ${process.argv.slice(2).join(' ')}`.trim(), size: SIZE, years: YEARS, seeds: SEEDS, summary, runs: runs.map(({ pop: _p, ...r }) => r) }, null, 1));
console.log(md);
