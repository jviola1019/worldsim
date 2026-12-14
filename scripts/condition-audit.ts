/**
 * Round 11 building-condition audit (spec section 6.3). Observer worlds, 6 per set: era 1 x 300 years (default),
 * or a developed start (era 7, 150 years) for the government mix and wars that B2 and transfers need.
 * Reports rushed share by government form, mean condition over time, collapses per century (rushed against not),
 * city failures and transfers with the rush propensity before and after, and the housing lost to condition.
 *
 * Acceptance bands are fixed here before any run (spec 6.3, the task brief). A FAIL is investigated, never
 * fixed by editing a band.
 * Counting notes (fix round 4): B1's numerator is the collapse events over the whole run, while its denominator is the
 * year-end standing building-year samples, so the ratio mixes an event count with a sample count. The counts behind it
 * are printed in the band line (era 1 rests on 11 rushed collapses). B5 selects "funded" by the infrastructure share at
 * the horizon (endpoint selection), not by the share over the run.
 *   npx tsx scripts/condition-audit.ts [worlds=6] [years=300] [size=128] [startEra=1]
 *   era-7 set: npx tsx scripts/condition-audit.ts 6 150 128 7   (writes audit-era7.{md,json})
 * CHECKPOINT=<dir> saves every 50 years and resumes after a restart. Writes docs/data/round11/condition/audit{tag}.{md,json}.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import type { Simulation } from '../src/sim/simulation';
import { rushPropensity, rushPressure, condFactor, rushedShare, collapseHook, hasCondition } from '../src/civilizations/condition';
import { transferHook } from '../src/civilizations/settlement';
import { BLDF } from '../src/world/tilemap';
import { bldTiles } from '../src/civilizations/territory';
import { BALANCE } from '../src/config/balance';
import { saveCheckpoint, loadCheckpoint, checkpointPath } from './lib/checkpoint';

const WORLDS = Number(process.argv[2] ?? 6);
const YEARS = Number(process.argv[3] ?? 300);
const SIZE = Number(process.argv[4] ?? 128);
const START_ERA = Number(process.argv[5] ?? 1);
const OUT = 'docs/data/round11/condition';
const TAG = START_ERA === 1 ? '' : `-era${START_ERA}`;

/** Government forms grouped as the brief names them: the four authoritarian forms, and the democracies. */
const AUTHORITARIAN = new Set(['dictatorship', 'junta', 'one_party']);
const DEMOCRATIC = new Set(['democracy', 'federation', 'republic', 'constitutional_monarchy']);

/** Acceptance bands, fixed before the run (spec 6.3). Do not edit to pass. */
const BANDS = {
  // owner decision 2026-12-03 (replaces "rushed buildings make up more than half of collapses": rushed buildings are
  // 0.6-1.3 % of building-years, so a majority share would need 14-28 % rushed). Hazard per standing building-year.
  rushedHazardRatio: 2,
  housingLossShare: 0.1, // no world loses more than 10 % of housing to condFactor alone
  // owner decision 2026-12-03: funded cities (nation infra share at or above defaultInfraShare) hold Fair at the horizon
  fundedCondition: 0.5,
};

interface Transfer { world: number; year: number; settlement: number; from: number; to: number; cause: string; propBefore: number; propAfter: number; crossesOne: boolean }
interface Failure { world: number; year: number; settlement: number; civ: number; cause: string }
interface Acc {
  y: number;
  collapse: { total: number; rushed: number };
  condSum: { y: number; mean: number }[];
  propAuth: { sum: number; n: number };
  propDem: { sum: number; n: number };
  form: Record<string, { rushed: number; total: number }>;
  housingLossMax: number;
  /** B5: condition of settlements in nations at or above defaultInfraShare, at the horizon (sum over settlements, count). */
  funded: { sum: number; n: number };
  /** B5 diagnostic (2026-12-14): each funded settlement at the horizon: standing buildings, share below condRepair, the build slot, repairs over the run. */
  fundedCities: { bld: number; below: number; cond: number; slot: 'repair' | 'build' | 'idle'; repaired: number; pop: number }[];
  transfers: Transfer[];
  failures: Failure[];
  /** B1 diagnostics: rush starts, planning checks at propensity × pressure ≥ 1, building-years by RUSHED flag, repairs, rushed share over time. */
  diag: { rushStarts: number; planChecks: number; planRush: number; rushedBldYears: number; unrushedBldYears: number; repairs: number; rushedShare: { y: number; share: number }[] };
}

