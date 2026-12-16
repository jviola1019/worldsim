/**
 * Round 11 art Task 7: a plaza counts as green space in the park rule, lifts its city's loyalty, and lifts visitor
 * spending in its nation (once per nation). Each effect is driven through the real call site (planConstruction,
 * settlementMonthly, visitorsYearly) and compared with and without the plaza on the same world.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B, eraToTier } from '../../src/civilizations/buildingTypes';
import { planConstruction, parkScores, worksOf } from '../../src/civilizations/urban';
import { settlementMonthly } from '../../src/civilizations/settlement';
import { visitorsYearly } from '../../src/economy/visitors';
import { PARK_SHARE, streetBand } from '../../src/economy/traffic';
import { makeTreaty, hasTreaty, atWarWith } from '../../src/politics/diplomacy';
import { BALANCE } from '../../src/config/balance';
import type { Civ, Settlement } from '../../src/sim/types';
import type { Simulation } from '../../src/sim/simulation';

/** A developed world's largest living settlement, with its nation. */
function developedCity(seed: string): { sim: Simulation; s: Settlement; civ: Civ } {
  const sim = makeSim(seed, 96, (c) => { c.settings.startEra = 7; });
  sim.runYears(2);
  const s = [...sim.w.settlements.values()].filter((x) => sim.w.civs.get(x.civId)?.alive).sort((p, q) => q.pop - p.pop)[0]!;
  return { sim, s, civ: sim.w.civs.get(s.civId)! };
}

describe('a plaza counts as green space in the park rule', () => {
  /**
   * A city of 24 residential districts: its park target is max(24 / parkPerResidential, cityDistricts x share), which is
   * 3 to 3.5 in every street band (the share term is at most 25 x 0.14). Its floor is 3 in all five bands, so the rule
   * is pinned to that floor, not to the target itself. With 2 parks and no plaza the park-due rule sets a park aside
   * on this construction; with 1 plaza the green space is 3 and the rule does not fire.
   */
  function parkDueProject(seed: string, plazas: number): number | undefined {
    const { sim, s, civ } = developedCity(seed);
    civ.stock.fill(1e6);
    Object.assign(s, { construction: null });
    s.bld.fill(0);
    s.bld[B.HOUSE] = 24;
    s.bld[B.PARK] = 2;
    s.bld[B.PLAZA] = plazas;
    s.pop = 5000;
    // the park-due rule fires when the works done so far are one short of a multiple of the cycle (all four counters set)
    const every = Math.max(4, Math.round(1 / PARK_SHARE[streetBand(eraToTier(civ.era))]));
    Object.assign(worksOf(s), { built: every - 1, builtUp: 0, renovated: 0, redeveloped: 0 });
    expect(civ.unlocked).toContain(B.PARK);
    planConstruction(sim, s, civ);
    return s.construction?.type;
  }

  it('control: a city with 2 parks, no plaza and a park target whose floor is 3 starts a park under the park-due rule', () => {
    expect(parkDueProject('plaza-park-control', 0)).toBe(B.PARK);
  });

  it('a city with 2 parks and 1 plaza (green space 3, floor of the target 3) no longer gets the park-due boost', () => {
    expect(parkDueProject('plaza-park-control', 1)).not.toBe(B.PARK);
  });
});

describe('plazas and parks score the same park want and gap (parkScores, the planner\'s own call)', () => {
  const POP = 5000; // above parkMinPop, so the want is live
  const TARGET = 3;

  it('2 parks and 1 park with 1 plaza give the same park want and gap, and the want is 2 + 2 x gap (gate open)', () => {
    const parks = parkScores(POP, 2, 0, TARGET);
    const plaza = parkScores(POP, 1, 1, TARGET);
    expect(plaza).toEqual(parks);
    expect(parks.gap).toBeCloseTo(1 / 3, 10);
    expect(parks.want).toBeCloseTo(2 + 2 / 3, 10);
  });

  it('3 parks and 2 parks with 1 plaza give the same park want and gap, with the gate closed (green space at target)', () => {
    const parks = parkScores(POP, 3, 0, TARGET);
    const plaza = parkScores(POP, 2, 1, TARGET);
    expect(plaza).toEqual(parks);
    expect(parks.want).toBe(0.7);
    expect(parks.gap).toBe(0);
  });
});

