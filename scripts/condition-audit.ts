/**
 * Round 11 building-condition audit (spec section 6.3). Default Observer worlds, era 1, 6 worlds x 300 years.
 * Reports rushed share by government form, mean condition over time, collapses per century (rushed against not),
 * city failures and transfers with the rush propensity before and after, and the housing lost to condition.
 *
 * Acceptance bands are fixed here before any run (spec 6.3, the task brief). A FAIL is investigated, never
 * fixed by editing a band.
 *   npx tsx scripts/condition-audit.ts [worlds=6] [years=300] [size=128]
 * CHECKPOINT=<dir> saves every 50 years and resumes after a restart. Writes docs/data/round11/condition/audit.{md,json}.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import type { Simulation } from '../src/sim/simulation';
import { rushPropensity, condFactor, rushedShare, collapseHook } from '../src/civilizations/condition';
import { saveCheckpoint, loadCheckpoint, checkpointPath } from './lib/checkpoint';

const WORLDS = Number(process.argv[2] ?? 6);
const YEARS = Number(process.argv[3] ?? 300);
const SIZE = Number(process.argv[4] ?? 128);
const OUT = 'docs/data/round11/condition';

/** Government forms grouped as the brief names them: the four authoritarian forms, and the democracies. */
const AUTHORITARIAN = new Set(['dictatorship', 'junta', 'one_party']);
const DEMOCRATIC = new Set(['democracy', 'federation', 'republic', 'constitutional_monarchy']);

/** Acceptance bands, fixed before the run (spec 6.3). Do not edit to pass. */
const BANDS = {
  rushedCollapseShare: 0.5, // rushed buildings make up more than half of collapses
  housingLossShare: 0.1, // no world loses more than 10 % of housing to condFactor alone
};

interface Transfer { world: number; year: number; settlement: number; from: number; to: number; cause: string; propBefore: number; propAfter: number }
interface Failure { world: number; year: number; settlement: number; civ: number; cause: string }
interface Acc {
  y: number;
  collapse: { total: number; rushed: number };
  condSum: { y: number; mean: number }[];
  propAuth: { sum: number; n: number };
  propDem: { sum: number; n: number };
  form: Record<string, { rushed: number; total: number }>;
  housingLossMax: number;
  transfers: Transfer[];
  failures: Failure[];
}

const fresh = (): Acc => ({ y: 0, collapse: { total: 0, rushed: 0 }, condSum: [], propAuth: { sum: 0, n: 0 }, propDem: { sum: 0, n: 0 }, form: {}, housingLossMax: 0, transfers: [], failures: [] });

function config(k: number) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = 1;
  c.settings.startCivs = eraPeopleDefault('observer', 1);
  c.name = 'Condition';
  c.gen.seed = `cond-${'abcdef'[k % 6]}${k >= 6 ? k : ''}`;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return c;
}

/** Event cause for a settlement this year (the transfer or abandonment label), or '(none logged)'. */
function causeOf(sim: Simulation, sid: number): string {
  for (let k = sim.w.events.length - 1; k >= 0 && k >= sim.w.events.length - 400; k--) {
    const e = sim.w.events[k];
    if (e.year === sim.year && e.settlements?.includes(sid) && e.causes?.length) return e.causes[0].label;
  }
  return '(none logged)';
}