const fresh = (): Acc => ({ y: 0, collapse: { total: 0, rushed: 0 }, condSum: [], propAuth: { sum: 0, n: 0 }, propDem: { sum: 0, n: 0 }, form: {}, housingLossMax: 0, funded: { sum: 0, n: 0 }, fundedCities: [], transfers: [], failures: [], diag: { rushStarts: 0, planChecks: 0, planRush: 0, rushedBldYears: 0, unrushedBldYears: 0, repairs: 0, rushedShare: [] } });

function config(k: number) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = START_ERA;
  c.settings.startCivs = eraPeopleDefault('observer', START_ERA);
  c.name = 'Condition';
  c.gen.seed = `cond${TAG}-${'abcdef'[k % 6]}${k >= 6 ? k : ''}`;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return c;
}

/** Rush starts logged this year (rush_start events are appended in the year they fire). */
function rushStartsThisYear(sim: Simulation): number {
  let n = 0;
  for (let k = sim.w.events.length - 1; k >= 0 && sim.w.events[k].year === sim.year; k--) if (sim.w.events[k].type === 'rush_start') n++;
  return n;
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
  // causes of this year's transfers, read through the hook (quiet transfers log no event)
  let yearCauses = new Map<number, string>();
  transferHook.onTransfer = (sid, cause) => yearCauses.set(sid, cause);
  try {
    for (let y = acc.y + 1; y <= YEARS; y++) {
      // before the year: each settlement's owner and that owner's propensity (the "before" of a transfer)
      const before = new Map<number, { civ: number; prop: number }>();
      let repairsBefore = 0;
      for (const s of sim.w.settlements.values()) {
        const civ = sim.w.civs.get(s.civId);
        before.set(s.id, { civ: s.civId, prop: civ ? rushPropensity(civ) : 0 });
        repairsBefore += s.works?.repaired ?? 0;
      }
      yearCauses = new Map();
      sim.runYears(1);
      acc.diag.rushStarts += rushStartsThisYear(sim);
      let repairsAfter = 0;
      for (const s of sim.w.settlements.values()) repairsAfter += s.works?.repaired ?? 0;
      acc.diag.repairs += Math.max(0, repairsAfter - repairsBefore);
      // building-years by RUSHED flag (standing buildings at year end) and planning checks at the rush threshold
      let rushedNow = 0, standingNow = 0;
      for (const i of [...Array(sim.w.map.n).keys()]) {
        if (!hasCondition(sim.w.map, i)) continue;
        standingNow++;
        if (sim.w.map.bldFlags[i] & BLDF.RUSHED) rushedNow++;
      }
      acc.diag.rushedBldYears += rushedNow;
      acc.diag.unrushedBldYears += standingNow - rushedNow;
      if (y % 50 === 0) acc.diag.rushedShare.push({ y, share: standingNow ? rushedNow / standingNow : 0 });
      for (const s of sim.w.settlements.values()) {
        const civ = sim.w.civs.get(s.civId);
        if (!civ) continue;
        acc.diag.planChecks++;
        if (rushPropensity(civ) * rushPressure(sim, s) >= 1) acc.diag.planRush++;
      }
      // transfers and failures
      for (const [sid, b] of before) {
        const s = sim.w.settlements.get(sid);
        if (!s) {
          acc.failures.push({ world: k, year: sim.year, settlement: sid, civ: b.civ, cause: yearCauses.get(sid) ?? causeOf(sim, sid) });
        } else if (s.civId !== b.civ) {
          const to = sim.w.civs.get(s.civId);
          const propAfter = to ? rushPropensity(to) : 0;
          acc.transfers.push({ world: k, year: sim.year, settlement: sid, from: b.civ, to: s.civId, propBefore: b.prop, propAfter, crossesOne: (b.prop < 1) !== (propAfter < 1), cause: yearCauses.get(sid) ?? causeOf(sim, sid) });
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
    transferHook.onTransfer = null;
  }
  // B5 at the horizon: settlements of nations whose budget funds infrastructure at or above the default share
  for (const s of sim.w.settlements.values()) {
    const civ = sim.w.civs.get(s.civId);
    if (civ && civ.budget.infrastructure >= BALANCE.defaultInfraShare) {
      acc.funded.sum += s.cond ?? 1;
      acc.funded.n++;
      let bld = 0, below = 0;
      for (const i of bldTiles(sim, s.id)) {
        if (!hasCondition(sim.w.map, i)) continue;
        bld++;
        if (sim.w.map.cond[i] < BALANCE.condRepair * 255) below++;
      }
      acc.fundedCities.push({ bld, below, cond: s.cond ?? 1, slot: s.construction ? (s.construction.repair ? 'repair' : 'build') : 'idle', repaired: s.works?.repaired ?? 0, pop: Math.round(s.pop) });
    }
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
const meanAuth = mean(propAuth.sum, propAuth.n);
const meanDem = mean(propDem.sum, propDem.n);
const housingWorst = Math.max(0, ...worlds.map((w) => w.housingLossMax));

// B1 (owner 2026-12-03): collapse hazard per standing building-year (year-end sample), rushed against not rushed
const yearsPooled = worlds.reduce((a, w) => ({ r: a.r + w.diag.rushedBldYears, u: a.u + w.diag.unrushedBldYears }), { r: 0, u: 0 });
const hazardRushed = yearsPooled.r ? collapse.rushed / yearsPooled.r : null;
const hazardUnrushed = yearsPooled.u ? (collapse.total - collapse.rushed) / yearsPooled.u : null;
const hazardRatio = hazardRushed === null || hazardUnrushed === null ? null : hazardUnrushed > 0 ? hazardRushed / hazardUnrushed : hazardRushed > 0 ? Infinity : null;
// B5 (owner 2026-12-03): per world, mean condition of funded settlements at the horizon
const fundedWorlds = worlds.map((w) => w.funded.n ? w.funded.sum / w.funded.n : null);
const fundedWithCities = fundedWorlds.filter((v): v is number => v !== null);

// not evaluable (n = 0) is reported as such, never as FAIL (owner ruling 2026-12-04)
const verdict = (b: { na?: boolean; pass: boolean }) => (b.na ? 'not evaluable' : b.pass ? 'PASS' : 'FAIL');

const bands = [
  {
    id: 'B1',
    text: 'rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03)',
    value: hazardRatio === null || collapse.rushed === 0 ? `not evaluable (n = ${collapse.rushed} rushed collapses of ${collapse.total}; rushed building-years ${yearsPooled.r}, unrushed ${yearsPooled.u})` : `ratio ${hazardRatio.toFixed(2)} (rushed ${(hazardRushed! * 1000).toFixed(3)} vs unrushed ${(hazardUnrushed! * 1000).toFixed(3)} per 1,000 building-years; collapses ${collapse.rushed} rushed of ${collapse.total}; rushed building-years ${yearsPooled.r}, unrushed ${yearsPooled.u})`,
    pass: hazardRatio !== null && hazardRatio >= BANDS.rushedHazardRatio,
    na: hazardRatio === null || collapse.rushed === 0, // n = 0 rushed collapses (owner ruling 2026-12-04): not evaluable, never FAIL
  },
  {
    id: 'B2',
    text: 'mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged)',
    value: meanAuth === null || meanDem === null ? `not evaluable (n = ${propAuth.n} authoritarian, n = ${propDem.n} democratic)` : `authoritarian ${meanAuth.toFixed(3)} (n=${propAuth.n}) vs democratic ${meanDem.toFixed(3)} (n=${propDem.n})`,
    pass: meanAuth !== null && meanDem !== null && meanAuth > meanDem,
    na: true, // superseded by the owner's ethos-only decision (2026-12-14): not a pass/fail band any more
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
  {
    id: 'B5',
    text: 'funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03)',
    value: fundedWithCities.length === 0 ? 'n/a (no funded settlements)' : `per world: ${fundedWorlds.map((v) => (v === null ? 'none' : v.toFixed(3))).join(', ')} (settlements ${worlds.map((w) => w.funded.n).join(', ')})`,
    pass: fundedWithCities.length > 0 && fundedWithCities.every((v) => v >= BANDS.fundedCondition),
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
for (const b of bands) lines.push(`| ${b.id} | ${b.text} | ${b.value} | ${verdict(b)} |`);
lines.push('', '## Collapses per century', '', `- all: ${per100(collapse.total).toFixed(2)} (${collapse.total} in ${WORLDS * YEARS} world-years)`, `- rushed: ${per100(collapse.rushed).toFixed(2)}`, `- not rushed: ${per100(collapse.total - collapse.rushed).toFixed(2)}`, '');
lines.push('## Rushed share by government form (mean over city-years)', '', '| Form | City-years | Mean rushed share |', '|---|---|---|');
for (const [f, v] of formRows) lines.push(`| ${f} | ${v.total} | ${(v.total ? (v.rushed / v.total) * 100 : 0).toFixed(2)} % |`);
const d = worlds.reduce((a, w) => ({ rushStarts: a.rushStarts + w.diag.rushStarts, planChecks: a.planChecks + w.diag.planChecks, planRush: a.planRush + w.diag.planRush, rushedBldYears: a.rushedBldYears + w.diag.rushedBldYears, unrushedBldYears: a.unrushedBldYears + w.diag.unrushedBldYears, repairs: a.repairs + w.diag.repairs }), { rushStarts: 0, planChecks: 0, planRush: 0, rushedBldYears: 0, unrushedBldYears: 0, repairs: 0 });
const hazRushed = d.rushedBldYears ? collapse.rushed / d.rushedBldYears : null;
const hazUnrushed = d.unrushedBldYears ? (collapse.total - collapse.rushed) / d.unrushedBldYears : null;
const pct = (x: number, y: number) => (y ? ((x / y) * 100).toFixed(2) : 'n/a');
const shareYears = [...new Set(worlds.flatMap((w) => w.diag.rushedShare.map((r) => r.y)))].sort((a, b) => a - b);
lines.push('', '## B1 diagnostics (all worlds)', '', `- rush_start events: ${d.rushStarts}`, `- planning checks (settlement-years, sampled at year end): ${d.planChecks}; at propensity x pressure >= 1: ${d.planRush} (${pct(d.planRush, d.planChecks)} %)`, `- standing building-years: rushed ${d.rushedBldYears}, unrushed ${d.unrushedBldYears}; rushed share ${pct(d.rushedBldYears, d.rushedBldYears + d.unrushedBldYears)} %`, `- collapses per 1,000 building-years: rushed ${hazRushed === null ? 'n/a' : (hazRushed * 1000).toFixed(3)}, unrushed ${hazUnrushed === null ? 'n/a' : (hazUnrushed * 1000).toFixed(3)}, ratio ${hazRushed !== null && hazUnrushed ? (hazRushed / hazUnrushed).toFixed(2) : 'n/a'}`, `- repairs completed: ${d.repairs}`, '- rushed share of standing buildings by year (worlds pooled, every 50 years):', ...shareYears.map((y) => `  - y${y}: ${((worlds.reduce((acc2, w) => acc2 + (w.diag.rushedShare.find((r) => r.y === y)?.share ?? 0), 0) / worlds.length) * 100).toFixed(2)} %`));
lines.push('', '## B5 diagnostic: funded settlements at the horizon', '', `A building needs a repair about every ${((BALANCE.repairRestore - BALANCE.condRepair) * 255 / BALANCE.condWearYear).toFixed(0)} years at the default wear; a city repairs one building at a time.`, '', '| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |', '|---|---|---|---|---|---|---|');
worlds.forEach((w, k) => {
  const c = w.fundedCities;
  if (!c.length) { lines.push(`| ${k} | none | 0 | | | | |`); return; }
  const med = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a[a.length >> 1]; };
  const bTot = c.reduce((a, x) => a + x.bld, 0), below = c.reduce((a, x) => a + x.below, 0);
  lines.push(`| ${k} | ${(w.funded.sum / w.funded.n).toFixed(3)} | ${c.length} | ${med(c.map((x) => x.bld))}, ${Math.max(...c.map((x) => x.bld))} | ${below} of ${bTot} (${pct(below, bTot)} %) | ${c.filter((x) => x.slot === 'repair').length} / ${c.filter((x) => x.slot === 'build').length} / ${c.filter((x) => x.slot === 'idle').length} | ${med(c.map((x) => x.repaired))} |`);
});
lines.push('', '## Mean city condition over time (mean over worlds)', '', '| Year | Mean cond |', '|---|---|');
for (const r of condByYear ?? []) lines.push(`| ${r.y} | ${r.mean.toFixed(3)} |`); // settlement cond is 0..1
lines.push('', '## Transfers and city failures (propensity before and after)', '', `Transfers ${transfers.length}; propensity crosses 1 in ${transfers.filter((t) => t.crossesOne).length}.`, '', '| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |', '|---|---|---|---|---|---|---|---|---|');
for (const t of transfers) lines.push(`| ${t.world} | ${t.year} | ${t.settlement} | ${t.from} | ${t.to} | ${t.cause} | ${t.propBefore.toFixed(3)} | ${t.propAfter.toFixed(3)} | ${t.crossesOne ? 'yes' : 'no'} |`);
lines.push('', '| World | Year | Settlement | Civ | Cause |', '|---|---|---|---|---|');
for (const f of failures) lines.push(`| ${f.world} | ${f.year} | ${f.settlement} | ${f.civ} | ${f.cause} |`);
lines.push('');

mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/audit${TAG}.md`, lines.join('\n'));
writeFileSync(`${OUT}/audit${TAG}.json`, JSON.stringify({ worlds: WORLDS, years: YEARS, size: SIZE, startEra: START_ERA, bands, diag: d, collapse, propAuth: { ...propAuth, mean: meanAuth }, propDem: { ...propDem, mean: meanDem }, housingLossWorst: housingWorst, transfers, failures, byWorld: worlds.map((w) => ({ collapse: w.collapse, housingLossMax: w.housingLossMax, fundedCities: w.fundedCities })) }, null, 2));
for (const b of bands) console.log(`${b.id} ${verdict(b)} ${b.text}: ${b.value}`);