describe('a plaza raises its city\'s loyalty', () => {
  /** One monthly update at the year's first month (the yearly upkeep, where loyalty moves), with or without a plaza. */
  function loyaltyAfterYearStart(plaza: number, loyalty: number): { s: Settlement; alive: boolean } {
    const { sim, s } = developedCity('plaza-loyalty');
    s.bld[B.PLAZA] = plaza;
    s.loyalty = loyalty;
    sim.w.tick = 0;
    settlementMonthly(sim, s);
    return { s, alive: sim.w.settlements.has(s.id) };
  }

  it('a city with a plaza gains plazaLoyalty (0.01) more loyalty in the year than the same city without', () => {
    const plain = loyaltyAfterYearStart(0, 0.5);
    const lit = loyaltyAfterYearStart(1, 0.5);
    expect(plain.alive && lit.alive).toBe(true);
    expect(lit.s.loyalty - plain.s.loyalty).toBeCloseTo(BALANCE.plazaLoyalty, 9);
  });

  it('a second plaza adds nothing more to loyalty', () => {
    const one = loyaltyAfterYearStart(1, 0.5);
    const two = loyaltyAfterYearStart(2, 0.5);
    expect(two.s.loyalty).toBeCloseTo(one.s.loyalty, 9);
  });

  it('loyalty stays within its clamp (1) when the plaza would overshoot', () => {
    const lit = loyaltyAfterYearStart(1, 1);
    expect(lit.s.loyalty).toBeLessThanOrEqual(1);
    expect(lit.s.loyalty).toBeCloseTo(1, 9);
  });
});

describe('a plaza lifts visitor spending in its nation', () => {
  /**
   * Two living nations with a visitors accord between them. Returns what each nation's treasury gains in one yearly
   * visitor pass. Each nation's first settlement gets the given number of plazas, so only that nation's gain can change.
   */
  function visitorGains(plazasA: number, plazasB: number): { toA: number; toB: number } {
    const sim = makeSim('plaza-visitors', 96, (c) => { c.settings.startEra = 7; });
    sim.runYears(2);
    const civs = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length);
    const a = civs[0]!, b = civs[1]!;
    expect(atWarWith(sim, a.id, b.id)).toBeUndefined();
    if (!hasTreaty(sim, a.id, b.id, 'visitors')) makeTreaty(sim, a, b, 'visitors', 25);
    const sa = sim.w.settlements.get(a.settlements[0])!, sb = sim.w.settlements.get(b.settlements[0])!;
    sa.bld[B.PLAZA] = plazasA;
    sb.bld[B.PLAZA] = plazasB;
    // a fixed economy in both nations, so the spending is the only difference
    a.econ.gdp = 1e6; b.econ.gdp = 1e6;
    a.treasury = 0; b.treasury = 0;
    visitorsYearly(sim);
    return { toA: a.treasury, toB: b.treasury };
  }

  it('a nation with a plaza gets plazaVisitors (10%) more visitor spending than the same nation without', () => {
    const plain = visitorGains(0, 0);
    const lit = visitorGains(1, 0);
    expect(plain.toA).toBeGreaterThan(0);
    expect(lit.toA / plain.toA).toBeCloseTo(1 + BALANCE.plazaVisitors, 9);
    // the other nation's takings are not lifted by a plaza it does not have
    expect(lit.toB).toBeCloseTo(plain.toB, 9);
  });

  it('two plazas in the nation still lift its spending once (10%), not per plaza', () => {
    const plain = visitorGains(0, 0);
    const two = visitorGains(2, 0);
    expect(two.toA / plain.toA).toBeCloseTo(1 + BALANCE.plazaVisitors, 9);
    expect(two.toA / plain.toA).not.toBeCloseTo((1 + BALANCE.plazaVisitors) ** 2, 3);
  });

  it('a plaza in the other nation lifts that nation\'s spending, not this one\'s', () => {
    const plain = visitorGains(0, 0);
    const other = visitorGains(0, 1);
    expect(other.toA).toBeCloseTo(plain.toA, 9);
    expect(other.toB / plain.toB).toBeCloseTo(1 + BALANCE.plazaVisitors, 9);
  });
});
