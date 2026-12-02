/**
 * Round 11 pass 2 (review I3c): goodsPerCap is the goods and food a person gets, not household electricity. Household
 * power added ~6-10 a person and drove the service demand that took all spare labour (ea36a2c, Bylglazhoz 1.41 -> 7.56).
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { Good } from '../../src/world/resources';
import { householdDemand, settlementEconomy } from '../../src/economy/production';
import { B } from '../../src/civilizations/buildingTypes';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { Simulation } from '../../src/sim/simulation';

const clone = (s: Simulation) => { s.syncRng(); return new Simulation(decodeWorld(encodeWorld(s.w))); };

describe('goodsPerCap leaves out household electricity (round 11 pass 2 review I3c)', () => {
  it('the same settlement has the same goodsPerCap whether or not its households are served electricity', () => {
    const base = makeSim('gpc-1', 64, (c) => { c.settings.startEra = 10; });
    base.runYears(2);
    const civ = [...base.w.civs.values()].filter((c) => c.alive && c.settlements.length).sort((a, b) => b.population - a.population)[0];
    const s = base.w.settlements.get(civ.settlements[0])!;
    // no electricity user but households: no factories, steel, fabs, robots or greenhouses
    for (const b of [B.FACTORY, B.STEEL_MILL, B.CHIP_FAB, B.ROBOT_FACTORY, B.GREENHOUSE]) s.bld[b] = 0;
    civ.settlements = [s.id];
    const monthlyHh = householdDemand(civ)[Good.ENERGY] * s.pop / 12;
    const run = (energyStock: number) => {
      const sim = clone(base);
      const c = sim.w.civs.get(civ.id)!;
      const st = sim.w.settlements.get(s.id)!;
      c.stock[Good.ENERGY] = energyStock;
      settlementEconomy(sim, st, c, 0);
      return { gpc: st.goodsPerCap ?? 0, served: c.acc.energyUse };
    };
    const none = run(0);
    const ample = run(monthlyHh * 50);
    expect(ample.served).toBeGreaterThan(none.served); // households were served in one run and not the other
    expect(ample.gpc).toBeCloseTo(none.gpc, 9);
  }, 900000);
});
