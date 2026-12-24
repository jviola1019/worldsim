/**
 * Balance audit of ENGINE_VERSION 0.5.0 (owner, 2026-12-23: factories "Yes, at the edge"; "balance checks first"). Runs the same
 * observer worlds on two source trees and compares them seed by seed.
 *   ROOT=<tree> npx tsx scripts/works-audit.ts run <out.jsonl> <startEra> <years> <firstSeed> <lastSeed> [size=128]
 *   npx tsx scripts/works-audit.ts compare <before.jsonl[,more]> <after.jsonl[,more]>
 * One line per world is appended to <out.jsonl>; worlds already in it are skipped, so a run resumes. One process per part.
 *
 * Rules, written 2026-12-24 before any run and not to be edited to pass:
 *  1. The move works: at era 10 the median share of industry in the inner third of the larger towns (radius 5 or more) is
 *     below 10 % (the spike: 26 to 33 % before, 2 to 3 % after).
 *  2. For population, output, food deaths and living standard, at each start era: "worse" when the 95 % interval of the paired mean
 *     change lies wholly on the bad side of zero; "no change shown" when it holds zero. Every "worse" goes to the owner with its size.
 *  3. A demonstrated population loss of more than 5 % at any start era stops the change until the owner has decided.
 *  4. No nation falls below half of its start population by year 20 more often than before (owner line, 2026-12-06).
 * Audit worlds are seeds 101 to 124 at each era (1: 300 years, 3: 150, 6: 100, 10: 50); worlds 1 to 4 were used to choose worksSoilCost.
 * Worlds diverge after the first moved factory, so a pair shares its land and start, not its history. 4 eras x 4 measures are 16
 * intervals: about one in twenty misses by chance.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

type Row = Record<string, number>;
const read = (files: string): Row[] => files.split(',').flatMap((f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []));

/** Two-sided 95 % point of Student's t (Cornish-Fisher expansion; within 0.2 % from 8 degrees of freedom on). */
function t95(df: number): number {
  const z = 1.959964;
  return z + (z ** 3 + z) / (4 * df) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df * df);
}
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };

/** [key, label, true = compare as a ratio, +1 when more is better] */
const MEASURES: [string, string, boolean, 1 | -1][] = [
  ['pop', 'population', true, 1], ['gdp', 'output (GDP)', true, 1], ['famine', 'food deaths per 1,000 person-years', false, -1], ['living', 'living standard', true, 1],
];
const SHOWN: [string, string][] = [
  ['worksInner', 'industry in the inner third, %'], ['worksOuter', 'works in the outer half, %'], ['fieldsInner', 'fields in the inner third, %'], ['industryOut', 'industry output'],
  ['unemployment', 'unemployment, %'], ['homePollution', 'pollution at homes'], ['farmPollution', 'pollution at farms'], ['techs', 'technologies known (mean)'], ['works', 'industry buildings'], ['nations', 'nations'],
];

function compare(before: Row[], after: Row[]): void {
  for (const era of [...new Set(before.map((r) => r.era))].sort((a, b) => a - b)) {
    const pairs = before.filter((r) => r.era === era).flatMap((b) => { const a = after.find((r) => r.era === era && r.seed === b.seed && r.years === b.years); return a ? [[b, a]] : []; });
    const n = pairs.length;
    if (n < 2) continue;
    console.log(`\nStart era ${era}, ${pairs[0][0].years} years, ${n} worlds`);
    for (const [k, label, ratio, good] of MEASURES) {
      const d = pairs.map(([b, a]) => (ratio ? Math.log(Math.max(1e-9, a[k]) / Math.max(1e-9, b[k])) : a[k] - b[k]));
      const mean = d.reduce((x, y) => x + y, 0) / n, sd = Math.sqrt(d.reduce((x, y) => x + (y - mean) ** 2, 0) / (n - 1)), h = (t95(n - 1) * sd) / Math.sqrt(n);
      const f = (v: number) => (ratio ? `${v < 0 ? '-' : '+'}${Math.abs((Math.exp(v) - 1) * 100).toFixed(1)} %` : `${v < 0 ? '-' : '+'}${Math.abs(v).toFixed(2)}`);
      const verdict = mean - h > 0 ? (good > 0 ? 'better' : 'WORSE') : mean + h < 0 ? (good > 0 ? 'WORSE' : 'better') : 'no change shown';
      console.log(`  ${label.padEnd(36)} ${f(mean).padStart(8)}  [${f(mean - h)}, ${f(mean + h)}]  medians ${median(pairs.map((p) => p[0][k])).toPrecision(4)} -> ${median(pairs.map((p) => p[1][k])).toPrecision(4)}  ${verdict}`);
    }
    const low = (i: 0 | 1) => pairs.filter((p) => p[i].worst20 < 0.5).length;
    if (pairs.every((p) => p[0].worst20 === null && p[1].worst20 === null)) console.log('  nation below half at year 20          not measured: no nation exists at the start');
    else console.log(`  nation below half at year 20          ${low(0)} -> ${low(1)} worlds; lowest ${Math.min(...pairs.map((p) => p[0].worst20)).toFixed(3)} -> ${Math.min(...pairs.map((p) => p[1].worst20)).toFixed(3)}`);
    for (const [k, label] of SHOWN) console.log(`  ${label.padEnd(36)} median ${median(pairs.map((p) => p[0][k])).toPrecision(3)} -> ${median(pairs.map((p) => p[1][k])).toPrecision(3)}`);
  }
}

