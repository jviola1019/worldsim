/**
 * Round 11 Task 8d (electricity): fossil plants were added with no check that the nation had fuel to run them. In the
 * round-10 baseline the era-7 nation int-elec-1 had 76 power stations, mined no coal, oil or gas, and kept building
 * (urgency rises while used/produced > 0.9, and an idle plant produces nothing). A plant needs fuel to run.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { Good } from '../../src/world/resources';
import { TECH_BY_ID } from '../../src/technology/techData';
import { computeCaps, grantTech } from '../../src/technology/research';
import { fuelCover, monthlyFuel } from '../../src/economy/production';
import { BALANCE } from '../../src/config/balance';
import { configFor } from '../../scripts/mode-audit';
import { TICKS_PER_YEAR, TICKS_PER_MONTH } from '../../src/core/time';
import { createSimulation } from '../../src/sim/bootstrap';
import type { Civ, Construction } from '../../src/sim/types';
import type { Simulation } from '../../src/sim/simulation';

const POWER = B.POWER_FOSSIL;
const plantsOf = (sim: Simulation, civ: Civ) => civ.settlements.reduce((n, sid) => n + (sim.w.settlements.get(sid)?.bld[POWER] ?? 0), 0);

/** The fuel-order setup: a nation without electricity, granted electric power in full (as in fuelOrder.test.ts). */
function electrifiedNation(seed: string): { sim: Simulation; civ: Civ } | null {
  const sim = makeSim(seed, 96, (c) => { c.settings.startEra = 7; });
  sim.runYears(2);
  const civ = [...sim.w.civs.values()].find((c) => c.alive && c.settlements.length && c.caps.electrification === 0 && !c.techs.electric_power?.known);
  if (!civ) return null;
  const need = (t: string): void => { for (const p of TECH_BY_ID.get(t)!.prereqs) need(p); if (!civ.techs[t]?.known) grantTech(sim, civ, t, 'god'); };
  need('electric_power');
  civ.techs.electric_power.adoption = 1;
  computeCaps(civ);
  return { sim, civ };
}

