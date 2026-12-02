/**
 * Round 11 Task 8d (owner decision): in an electricity shortage every user (electric steel, factories, chip fabs,
 * robots, households) gets the same share of what it asks for. Before, industry drew first and households got what was
 * left: 0.1-2% of their demand in the round-10 era-7 worlds (docs/data/round11/t8d-elec/before/era7.txt).
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { Good } from '../../src/world/resources';
import { householdDemand } from '../../src/economy/production';
import { TICKS_PER_YEAR } from '../../src/core/time';

describe('electricity in a shortage is shared pro-rata', () => {
  it('households and industry get about the same share of the electricity they ask for (pr-1, era-10 start)', () => {
    // an era-10 start has electricity-using industry (chip fabs, factories, steel) and a shortage; era-7 worlds of the
    // fuel-order seeds have none (their asks are household demand only), so they cannot test the rule
    const sim = makeSim('pr-1', 96, (c) => { c.settings.startEra = 10; });
    sim.runYears(3);
    const civ = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length).sort((a, b) => b.population - a.population)[0];
    // per-tick sums of the year's accumulators (a drop is the yearly reset); household demand accrues from population
    const sums = { use: 0, want: 0, energyUse: 0, hhWant: 0 };
    let last = { use: civ.acc.use[Good.ENERGY], want: civ.acc.want[Good.ENERGY], energyUse: civ.acc.energyUse };
    for (let t = 0; t < 2 * TICKS_PER_YEAR; t++) {
      sim.runTicks(1);
      const cur = { use: civ.acc.use[Good.ENERGY], want: civ.acc.want[Good.ENERGY], energyUse: civ.acc.energyUse };
      for (const k of ['use', 'want', 'energyUse'] as const) sums[k] += cur[k] >= last[k] ? cur[k] - last[k] : cur[k];
      last = cur;
      const people = civ.settlements.reduce((n, sid) => n + (sim.w.settlements.get(sid)?.pop ?? 0), 0);
      sums.hhWant += householdDemand(civ)[Good.ENERGY] * people / TICKS_PER_YEAR;
    }
    const householdShare = sums.energyUse / sums.hhWant;
    const industryShare = (sums.use - sums.energyUse) / (sums.want - sums.hhWant);
    expect(householdShare).toBeGreaterThan(0);
    expect(industryShare).toBeGreaterThan(0);
    // the same share, within a factor of two (the shares move month by month with the year's running totals)
    expect(householdShare / industryShare).toBeGreaterThan(0.5);
    expect(householdShare / industryShare).toBeLessThan(2);
  }, 900000);
});
