/**
 * Round 11 Task 8d (electricity): per-nation electricity chain before/after, read from the economy's own accumulators.
 *
 *   npx tsx docs/data/round11/t8d-elec/measure.ts era7 [seeds=8]
 *       the fuel-order setup (tests/economy/fuelOrder.test.ts): 96^2, start era 7, two years, the first nation without
 *       electricity is granted electric_power (prerequisites at 'god', the target at full adoption: the code's own full
 *       grant, see initTechs/developedCiv), 13 more years, then a 2-year window. One row: the chosen nation.
 *   npx tsx docs/data/round11/t8d-elec/measure.ts era10 [seeds=4] [years=30] [window=20]
 *       the mode-audit Space Race worlds (configFor('space_race'), 128^2), a window of years [window, years). One row
 *       per living nation.
 *
 * Columns are per year over the window. "used" is acc.use[ENERGY] (industry and households together); households
 * alone are energyUse. "household share" = energyUse / household want, where household want is approximated as
 * householdDemand(ENERGY) x total settlement population per year (production is monthly, so this matches the code).
 */
import { makeSim } from '../../../../tests/helpers';
import { configFor } from '../../../../scripts/mode-audit';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { Good, Deposit, DEPOSITS } from '../../../../src/world/resources';
import { TECH_BY_ID } from '../../../../src/technology/techData';
import { grantTech, computeCaps } from '../../../../src/technology/research';
import { BUILDINGS } from '../../../../src/civilizations/buildings';
import { B } from '../../../../src/civilizations/buildingTypes';
import { BALANCE } from '../../../../src/config/balance';
import { TICKS_PER_YEAR } from '../../../../src/core/time';
import { householdDemand } from '../../../../src/economy/production';
import type { Civ, Simulation } from '../../../../src/sim/types';

// OVR='{"BALANCE.powerNuclearOutput": 90000, "DEP.COAL.baseYield": 1500, "BLD.POWER_NUCLEAR.max": 4}' overrides one
// coefficient per key for a calibration probe (round 11 pass 2). Unset in every committed run.
for (const [path, v] of Object.entries(JSON.parse(process.env.OVR ?? '{}') as Record<string, number>)) {
  const [root, k, field] = path.split('.');
  const obj: any = root === 'BALANCE' ? BALANCE : root === 'DEP' ? DEPOSITS.find((d) => d.key === k) : BUILDINGS.find((b) => b?.key === k);
  if (!obj) throw new Error(`OVR: no ${path}`);
  if (root === 'BALANCE') obj[k] = v; else obj[field] = v;
}
const mode = process.argv[2] ?? 'era7';
const POWER = BUILDINGS.findIndex((b) => b?.key === 'POWER_FOSSIL');
const KEYS = ['prodCoal', 'prodOil', 'prodGas', 'fos', 'prodE', 'useE', 'wantE', 'energyUse', 'hhWant', 'emis', 'prodElec', 'wantElec'] as const;
type Snap = Record<(typeof KEYS)[number], number>;

const setlOf = (sim: Simulation, c: Civ) => c.settlements.map((sid) => sim.w.settlements.get(sid)).filter(Boolean) as any[];
const zero = (): Snap => Object.fromEntries(KEYS.map((k) => [k, 0])) as Snap;
const raw = (c: Civ): Snap => ({
  prodCoal: c.acc.prod[Good.COAL] ?? 0, prodOil: c.acc.prod[Good.OIL] ?? 0, prodGas: c.acc.prod[Good.GAS] ?? 0,
  fos: c.acc.energyFossil ?? 0, prodE: c.acc.prod[Good.ENERGY] ?? 0, useE: c.acc.use[Good.ENERGY] ?? 0,
  wantE: c.acc.want[Good.ENERGY] ?? 0, energyUse: c.acc.energyUse ?? 0, hhWant: 0, emis: c.acc.emissions ?? 0,
  prodElec: c.acc.prod[Good.ELECTRONICS] ?? 0, wantElec: c.acc.want[Good.ELECTRONICS] ?? 0,
});

/** Runs `ticks` ticks, summing per-tick deltas of each nation's accumulators (a drop is the yearly reset). */
function measure(sim: Simulation, civs: Civ[], ticks: number): Map<number, Snap> {
  const tot = new Map<number, Snap>(civs.map((c) => [c.id, zero()]));
  const last = new Map<number, Snap>(civs.map((c) => [c.id, raw(c)]));
  for (let t = 0; t < ticks; t++) {
    sim.runTicks(1);
    for (const c of civs) {
      const cur = raw(c);
      const prev = last.get(c.id)!;
      const acc = tot.get(c.id)!;
      for (const k of KEYS) if (k !== 'hhWant') acc[k] += cur[k] >= prev[k] ? cur[k] - prev[k] : cur[k];
      // household want is a per-tick flow (demand x population / ticks per year), so it accrues rather than diffs
      acc.hhWant += householdDemand(c)[Good.ENERGY] * setlOf(sim, c).reduce((n, s) => n + s.pop, 0) / TICKS_PER_YEAR;
      last.set(c.id, cur);
    }
  }
  return tot;
}

