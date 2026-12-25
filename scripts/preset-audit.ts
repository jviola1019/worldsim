/**
 * Every preset proves itself (simple start, 2026-12-25). For each New World choice, each world law and each start or
 * scenario, the table below names the thing it promises to change and in which direction. The table and the rules were
 * committed before the first scored run:
 *  - a choice or law passes when its last end beats its first end in the named measure in at least 10 of 12 worlds (same
 *    seed at every end) and the medians rise in the order of the ends; an end marked `off` must measure 0 in all 12;
 *  - a yes-or-no promise passes when it holds in at least 10 of 12 worlds;
 *  - a scenario goal passes when 6 of 12 worlds reach it, a goal called "Long-term" when 1 of 12 does;
 *  - land shapes: tests/world/presets.test.ts at 192 tiles, 12 seeds, each shape in at least 10 of 12
 *    (`SHAPE_SEEDS=12 SHAPE_SIZE=192 npx vitest run tests/world/presets.test.ts -t geometry`).
 * Disclosed: two trial runs on other seeds (`probe-0`, `probe-1`) came first. They set the year windows, corrected two
 * measures (people who moved, belief events) and made two steps stronger ("Often" disasters 2 to 4, horrors once in 25
 * years instead of 150). No scored seed was looked at before this table was committed.
 * `future` is a measurement, not a test: the years in which worlds started at Atomic & Space reach eras 11 to 15.
 *
 *   PART=1/8 npx tsx scripts/preset-audit.ts <out dir> [seeds=12] [seed prefix=audit] [only=key,key]
 *   npx tsx scripts/preset-audit.ts report <out dir>
 * One line per world is appended to <out dir>/part-<i>.jsonl; a restarted part skips the worlds already there.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { DEFAULT_OPTIONS, OPTIONS, toConfig, type Options, type Step } from '../src/config/options';
import { MAX_START_ERA, WORLD_SIZES } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import type { Simulation } from '../src/sim/simulation';
import type { WorldLaws } from '../src/sim/types';
import { TICKS_PER_YEAR } from '../src/core/time';
import { countPeoples } from '../src/sim/peoples';
import { TECH_BY_ID } from '../src/technology/techData';
import { boundaryPopulation } from '../src/population/ledger';
import { B } from '../src/civilizations/buildingTypes';
import { T } from '../src/world/terrain';
import { SCENARIOS } from '../src/scenarios/scenarios';
import { MODES, auditMode } from './mode-audit';

/** A world that ran, with the events since its start counted by type and the people who moved. */
interface Run { sim: Simulation; ev: Record<string, number>; moved: number }
interface Contrast {
  key: string;
  /** What is measured, in words. */
  measure: string;
  years: number;
  /** The ends in rising order of the measure. */
  ends: { name: string; off?: true; options: Partial<Options>; law?: Partial<WorldLaws> }[];
  value: (r: Run) => number;
}

const share = (sim: Simulation, kinds: number[]) => {
  const m = sim.w.map;
  let land = 0, hit = 0;
  for (let i = 0; i < m.n; i++) if (m.isLand(i)) { land++; if (kinds.includes(m.terrain[i])) hit++; }
  return hit / land;
};
const count = (r: Run, ...types: string[]) => types.reduce((a, t) => a + (r.ev[t] ?? 0), 0);
const alive = (sim: Simulation) => [...sim.w.civs.values()].filter((c) => c.alive);
const leaderTechs = (sim: Simulation) => Math.max(0, ...alive(sim).map((c) => Object.values(c.techs).filter((t) => t?.known).length));
const NATURAL = ['disaster', 'geomagnetic_storm', 'superflare', 'great_eruption', 'supervolcano', 'impact', 'gamma_ray_burst'];

/** The three steps of a New World choice; `fewer`: the measure falls from the first step to the last. */
const steps = (key: (typeof OPTIONS)[number]['key'], measure: string, years: number, value: Contrast['value'], base: Partial<Options>, o: { fewer?: true; off?: true } = {}): Contrast => {
  const ends = ([-1, 0, 1] as Step[]).map((s, k) => ({ name: OPTIONS.find((x) => x.key === key)!.steps[k], options: { ...base, [key]: s }, ...(o.off && k === 0 ? { off: true as const } : {}) }));
  return { key, measure, years, value, ends: o.fewer ? ends.reverse() : ends };
};
/** A world law switched in the World laws panel right after the world begins. */
const law = (key: keyof WorldLaws, measure: string, years: number, value: Contrast['value'], base: Partial<Options>, off = true): Contrast => ({
  key: 'law:' + key, measure, years, value,
  ends: [{ name: 'off', ...(off ? { off: true as const } : {}), options: base, law: { [key]: false } }, { name: 'on', options: base, law: { [key]: true } }],
});
const slider = (key: 'populationCap' | 'researchSpeed', measure: string, years: number, value: Contrast['value'], base: Partial<Options>, lo: [string, number], hi: [string, number]): Contrast => ({
  key: 'law:' + key, measure, years, value, ends: [lo, hi].map(([name, v]) => ({ name, options: base, law: { [key]: v } })),
});

