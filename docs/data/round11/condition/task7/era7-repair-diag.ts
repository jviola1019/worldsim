/**
 * Round 11 Task 7: era-7 funded-city condition diagnosis (read-only; changes no rule).
 * One world of the era-7 audit set (same config and seed as scripts/condition-audit.ts, start era 7, Observer).
 * Per decade and per funded settlement (nation infrastructure share at or above defaultInfraShare, read each year):
 *   - standing buildings by category: count, mean condition, share below condRepair (0.5) and below condPoor (0.35);
 *   - repair flow: repairs started, completed, cancelled; repairs started and completed per decade;
 *   - project flow: new (non-repair) projects started, and how many started while a failing building was waiting
 *     (a repair candidate that lost), with what was chosen instead;
 *   - busy share: fraction of settlement-months with a project in progress;
 *   - theoretical wear building-years (sum of wearPerYear over standing buildings) against repairs completed.
 * Usage: npx tsx docs/data/round11/condition/task7/era7-repair-diag.ts <world 0..5> [years=150] [size=128]
 */
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../../../../src/config/laws';
import { createSimulation } from '../../../../../src/sim/bootstrap';
import type { Simulation } from '../../../../../src/sim/simulation';
import { hasCondition, wearPerYear, worstBuilding } from '../../../../../src/civilizations/condition';
import { bldTiles } from '../../../../../src/civilizations/territory';
import { BUILDINGS } from '../../../../../src/civilizations/buildings';
import { BALANCE } from '../../../../../src/config/balance';
import { BLDF } from '../../../../../src/world/tilemap';
import { TICKS_PER_YEAR } from '../../../../../src/core/time';
import type { Settlement } from '../../../../../src/sim/types';

const K = Number(process.argv[2] ?? 0);
const YEARS = Number(process.argv[3] ?? 150);
const SIZE = Number(process.argv[4] ?? 128);
const START = 7;
const TAG = '-era7';

function config(k: number) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = START;
  c.settings.startCivs = eraPeopleDefault('observer', START);
  c.name = 'Condition';
  c.gen.seed = `cond${TAG}-${'abcdef'[k % 6]}${k >= 6 ? k : ''}`;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return c;
}

const REPAIR = BALANCE.condRepair * 255;
const POOR = BALANCE.condPoor * 255;
const funded = (sim: Simulation, s: Settlement) => {
  const civ = sim.w.civs.get(s.civId);
  return !!civ && civ.alive && civ.budget.infrastructure >= BALANCE.defaultInfraShare;
};
const worksTotal = (s: Settlement) => {
  const w = s.works;
  return w ? w.built + w.builtUp + w.renovated + w.redeveloped + (w.repaired ?? 0) : 0;
};
const catOf = (type: number) => BUILDINGS[type]?.category ?? 'none';

interface Window {
  years: number;
  busyMonths: number;
  settlementMonths: number;
  repairStarts: number;
  repairCompletes: number;
  repairCancels: number;
  newStarts: number;
  newCompletes: number;
  newCancels: number;
  lostRepair: number;
  lostTo: Record<string, number>;
  lostWaitCond: number[];
  idleMonths: number;
  idleWithFailing: number;
  wearBldYears: number;
 
  repairGain: { sum: number; n: number; funded: number; missing: number };
  repairsByCat: Record<string, number>;
  byCat: Record<string, { n: number; condSum: number; below50: number; below35: number; starts: number; repairStarts: number }>;
  fundedN: { sum: number; n: number };
  fundedBelow50: number;
  fundedBuildings: number;
}

const fresh = (): Window => ({
  years: 0, busyMonths: 0, settlementMonths: 0, repairStarts: 0, repairCompletes: 0, repairCancels: 0,
  newStarts: 0, newCompletes: 0, newCancels: 0, lostRepair: 0, lostTo: {}, lostWaitCond: [], idleMonths: 0, idleWithFailing: 0, wearBldYears: 0,
  repairGain: { sum: 0, n: 0, funded: 0, missing: 0 }, repairsByCat: {}, byCat: {}, fundedN: { sum: 0, n: 0 }, fundedBelow50: 0, fundedBuildings: 0,
});