function row(sim: Simulation, c: Civ, a: Snap, years: number): string {
  const w = sim.w, m = w.map;
  const setl = setlOf(sim, c);
  const plants = setl.reduce((n, s) => n + (s.bld[POWER] ?? 0), 0);
  const mines = setl.reduce((n, s) => n + (s.bld[B.MINE] ?? 0), 0);
  const wells = setl.reduce((n, s) => n + (s.bld[B.OIL_WELL] ?? 0), 0);
  const fabs = setl.reduce((n, s) => n + (s.bld[B.CHIP_FAB] ?? 0), 0);
  let coalTiles = 0, oilGasTiles = 0;
  for (let i = 0; i < m.n; i++) {
    if (m.owner[i] !== c.id) continue;
    if (m.dep[i] === Deposit.COAL) coalTiles++;
    else if (m.dep[i] === Deposit.OIL || m.dep[i] === Deposit.GAS) oilGasTiles++;
  }
  const y = (v: number) => (v / years).toFixed(0);
  const per = BALANCE.fossilFuelPerEnergy;
  const used = a.useE / Math.max(1, a.wantE);
  const hh = a.hhWant > 0 ? a.energyUse / a.hhWant : 0;
  return `${c.name.slice(0, 24).padEnd(24)} era ${c.era} pop ${c.population} plants ${plants} (${setl.filter((s) => s.bld[POWER] > 0).length} towns) ` +
    `mines ${mines} wells ${wells} fabs ${fabs} coalTiles ${coalTiles} oilGasTiles ${oilGasTiles} | per yr: coal mined ${y(a.prodCoal)} oil ${y(a.prodOil)} gas ${y(a.prodGas)} ` +
    `fuelBurnt(coal-eq) ${(a.fos * per / years).toFixed(0)} | elec made ${y(a.prodE)} used ${y(a.useE)} wanted ${y(a.wantE)} used/wanted ${used.toFixed(3)} | ` +
    `household share ${hh.toFixed(3)} | chips made ${y(a.prodElec)} wanted ${y(a.wantElec)} | emissions ${y(a.emis)}`;
}

if (mode === 'era7') {
  const seeds = Number(process.argv[3] ?? 8);
  for (let k = 0; k < seeds; k++) {
    const seed = k ? `int-elec-${k}` : 'int-elec';
    const sim = makeSim(seed, 96, (c) => { c.settings.startEra = 7; });
    sim.runYears(2);
    const civ = [...sim.w.civs.values()].find((c) => c.alive && c.settlements.length && c.caps.electrification === 0 && !c.techs.electric_power?.known);
    if (!civ) { console.log(`${seed}: no nation without electricity`); continue; }
    const need = (t: string): void => { for (const p of TECH_BY_ID.get(t)!.prereqs) need(p); if (!civ.techs[t]?.known) grantTech(sim, civ, t, 'god'); };
    need('electric_power');
    civ.techs.electric_power.adoption = 1; // full grant (the code's own: initTechs / developedCiv set adoption 1)
    computeCaps(civ);
    sim.runYears(13);
    const years = 2;
    const world = [...sim.w.civs.values()].filter((c) => c.alive);
    const tot = measure(sim, world, years * TICKS_PER_YEAR);
    const worldEmis = [...tot.values()].reduce((n, a) => n + a.emis, 0) / years;
    console.log(`${seed}: ${row(sim, civ, tot.get(civ.id)!, years)} | world emissions/yr ${worldEmis.toFixed(0)} (${world.length} nations)`);
  }
} else {
  const seeds = Number(process.argv[3] ?? 4);
  const years = Number(process.argv[4] ?? 30);
  const from = Number(process.argv[5] ?? 20);
  for (let k = 0; k < seeds; k++) {
    const sim = createSimulation(configFor('space_race', `audit-space_race-${k}`));
    sim.runYears(from);
    const world = [...sim.w.civs.values()].filter((c) => c.alive);
    const tot = measure(sim, world, (years - from) * TICKS_PER_YEAR);
    const span = years - from;
    const worldEmis = [...tot.values()].reduce((n, a) => n + a.emis, 0) / span;
    console.log(`audit-space_race-${k} window ${from}..${years} (${span} y), world emissions/yr ${worldEmis.toFixed(0)}`);
    for (const c of world) {
      const a = tot.get(c.id)!;
      if (!setlOf(sim, c).length) continue;
      console.log(`   ${row(sim, c, a, span)}`);
    }
  }
}