async function run(out: string, era: number, years: number, from: number, to: number, size: number): Promise<void> {
  const root = process.env.ROOT;
  if (!root) throw new Error('set ROOT to the tree under test');
  const imp = (p: string) => import(pathToFileURL(`${root}/src/${p}`).href);
  const { defaultConfig, presetByKey, eraPeopleDefault, ENGINE_VERSION } = await imp('config/laws.ts');
  const { createSimulation } = await imp('sim/bootstrap.ts');
  const { BUILDINGS } = await imp('civilizations/buildings.ts');
  const done = new Set(read(out).filter((r) => r.era === era && r.years === years).map((r) => r.seed));
  for (let seed = from; seed <= to; seed++) {
    if (done.has(seed)) continue;
    const t0 = performance.now(), c = defaultConfig();
    presetByKey('observer')!.apply(c);
    c.gen.seed = `works-${seed}`; c.gen.width = c.gen.height = size; c.settings.startEra = era; c.settings.startCivs = eraPeopleDefault('observer', era);
    const sim = createSimulation(c), w = sim.w, m = w.map;
    const home = (civ: any) => civ.settlements.reduce((a: number, id: number) => a + (w.settlements.get(id)?.pop ?? 0), 0);
    const alive = () => [...w.civs.values()].filter((v: any) => v.alive && v.settlements.length) as any[];
    const start = new Map(alive().map((v) => [v.id, home(v)]));
    let worst20 = Infinity, personYears = 0;
    for (let y = 1; y <= years; y++) {
      sim.runYears(1);
      for (const s of w.settlements.values()) personYears += (s as any).pop;
      if (y === 20) for (const [id, p0] of start) { // people who changed nation are not lost (as in t8d-famine/v5/measure.mts)
        const v = w.civs.get(id) as any, l = v?.ledger ?? {};
        if (p0 > 0) worst20 = Math.min(worst20, ((v?.alive ? home(v) : 0) - (l.transferIn ?? 0) + (l.transferOut ?? 0)) / p0);
      }
    }
    const civs = alive(), pop = civs.reduce((a, v) => a + home(v), 0);
    const byPop = (f: (v: any) => number) => civs.reduce((a, v) => a + f(v) * home(v), 0) / Math.max(1, pop);
    let works = 0, big = 0, outer = 0, near = 0, nearWorks = 0, nearFields = 0, homes = 0, homeP = 0, farms = 0, farmP = 0;
    for (let i = 0; i < m.n; i++) {
      const s = w.settlements.get(m.settle[i]) as any;
      if (!m.bld[i] || !s) continue;
      const cat = BUILDINGS[m.bld[i]]?.category, d = Math.hypot(m.xOf(i) - s.x, m.yOf(i) - s.y) / s.radius;
      if (cat === 'residential') { homes++; homeP += m.pollution[i]; }
      if (cat === 'food') { farms++; farmP += m.pollution[i]; }
      if (cat === 'industry') works++;
      if (s.radius < 5) continue; // a small town has no inner third to speak of
      if (cat === 'industry') { big++; if (d > 0.5) outer++; }
      if (d <= 1 / 3) { near++; if (cat === 'industry') nearWorks++; if (cat === 'food') nearFields++; }
    }
    const share = (a: number, b: number) => (b ? (100 * a) / b : 0);
    const row = {
      era, years, seed, size, version: ENGINE_VERSION, pop: Math.round(pop), gdp: civs.reduce((a, v) => a + v.econ.gdp, 0), industryOut: civs.reduce((a, v) => a + v.econ.sectors[2], 0),
      famine: (1000 * (w.popLedger?.famine ?? 0)) / Math.max(1, personYears), living: byPop((v) => v.econ.livingStandard), unemployment: 100 * byPop((v) => v.econ.unemployment),
      techs: civs.reduce((a, v) => a + Object.values(v.techs).filter((t: any) => t.known).length, 0) / Math.max(1, civs.length), nations: civs.length, worst20,
      works, worksInner: share(nearWorks, near), fieldsInner: share(nearFields, near), worksOuter: share(outer, big), homePollution: homeP / Math.max(1, homes), farmPollution: farmP / Math.max(1, farms),
      seconds: +((performance.now() - t0) / 1000).toFixed(1),
    };
    appendFileSync(out, JSON.stringify(row) + '\n');
    console.log(`${ENGINE_VERSION} era ${era} seed ${seed}: pop ${row.pop}, ${row.seconds} s`);
  }
}

const [mode, a, b, ...rest] = process.argv.slice(2);
if (mode === 'compare') compare(read(a), read(b));
else if (mode === 'run' && rest.length >= 3) await run(a, Number(b), Number(rest[0]), Number(rest[1]), Number(rest[2]), Number(rest[3] ?? 128));
else throw new Error('usage: works-audit.ts run <out> <startEra> <years> <firstSeed> <lastSeed> [size] | compare <before> <after>');