function runWorld(k: number): Acc {
  const c = config(k);
  const tag = `world ${k} (${c.gen.seed})`;
  const ckPath = process.env.CHECKPOINT ? checkpointPath(process.env.CHECKPOINT, 'cond', [c.gen.seed, SIZE, `${YEARS}y`]) : '';
  const ck = ckPath ? loadCheckpoint<Acc>(ckPath) : null;
  const sim = ck ? ck.sim : createSimulation(c);
  const acc: Acc = ck?.extra ?? fresh();
  if (ck) console.error(`resumed ${tag} at year ${acc.y}`);
  collapseHook.onCollapse = (rushed) => {
    acc.collapse.total++;
    if (rushed) acc.collapse.rushed++;
  };
  try {
    for (let y = acc.y + 1; y <= YEARS; y++) {
      // before the year: each settlement's owner and that owner's propensity (the "before" of a transfer)
      const before = new Map<number, { civ: number; prop: number }>();
      for (const s of sim.w.settlements.values()) {
        const civ = sim.w.civs.get(s.civId);
        before.set(s.id, { civ: s.civId, prop: civ ? rushPropensity(civ) : 0 });
      }
      sim.runYears(1);
      // transfers and failures
      for (const [sid, b] of before) {
        const s = sim.w.settlements.get(sid);
        if (!s) {
          acc.failures.push({ world: k, year: sim.year, settlement: sid, civ: b.civ, cause: causeOf(sim, sid) });
        } else if (s.civId !== b.civ) {
          const to = sim.w.civs.get(s.civId);
          acc.transfers.push({ world: k, year: sim.year, settlement: sid, from: b.civ, to: s.civId, cause: causeOf(sim, sid), propBefore: b.prop, propAfter: to ? rushPropensity(to) : 0 });
        }
      }
      // propensity by government form, per nation-year
      for (const civ of sim.w.civs.values()) {
        if (!civ.alive || !civ.settlements.length) continue;
        const p = rushPropensity(civ);
        if (AUTHORITARIAN.has(civ.govForm)) { acc.propAuth.sum += p; acc.propAuth.n++; }
        else if (DEMOCRATIC.has(civ.govForm)) { acc.propDem.sum += p; acc.propDem.n++; }
      }
      // rushed share by government form (per city-year) and housing lost to condition
      let hFull = 0, hNow = 0, condSum = 0, condN = 0;
      for (const s of sim.w.settlements.values()) {
        const civ = sim.w.civs.get(s.civId);
        const form = civ?.govForm ?? 'none';
        const f = (acc.form[form] ??= { rushed: 0, total: 0 });
        f.rushed += rushedShare(sim, s);
        f.total += 1;
        const cf = condFactor(s);
        hNow += s.housing;
        hFull += cf > 0 ? s.housing / cf : 0;
        condSum += s.cond ?? 1;
        condN++;
      }
      if (hFull > 0) acc.housingLossMax = Math.max(acc.housingLossMax, 1 - hNow / hFull);
      if (y % 50 === 0 && condN) acc.condSum.push({ y, mean: condSum / condN });
      acc.y = y;
      if (ckPath && y % 50 === 0) saveCheckpoint(ckPath, sim, acc);
      if (y % 100 === 0) console.error(`${tag} year ${y}`);
    }
  } finally {
    collapseHook.onCollapse = null;
  }
  return acc;
}

function mean(sum: number, n: number): number | null { return n ? sum / n : null; }

const worlds: Acc[] = [];
for (let k = 0; k < WORLDS; k++) worlds.push(runWorld(k));

// totals across worlds
const collapse = worlds.reduce((a, w) => ({ total: a.total + w.collapse.total, rushed: a.rushed + w.collapse.rushed }), { total: 0, rushed: 0 });
const propAuth = worlds.reduce((a, w) => ({ sum: a.sum + w.propAuth.sum, n: a.n + w.propAuth.n }), { sum: 0, n: 0 });
const propDem = worlds.reduce((a, w) => ({ sum: a.sum + w.propDem.sum, n: a.n + w.propDem.n }), { sum: 0, n: 0 });
const transfers = worlds.flatMap((w) => w.transfers);
const failures = worlds.flatMap((w) => w.failures);
const rushedShareOfCollapses = collapse.total ? collapse.rushed / collapse.total : null;
const meanAuth = mean(propAuth.sum, propAuth.n);
const meanDem = mean(propDem.sum, propDem.n);
const housingWorst = Math.max(0, ...worlds.map((w) => w.housingLossMax));