describe('fossil plants need fuel', () => {
  it('a nation whose fuel is spent builds no more plants (int-elec-1 mines no fuel; its starting oil and gas run out)', () => {
    // int-elec-1 (round-10 baseline): 76 plants after 13 years on 9,800 starting oil and gas, mining none
    const r = electrifiedNation('int-elec-1');
    expect(r).not.toBeNull();
    const { sim, civ } = r!;
    sim.runYears(3);
    const plantsThen = plantsOf(sim, civ);
    expect(civ.stock[Good.COAL] + civ.stock[Good.OIL] + civ.stock[Good.GAS]).toBe(0);
    sim.runYears(10);
    expect(plantsOf(sim, civ)).toBeLessThanOrEqual(plantsThen);
  }, 900000);

  it('fuelCover is the share of the fuel the plants need that the nation has (none without plants)', () => {
    const r = electrifiedNation('int-elec-1');
    const { sim, civ } = r!;
    expect(fuelCover(sim, civ)).toBe(1); // no plants, nothing to run
    const s = civ.settlements.map((sid) => sim.w.settlements.get(sid)!).find(Boolean)!;
    s.bld[POWER] = 10; // ten plants at full output need 10 * powerFossilOutput * fossilFuelPerEnergy a year
    civ.stock[Good.COAL] = 0; civ.stock[Good.OIL] = 0; civ.stock[Good.GAS] = 0;
    civ.fuelMined = 0;
    expect(fuelCover(sim, civ)).toBe(0);
    civ.stock[Good.COAL] = 10 * BALANCE.powerFossilOutput * BALANCE.fossilFuelPerEnergy / 2; // half the need
    expect(fuelCover(sim, civ)).toBeCloseTo(0.5, 6);
  });

  it('the fuel cover is read once per nation per month, so every town sees the same start-of-month value (review M2)', () => {
    const { sim, civ } = electrifiedNation('int-elec-1')!;
    const s = civ.settlements.map((sid) => sim.w.settlements.get(sid)!).find(Boolean)!;
    s.bld[POWER] = 10;
    civ.fuelMined = 0; civ.stock[Good.COAL] = 0; civ.stock[Good.OIL] = 0;
    civ.stock[Good.GAS] = 10 * BALANCE.powerFossilOutput * BALANCE.fossilFuelPerEnergy * 0.8;
    const first = monthlyFuel(sim, civ);
    expect(first.cover).toBeCloseTo(1, 6);
    civ.stock[Good.GAS] = 0; // an earlier town burned the fuel this month
    expect(monthlyFuel(sim, civ)).toBe(first);
    sim.w.tick += TICKS_PER_MONTH; // next month: read again
    expect(monthlyFuel(sim, civ).cover).toBe(0);
  });

  it('gas and oil count in coal-equivalent: the take that fully covers the need covers it (gas 0.8, oil 0.75 of the need, review M1)', () => {
    const { sim, civ } = electrifiedNation('int-elec-1')!;
    const s = civ.settlements.map((sid) => sim.w.settlements.get(sid)!).find(Boolean)!;
    s.bld[POWER] = 10;
    const need = 10 * BALANCE.powerFossilOutput * BALANCE.fossilFuelPerEnergy;
    civ.fuelMined = 0;
    civ.stock[Good.COAL] = 0; civ.stock[Good.OIL] = 0; civ.stock[Good.GAS] = need * 0.8;
    expect(fuelCover(sim, civ)).toBeCloseTo(1, 6); // produceEnergy takes need*0.8 of gas for the whole need
    civ.stock[Good.GAS] = 0; civ.stock[Good.OIL] = need * 0.75;
    expect(fuelCover(sim, civ)).toBeCloseTo(1, 6); // and need*0.75 of oil
  });

  it('planning counts a plant under construction as a plant to fuel; the built count does not (review M4)', () => {
    const { sim, civ } = electrifiedNation('int-elec-1')!;
    const s = civ.settlements.map((sid) => sim.w.settlements.get(sid)!).find(Boolean)!;
    s.bld[POWER] = 0;
    s.construction = { type: POWER } as unknown as Construction;
    civ.fuelMined = 0; civ.stock[Good.COAL] = 0; civ.stock[Good.OIL] = 0; civ.stock[Good.GAS] = 0;
    expect(fuelCover(sim, civ, true)).toBe(0); // one plant planned, no fuel
    expect(fuelCover(sim, civ, false)).toBe(1); // none built, nothing to run
  });

  it('a strict-policy nation with fuel and no electricity builds a plant (space_race-1 Liozar: 0 plants and 0 under construction in years 1-30 after the change, 245 before)', () => {
    // Round 11 8d regression. Shortage is read from served power (urban.ts urgency = used / produced), and a nation with no
    // plant serves nothing, so urgency is 0 and a strict policy's fossil score (2.8 + 0 - 3) is negative. The starting
    // energy stock was the only power served; the pro-rata share (production only) stopped drawing it.
    const sim = createSimulation(configFor('space_race', 'audit-space_race-1'));
    const id = [...sim.w.civs.values()].find((c) => c.alive && c.name.includes('Liozar'))!.id;
    sim.runYears(3);
    const civ = sim.w.civs.get(id)!;
    const plants = civ.settlements.reduce((n, sid) => n + (sim.w.settlements.get(sid)?.bld[POWER] ?? 0) + (sim.w.settlements.get(sid)?.construction?.type === POWER ? 1 : 0), 0);
    expect(civ.stock[Good.GAS] + civ.stock[Good.OIL] + civ.stock[Good.COAL]).toBeGreaterThan(0);
    expect(plants).toBeGreaterThan(0);
  }, 300000);

  it('the same nation with no electricity stock either still builds (pre-existing gap: 0 plants at years 1-3 on the round-10 baseline too)', () => {
    // Without the regression above, a nation with no power produced and none stored was never urgent, so a strict policy
    // (score 2.8 + 0 - 3 < 0) built no plant while its gas sat unused (6cb844f, same setup with the stock zeroed).
    const sim = createSimulation(configFor('space_race', 'audit-space_race-1'));
    const id = [...sim.w.civs.values()].find((c) => c.alive && c.name.includes('Liozar'))!.id;
    sim.w.civs.get(id)!.stock[Good.ENERGY] = 0;
    sim.runYears(3);
    const civ = sim.w.civs.get(id)!;
    const plants = civ.settlements.reduce((n, sid) => n + (sim.w.settlements.get(sid)?.bld[POWER] ?? 0) + (sim.w.settlements.get(sid)?.construction?.type === POWER ? 1 : 0), 0);
    expect(plants).toBeGreaterThan(0);
  }, 300000);

  it('plants run on the coal their nation mines (space_race-2 Choatly: 4-6 plants and no electricity in years 4-30 after the urgency fix, mined coal went to a steel mill first)', () => {
    // Round 11 8d. Coal is mined into the national stock as each town takes its turn, and a steel mill in a later town
    // takes it before a plant in an earlier town runs (plants see last month's leftover, which is 0). Fuel-first ordering
    // (round 10) only holds inside a town. Baseline shows the same 19 dark years with 3 plants (base-w2.tsv).
    const sim = createSimulation(configFor('space_race', 'audit-space_race-2'));
    const id = [...sim.w.civs.values()].find((c) => c.alive && c.name.includes('Choatly'))!.id;
    sim.runYears(6);
    let produced = 0;
    for (let t = 0; t < TICKS_PER_YEAR; t++) {
      const before = sim.w.civs.get(id)!.acc.prod[Good.ENERGY];
      sim.runTicks(1);
      const now = sim.w.civs.get(id)!.acc.prod[Good.ENERGY];
      produced += now >= before ? now - before : now; // a drop is the yearly reset
    }
    expect(plantsOf(sim, sim.w.civs.get(id)!)).toBeGreaterThan(0);
    expect(produced).toBeGreaterThan(0);
  }, 600000);
});

