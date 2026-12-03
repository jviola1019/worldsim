/**
 * Round 11 Task 8d (owner decision): in an electricity shortage every user (electric steel, factories, chip fabs,
 * robots, households) gets the same share of what it asks for. Before, industry drew first and households got what was
 * left: 0.1-2% of their demand in the round-10 era-7 worlds (docs/data/round11/t8d-elec/before/era7.txt).
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { Good } from '../../src/world/resources';
import { householdDemand, settlementEconomy } from '../../src/economy/production';
import { B } from '../../src/civilizations/buildingTypes';
import { TICKS_PER_MONTH, TICKS_PER_YEAR } from '../../src/core/time';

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

describe('stored electricity is supply, and is not counted twice', () => {
  it('a nation holding electricity in stock serves its households from it (pr-2: a stock of a year of asks, one month)', () => {
    // the pro-rata share counted only the year's production, so a stock carried in (a developed start, or the
    // previous month's leftover) was drawn at the production share and wasted at the yearly reset (market.ts)
    const sim = makeSim('pr-1', 96, (c) => { c.settings.startEra = 10; });
    sim.runYears(2);
    const civ = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length).sort((a, b) => b.population - a.population)[0];
    civ.stock[Good.ENERGY] = civ.population * 1000;
    let energyUse = 0;
    let hhWant = 0;
    for (let t = 0; t < TICKS_PER_MONTH; t++) {
      const before = civ.acc.energyUse;
      sim.runTicks(1);
      energyUse += civ.acc.energyUse - before;
      const people = civ.settlements.reduce((n, sid) => n + (sim.w.settlements.get(sid)?.pop ?? 0), 0);
      hhWant += householdDemand(civ)[Good.ENERGY] * people / TICKS_PER_YEAR;
    }
    expect(energyUse / hhWant).toBeGreaterThan(0.8);
  }, 900000);
});


describe('greenhouses draw electricity at the national share, like every other user (round 11 pass 2 review I1)', () => {
  it('in a shortage a greenhouse is served the same fraction as the households, not its whole ask first', () => {
    const sim = makeSim('gh-1', 64, (c) => { c.settings.startEra = 10; });
    sim.runYears(2);
    const civ = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length).sort((a, b) => b.population - a.population)[0];
    const s = sim.w.settlements.get(civ.settlements[0])!;
    // the only electricity users in this month: households and greenhouses (no factories, steel, fabs or robots)
    for (const b of [B.FACTORY, B.STEEL_MILL, B.CHIP_FAB, B.ROBOT_FACTORY]) s.bld[b] = 0;
    s.bld[B.GREENHOUSE] = 20;
    civ.settlements = [s.id]; // the month's shares are this settlement's
    civ.stock[Good.ENERGY] = householdDemand(civ)[Good.ENERGY] * s.pop / 12 * 0.2; // a fifth of a month's household asks
    const hhWant = householdDemand(civ)[Good.ENERGY] * s.pop / 12;
    const use0 = civ.acc.use[Good.ENERGY], energy0 = civ.acc.energyUse, want0 = civ.acc.want[Good.ENERGY];
    settlementEconomy(sim, s, civ, 0);
    const hhServed = (civ.acc.energyUse - energy0) / hhWant;
    const ghGot = (civ.acc.use[Good.ENERGY] - use0) - (civ.acc.energyUse - energy0);
    const ghAsk = (civ.acc.want[Good.ENERGY] - want0) - hhWant;
    expect(ghAsk).toBeGreaterThan(0);
    expect(hhServed).toBeLessThan(0.5); // a real shortage
    expect(ghGot / ghAsk).toBeCloseTo(hhServed, 6);
  }, 900000);
});