const bands = [
  {
    id: 'B1',
    text: 'rushed buildings make up more than half of collapses',
    value: rushedShareOfCollapses === null ? 'no collapses' : `${(rushedShareOfCollapses * 100).toFixed(1)} % (${collapse.rushed} of ${collapse.total})`,
    pass: rushedShareOfCollapses !== null && rushedShareOfCollapses > BANDS.rushedCollapseShare,
  },
  {
    id: 'B2',
    text: 'mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies',
    value: meanAuth === null || meanDem === null ? `n/a (authoritarian n=${propAuth.n}, democratic n=${propDem.n})` : `authoritarian ${meanAuth.toFixed(3)} (n=${propAuth.n}) vs democratic ${meanDem.toFixed(3)} (n=${propDem.n})`,
    pass: meanAuth !== null && meanDem !== null && meanAuth > meanDem,
  },
  {
    id: 'B3',
    text: 'at least one city failure or transfer across the worlds',
    value: `${failures.length} failures, ${transfers.length} transfers`,
    pass: failures.length + transfers.length >= 1,
  },
  {
    id: 'B4',
    text: 'no world loses more than 10 % of housing to condFactor alone',
    value: `worst world ${(housingWorst * 100).toFixed(2)} % (per world: ${worlds.map((w) => (w.housingLossMax * 100).toFixed(2)).join(', ')} %)`,
    pass: housingWorst <= BANDS.housingLossShare,
  },
];

const formRows = Object.entries(worlds.reduce<Record<string, { rushed: number; total: number }>>((a, w) => {
  for (const [f, v] of Object.entries(w.form)) {
    a[f] ??= { rushed: 0, total: 0 };
    a[f].rushed += v.rushed;
    a[f].total += v.total;
  }
  return a;
}, {})).sort((a, b) => b[1].total - a[1].total);

const condByYear = worlds[0]?.condSum.map((p, i) => ({ y: p.y, mean: worlds.map((w) => w.condSum[i]?.mean ?? NaN) }))
  .map((r) => ({ y: r.y, mean: r.mean.reduce((a, b) => a + b, 0) / r.mean.length }));

const per100 = (n: number) => (n / (WORLDS * YEARS)) * 100;
const lines: string[] = [];
lines.push('# Round 11 building-condition audit', '', `Worlds ${WORLDS} x ${YEARS} years, Observer start at era 1, ${SIZE}x${SIZE}, seeds cond-a..cond-f.`, '');
lines.push('## Acceptance bands (fixed before the run)', '', '| Band | Requirement | Measured | Result |', '|---|---|---|---|');
for (const b of bands) lines.push(`| ${b.id} | ${b.text} | ${b.value} | ${b.pass ? 'PASS' : 'FAIL'} |`);
lines.push('', '## Collapses per century', '', `- all: ${per100(collapse.total).toFixed(2)} (${collapse.total} in ${WORLDS * YEARS} world-years)`, `- rushed: ${per100(collapse.rushed).toFixed(2)}`, `- not rushed: ${per100(collapse.total - collapse.rushed).toFixed(2)}`, '');
lines.push('## Rushed share by government form (mean over city-years)', '', '| Form | City-years | Mean rushed share |', '|---|---|---|');
for (const [f, v] of formRows) lines.push(`| ${f} | ${v.total} | ${(v.total ? (v.rushed / v.total) * 100 : 0).toFixed(2)} % |`);
lines.push('', '## Mean city condition over time (mean over worlds)', '', '| Year | Mean cond |', '|---|---|');
for (const r of condByYear ?? []) lines.push(`| ${r.y} | ${(r.mean / 255).toFixed(3)} |`);
lines.push('', '## Transfers and city failures (propensity before and after)', '', '| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after |', '|---|---|---|---|---|---|---|---|');
for (const t of transfers) lines.push(`| ${t.world} | ${t.year} | ${t.settlement} | ${t.from} | ${t.to} | ${t.cause} | ${t.propBefore.toFixed(3)} | ${t.propAfter.toFixed(3)} |`);
lines.push('', '| World | Year | Settlement | Civ | Cause |', '|---|---|---|---|---|');
for (const f of failures) lines.push(`| ${f.world} | ${f.year} | ${f.settlement} | ${f.civ} | ${f.cause} |`);
lines.push('');

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/audit.md`, lines.join('\n'));
writeFileSync(`${OUT}/audit.json`, JSON.stringify({ worlds: WORLDS, years: YEARS, size: SIZE, bands, collapse, propAuth: { ...propAuth, mean: meanAuth }, propDem: { ...propDem, mean: meanDem }, housingLossWorst: housingWorst, transfers, failures, byWorld: worlds.map((w) => ({ collapse: w.collapse, housingLossMax: w.housingLossMax })) }, null, 2));
for (const b of bands) console.log(`${b.id} ${b.pass ? 'PASS' : 'FAIL'} ${b.text}: ${b.value}`);