export const CONTRASTS: Contrast[] = [
  { key: 'size', measure: 'land tiles', years: 0, value: (r) => r.sim.w.map.elev.filter((_, i) => r.sim.w.map.isLand(i)).length, ends: WORLD_SIZES.map((s) => ({ name: s.label, options: { size: s.key } })) },
  steps('mountains', 'hills and mountains, share of the land', 0, (r) => share(r.sim, [T.HILLS, T.MOUNTAIN]), {}),
  steps('climate', 'snow, ice, tundra and taiga, share of the land', 0, (r) => share(r.sim, [T.SNOW, T.GLACIER, T.TUNDRA, T.TAIGA]), {}, { fewer: true }),
  steps('rain', 'desert, steppe and savanna, share of the land', 0, (r) => share(r.sim, [T.DESERT, T.STEPPE, T.SAVANNA]), {}, { fewer: true }),
  steps('peoples', 'peoples at the start', 0, (r) => { const c = countPeoples(r.sim.w); return c.nations + c.tribes; }, { era: 4 }),
  steps('conflict', 'wars begun in 100 years', 100, (r) => count(r, 'war_declared'), { era: 4 }),
  steps('disasters', 'natural disasters in 100 years', 100, (r) => count(r, ...NATURAL), { era: 4 }, { off: true }),
  steps('progress', 'inventions known to the leading nation after 100 years', 100, (r) => leaderTechs(r.sim), { era: 4 }),

  law('disasters', 'natural disasters in 100 years', 100, (r) => count(r, ...NATURAL), { era: 4 }),
  law('warfare', 'wars begun in 100 years', 100, (r) => count(r, 'war_declared'), { era: 4 }),
  law('rebellions', 'coups, revolutions, secessions and collapses in 100 years', 100, (r) => count(r, 'coup', 'revolution', 'secession', 'collapse'), { era: 7 }),
  law('migration', 'people who moved to another town in 50 years', 50, (r) => r.moved, { era: 7 }, false),
  law('religiousChange', 'faiths founded, split, or adopted or dropped by a state in 100 years', 100, (r) => count(r, 'religion_founded', 'schism', 'state_religion', 'secularization'), { era: 4 }),
  law('pollution', 'mean pollution of owned land after 50 years', 50, (r) => { const m = r.sim.w.map; let s = 0, n = 0; for (let i = 0; i < m.n; i++) if (m.owner[i]) { s += m.pollution[i]; n++; } return n ? s / n : 0; }, { era: 8 }, false),
  law('climateChange', 'warming in °C after 100 years', 100, (r) => r.sim.w.climate.anomaly, { era: 8 }, false),
  law('advancedWeapons', 'new nuclear-armed nations in 100 years', 100, (r) => count(r, 'nuclear_state'), { era: 10 }),
  law('speculativeTech', 'speculative inventions known after 300 years at 5× research', 300, (r) => { const s = new Set<string>(); for (const c of alive(r.sim)) for (const id in c.techs) if (c.techs[id]?.known && TECH_BY_ID.get(id)?.realism === 'speculative') s.add(id); return s.size; }, { era: 10 }),
  law('fantasyCreatures', 'monster attacks and monsters slain in 100 years', 100, (r) => count(r, 'monster_attack', 'monster_slain'), { era: 4, fantasy: true }),
  law('evolution', 'new kinds of animals in 300 years', 300, (r) => count(r, 'subspecies'), { start: 'realistic' }),
  law('resourceDepletion', 'mines run dry in 200 years', 200, (r) => count(r, 'deposit_exhausted'), { era: 4 }),
  law('diseases', 'epidemics and pandemics in 50 years', 50, (r) => count(r, 'epidemic', 'pandemic'), { era: 4 }),
  law('horrors', 'horrors that broke out in 100 years', 100, (r) => count(r, 'horror_zombie', 'horror_ghoul', 'horror_blight'), { era: 4 }),
  slider('populationCap', 'people in the world after 50 years', 50, (r) => boundaryPopulation(r.sim), { era: 7 }, ['1 million', 1e6], ['no limit', 0]),
  slider('researchSpeed', 'inventions known to the leading nation after 50 years', 50, (r) => leaderTechs(r.sim), { era: 4 }, ['0.1×', 0.1], ['5×', 5]),
];
// 5× research is the same for both ends of the speculative law: the last era is centuries away otherwise
for (const e of CONTRASTS.find((c) => c.key === 'law:speculativeTech')!.ends) e.law!.researchSpeed = 5;

