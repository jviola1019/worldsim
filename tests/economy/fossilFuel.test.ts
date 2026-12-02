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
import { fuelCover } from '../../src/economy/production';
import { configFor } from '../../scripts/mode-audit';
import { TICKS_PER_YEAR } from '../../src/core/time';
import { createSimulation } from '../../src/sim/bootstrap';
import type { Civ } from '../../src/sim/types';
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
    civ.stock[Good.COAL] = 10 * 30000 * 0.22 / 2; // half the need
    expect(fuelCover(sim, civ)).toBeCloseTo(0.5, 6);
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

});