const sim = createSimulation(config(K));
const m = sim.w.map;
let win = fresh();
const windows: { from: number; to: number; w: Window }[] = [];
const tag = `world ${K} (${sim.w.meta.seed})`;
console.log(`== ${tag}, era ${START}, ${YEARS} years, size ${SIZE}, TICKS_PER_YEAR ${TICKS_PER_YEAR}`);

// per settlement: the construction object seen last tick (identity marks a new project), and the works total
const prevJob = new Map<number, object | null>();
const prevWorks = new Map<number, number>();
const prevRepaired = new Map<number, number>();
const repairCond = new Map<number, number>(); // cond of a repair's tile at the end of the previous tick
const MONTH = TICKS_PER_YEAR / 12;

for (let y = 1; y <= YEARS; y++) {
  for (let t = 0; t < TICKS_PER_YEAR; t++) {
    sim.runTicks(1);
    const tick = sim.w.tick;
    const monthEdge = tick % MONTH === 0;
    for (const s of sim.w.settlements.values()) {
      const job = s.construction ?? null;
      const before = prevJob.get(s.id) ?? null;
      const wt = worksTotal(s);
      const rp = s.works?.repaired ?? 0;
      const dRep = rp - (prevRepaired.get(s.id) ?? 0);
      const dNew = wt - (prevWorks.get(s.id) ?? 0) - dRep;
      // completions by works counters (a project can end and the next be planned in the same tick)
      win.repairCompletes += Math.max(0, dRep);
      if (dRep > 0 && before && (before as any).repair) {
        const cat = catOf((before as any).type);
        win.repairsByCat[cat] = (win.repairsByCat[cat] ?? 0) + dRep;
        const c0 = repairCond.get(s.id);
        if (c0 === undefined) win.repairGain.missing += dRep;
        else { win.repairGain.sum += (BALANCE.repairRestore * 255 - c0) * dRep; win.repairGain.n += dRep; if (funded(sim, s)) win.repairGain.funded += dRep; }
      }
      win.newCompletes += Math.max(0, dNew);
      if (job !== before) {
        if (before && !job && dRep === 0 && dNew === 0) { if ((before as any).repair) win.repairCancels++; else win.newCancels++; }
        if (before && job && dRep === 0 && dNew === 0) { if ((before as any).repair) win.repairCancels++; else win.newCancels++; }
        if (job) {
          if (job.repair) win.repairStarts++;
          else {
            win.newStarts++;
            const failing = worstBuilding(sim, s);
            if (failing !== null) {
              win.lostRepair++;
              const k = BUILDINGS[job.type]?.name ?? String(job.type);
              win.lostTo[k] = (win.lostTo[k] ?? 0) + 1;
              win.lostWaitCond.push(m.cond[failing] / 255);
            }
          }
        }
        prevJob.set(s.id, job);
      }
      prevWorks.set(s.id, wt);
      prevRepaired.set(s.id, rp);
      if (job && job.repair) repairCond.set(s.id, m.cond[job.tile]); else repairCond.delete(s.id);
      if (monthEdge) {
        win.settlementMonths++;
        if (s.construction) win.busyMonths++;
        else if (funded(sim, s)) { win.idleMonths++; if (worstBuilding(sim, s) !== null) win.idleWithFailing++; }
      }
    }
  }
  // year-end: standing buildings by category, funded and all
  win.years++;
  for (const s of sim.w.settlements.values()) {
    if (!funded(sim, s)) continue;
    const civ = sim.w.civs.get(s.civId)!;
    for (const i of bldTiles(sim, s.id)) {
      if (!hasCondition(m, i)) continue;
      const cat = catOf(m.bld[i]);
      const row = (win.byCat[cat] ??= { n: 0, condSum: 0, below50: 0, below35: 0, starts: 0, repairStarts: 0 });
      row.n++;
      row.condSum += m.cond[i] / 255;
      if (m.cond[i] < REPAIR) row.below50++;
      if (m.cond[i] < POOR) row.below35++;
      win.fundedBuildings++;
      win.wearBldYears += wearPerYear(civ, (m.bldFlags[i] & BLDF.RUSHED) !== 0);
      if (m.cond[i] < REPAIR) win.fundedBelow50++;
    }
    win.fundedN.sum += s.cond ?? 1;
    win.fundedN.n++;
  }
  if (y % 10 === 0 || y === YEARS) {
    windows.push({ from: y - win.years + 1, to: y, w: win });
    const f = win;
    const cats = Object.entries(f.byCat).sort((a, b) => b[1].n - a[1].n).map(([c, r]) => `${c} n${r.n} cond${(r.condSum / r.n).toFixed(3)} <0.5:${((100 * r.below50) / r.n).toFixed(1)}%`).join(' | ');
    const mean = f.fundedN.n ? (f.fundedN.sum / f.fundedN.n).toFixed(3) : 'n/a';
    console.log(`y${y - win.years + 1}-${y} funded settlement-years ${f.fundedN.n}, mean cond ${mean}, standing building-years ${f.fundedBuildings}, below 0.5 ${f.fundedBelow50}, wear(theory) ${f.wearBldYears.toFixed(0)} bld-cond-yrs-equiv`);
    console.log(`  all cities: repairs started ${f.repairStarts} completed ${f.repairCompletes} cancelled ${f.repairCancels}; all cities: new projects started ${f.newStarts} completed ${f.newCompletes} cancelled ${f.newCancels}; busy ${(100 * f.busyMonths / Math.max(1, f.settlementMonths)).toFixed(1)}% of settlement-months`);
    console.log(`  new projects started while a failing building waited ${f.lostRepair}; chosen: ${Object.entries(f.lostTo).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    console.log(`  funded idle months (no project) ${f.idleMonths}, of which a failing building waited ${f.idleWithFailing}`);
    console.log(`  repairs completed by category: ${Object.entries(f.repairsByCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}; restored cond-pts per repair ${f.repairGain.n ? (f.repairGain.sum / f.repairGain.n).toFixed(1) : 'n/a'} (repairs with a pre-repair sample ${f.repairGain.n}, missing ${f.repairGain.missing}, in funded cities ${f.repairGain.funded}); restored cond-pts total ${f.repairGain.sum.toFixed(0)}`);
    console.log(`  by category (funded): ${cats}`);
    win = fresh();
  }
}

// whole-run totals for the reconciliation
const total = windows.reduce((a, r) => ({ rs: a.rs + r.w.repairStarts, rc: a.rc + r.w.repairCompletes, rx: a.rx + r.w.repairCancels, ns: a.ns + r.w.newStarts, lost: a.lost + r.w.lostRepair, idle: a.idle + r.w.idleMonths, idleFail: a.idleFail + r.w.idleWithFailing, wear: a.wear + r.w.wearBldYears, bldYears: a.bldYears + r.w.fundedBuildings }), { rs: 0, rc: 0, rx: 0, ns: 0, lost: 0, idle: 0, idleFail: 0, wear: 0, bldYears: 0 });
console.log(`TOTAL funded: repairs started ${total.rs} completed ${total.rc} cancelled ${total.rx}; new projects started ${total.ns}; lost-repair ${total.lost}; idle funded months ${total.idle}, with a failing building waiting ${total.idleFail}; standing funded building-years ${total.bldYears}; theoretical wear ${total.wear.toFixed(0)}`);
let allRepaired = 0;
for (const s of sim.w.settlements.values()) allRepaired += s.works?.repaired ?? 0;
console.log(`END: cumulative works.repaired over surviving settlements ${allRepaired}`);