/** Promises made by a switch or a slider stop itself: [key, options, promise, check at the start]. */
const buildings = (sim: Simulation, b: number) => sim.w.map.bld.reduce((a, x) => a + (x === b ? 1 : 0), 0);
const peopleKinds = (sim: Simulation) => new Set([...sim.w.civs.values(), ...sim.w.bands.values()].map((x) => x.species));
export const PROMISES: { key: string; options: Partial<Options>; text: string; check: (sim: Simulation) => boolean }[] = [
  { key: 'era:1', options: {}, text: 'Prehistoric: tribes only, no towns', check: (s) => { const c = countPeoples(s.w); return c.tribes > 0 && c.nations === 0; } },
  ...Array.from({ length: MAX_START_ERA - 1 }, (_, k) => k + 2).map((era) => ({ key: 'era:' + era, options: { era }, text: `every nation starts in era ${era}`, check: (s: Simulation) => alive(s).length > 0 && alive(s).every((c) => c.era === era) })),
  { key: 'collapse', options: { collapse: true }, text: 'After a collapse: ruins stand and knowledge was lost', check: (s) => buildings(s, B.RUINS) > 0 && s.w.events.some((e) => e.type === 'tech_lost') },
  { key: 'fantasy', options: { fantasy: true }, text: 'Fantasy peoples: peoples who are not human, and monsters', check: (s) => [...peopleKinds(s)].some((x) => x !== 'human') && s.w.monsters.size > 0 },
  { key: 'alien', options: { alien: true }, text: 'Alien planet: alien ground, alien animals and several peoples', check: (s) => share(s, [T.ALIEN_GRASS, T.CRYSTAL, T.ALIEN]) > 0.02 && [...s.w.herds.values()].some((h) => /alien/.test(h.species)) && peopleKinds(s).size > 1 },
];

/** The starts and scenarios on screen, with their own promises (scripts/mode-audit.ts) and the scenario goals. */
const MODE_KEYS = ['realistic', 'primitive', 'observer', 'cradles', 'islands', 'standoff', 'space_race', 'fantasy'];
const GOAL_YEARS: Record<string, number> = { space_race: 450 }; // the colony is a long-term goal
const FUTURE_YEARS = 600;

const world = (options: Partial<Options>, seed: string) => createSimulation(toConfig({ ...DEFAULT_OPTIONS, start: 'god', size: 'small', ...options, seed }));

function runContrast(c: Contrast, end: Contrast['ends'][number], seed: string): number {
  const sim = world(end.options, seed);
  Object.assign(sim.w.laws, end.law);
  const r: Run = { sim, ev: {}, moved: 0 };
  let last = Math.max(0, ...sim.w.events.map((e) => e.id));
  for (let y = 0; y < c.years; y++) {
    sim.runTicks(TICKS_PER_YEAR - 1);
    for (const s of sim.w.settlements.values()) r.moved += s.flows.emigration; // read on the last day: a new year starts the count again
    sim.runTicks(1);
    for (const e of sim.w.events) if (e.id > last) r.ev[e.type] = (r.ev[e.type] ?? 0) + 1;
    last = Math.max(last, ...sim.w.events.slice(-1).map((e) => e.id));
  }
  return c.value(r);
}

function runFuture(start: Options['start'], seed: string): (number | null)[] {
  const sim = world({ start, era: MAX_START_ERA }, seed);
  const first: (number | null)[] = [null, null, null, null, null]; // eras 11 to 15
  for (let y = 1; y <= FUTURE_YEARS && first[4] === null; y++) {
    sim.runYears(1);
    const top = Math.max(0, ...alive(sim).map((c) => c.era));
    for (let e = 11; e <= Math.min(15, top); e++) first[e - 11] ??= y;
  }
  return first;
}

interface Job { id: string; seed: string; run: () => unknown }
function jobs(seeds: number, prefix: string): Job[] {
  const out: Job[] = [];
  for (let k = 0; k < seeds; k++) {
    const seed = `${prefix}-${k}`;
    for (const c of CONTRASTS) for (const e of c.ends) out.push({ id: `${c.key}|${e.name}`, seed, run: () => runContrast(c, e, seed) });
    for (const p of PROMISES) out.push({ id: `promise|${p.key}`, seed, run: () => p.check(world(p.options, seed)) });
    for (const key of MODE_KEYS) out.push({ id: `mode|${key}`, seed, run: () => auditMode(MODES.find((m) => m.key === key)!, seed, GOAL_YEARS[key]).when });
    for (const start of ['realistic', 'god', 'observer'] as const) out.push({ id: `future|${start}`, seed, run: () => runFuture(start, seed) });
  }
  return out;
}

type Line = { id: string; seed: string; value: unknown };
const read = (dir: string): Line[] => (existsSync(dir) ? readdirSync(dir).filter((f) => /^part-\d+\.jsonl$/.test(f)).flatMap((f) => readFileSync(`${dir}/${f}`, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Line)) : []);
const median = (v: number[]) => { const s = v.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
const need = (n: number, of12: number) => Math.ceil((n * of12) / 12);

function report(dir: string): void {
  const lines = read(dir);
  const of = (id: string) => new Map(lines.filter((l) => l.id === id).map((l) => [l.seed, l.value]));
  const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : String(Math.round(v * 1000) / 1000));
  let bad = 0;
  const verdict = (ok: boolean) => { if (!ok) bad++; return ok ? 'pass' : 'FAIL'; };
  console.log('| Choice or law | Measure | Medians, end by end | Worlds in the named direction | Result |\n|---|---|---|---|---|');
  for (const c of CONTRASTS) {
    const ends = c.ends.map((e) => of(`${c.key}|${e.name}`) as Map<string, number>);
    const seeds = [...ends[0].keys()].filter((s) => ends.every((e) => e.has(s)));
    if (!seeds.length) continue;
    const meds = ends.map((e) => median(seeds.map((s) => e.get(s)!)));
    const won = seeds.filter((s) => ends[ends.length - 1].get(s)! > ends[0].get(s)!).length;
    const rising = meds.every((m, k) => k === 0 || m > meds[k - 1]);
    const zero = c.ends.every((e, k) => !e.off || seeds.every((s) => ends[k].get(s) === 0));
    console.log(`| ${c.key} | ${c.measure} | ${c.ends.map((e, k) => `${e.name} ${fmt(meds[k])}`).join(' → ')} | ${won}/${seeds.length}${rising ? '' : ', steps out of order'}${zero ? '' : ', off is not 0'} | ${verdict(won >= need(seeds.length, 10) && rising && zero)} |`);
  }
  console.log('\n| Promise or goal | Worlds | Median year | Result |\n|---|---|---|---|');
  for (const p of PROMISES) {
    const v = [...of(`promise|${p.key}`).values()] as boolean[];
    if (v.length) console.log(`| ${p.text} | ${v.filter(Boolean).length}/${v.length} | start | ${verdict(v.filter(Boolean).length >= need(v.length, 10))} |`);
  }
  for (const key of MODE_KEYS) {
    const v = [...of(`mode|${key}`).values()] as Record<string, number | null>[];
    if (!v.length) continue;
    const spec = MODES.find((m) => m.key === key)!;
    const goals = SCENARIOS.find((x) => x.key === key)?.objectives ?? [];
    const rows = [
      ...spec.promises.filter((p) => !p.text.startsWith('objective:')).map((p) => ({ id: p.id, text: p.text, min: 10 })),
      ...goals.map((g) => ({ id: 'goal:' + g.id, text: 'Goal: ' + g.label, min: /^Long-term/.test(g.label) ? 1 : 6 })),
    ];
    for (const r of rows) {
      const met = v.map((w) => w[r.id]).filter((y): y is number => y !== null);
      console.log(`| ${key}: ${r.text} | ${met.length}/${v.length} | ${met.length ? median(met) : '–'} | ${verdict(met.length >= need(v.length, r.min))} |`);
    }
  }
  console.log(`\n${bad ? `${bad} failed` : 'All passed'}.\n\n| Start at Atomic & Space, ${FUTURE_YEARS} years | Era 11 | Era 12 | Era 13 | Era 14 | Era 15 |\n|---|---|---|---|---|---|`);
  for (const start of ['realistic', 'god', 'observer']) {
    const v = [...of(`future|${start}`).values()] as (number | null)[][];
    if (v.length) console.log(`| ${start} | ${[0, 1, 2, 3, 4].map((k) => { const y = v.map((w) => w[k]).filter((x): x is number => x !== null); return `${y.length}/${v.length}${y.length ? `, median year ${median(y)}` : ''}`; }).join(' | ')} |`);
  }
}

if (process.argv[1]?.endsWith('preset-audit.ts')) {
  if (process.argv[2] === 'report') report(process.argv[3]);
  else {
    const [dir, seeds = '12', prefix = 'audit', only] = process.argv.slice(2);
    const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
    mkdirSync(dir, { recursive: true });
    const done = new Set(read(dir).map((l) => l.id + '|' + l.seed));
    const want = only?.split(',');
    const all = jobs(Number(seeds), prefix).filter((j) => !want || want.some((w) => j.id.startsWith(w)));
    all.forEach((j, n) => {
      if (n % of !== part - 1 || done.has(j.id + '|' + j.seed)) return;
      appendFileSync(`${dir}/part-${part}.jsonl`, JSON.stringify({ id: j.id, seed: j.seed, value: j.run() } satisfies Line) + '\n');
    });
  }
}
