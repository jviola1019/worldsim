/**
 * Round 11 (Task 13): off-world colonies grow logistically toward a habitat cap instead of compounding forever.
 */
import { describe, it, expect } from 'vitest';
import { colonyCap, colonyGrowthStep } from '../../src/future/space';
import { BALANCE } from '../../src/config/balance';
import type { Civ } from '../../src/sim/types';
import { makeSim } from '../helpers';
import { civYearly } from '../../src/sim/civYearly';

describe('colony growth toward its habitat cap', () => {
  const cap = BALANCE.colonyCap.Mars;
  const growth = 0.03;

  it('one year from 500 people grows by about the growth rate (logistic factor near 1)', () => {
    const inc = colonyGrowthStep(500, growth, cap);
    expect(inc).toBeGreaterThan(0);
    expect(Math.abs(inc - 500 * growth) / (500 * growth)).toBeLessThan(0.01);
  });

  it('400 years from 500 people stays at or under the cap and ends within 5 % of it', () => {
    let pop = 500;
    for (let y = 0; y < 400; y++) pop += colonyGrowthStep(pop, growth, cap);
    expect(pop).toBeLessThanOrEqual(cap);
    expect(pop).toBeGreaterThan(cap * 0.95);
  });

  it('colonyCap is the body cap at zero orbital industry, and scales with the supply bonus', () => {
    const civ = (orbitalIndustry: number) => ({ caps: { orbitalIndustry } }) as Civ;
    expect(colonyCap(civ(0), 'Mars')).toBe(BALANCE.colonyCap.Mars);
    expect(colonyCap(civ(0.5), 'Orbit')).toBe(BALANCE.colonyCap.Orbit * (1 + BALANCE.colonySupplyCapBonus * 0.5));
  });

  it('the cap scales with the supply bonus: 400 years end within 5 % of colonyCap at orbitalIndustry 0.5', () => {
    const scaled = colonyCap({ caps: { orbitalIndustry: 0.5 } } as Civ, 'Orbit');
    let pop = 500;
    for (let y = 0; y < 400; y++) pop += colonyGrowthStep(pop, growth, scaled);
    expect(pop).toBeLessThanOrEqual(scaled);
    expect(pop).toBeGreaterThan(scaled * 0.95);
  });

  it('a colony at 3x its cap shrinks toward it, and stays positive', () => {
    expect(colonyGrowthStep(3 * cap, growth, cap)).toBeLessThan(0);
    const inc = colonyGrowthStep(1e9 * cap, growth, cap);
    expect(1e9 * cap + inc).toBeGreaterThan(0);
    let pop = 3 * cap;
    for (let y = 0; y < 400; y++) pop += colonyGrowthStep(pop, growth, cap);
    expect(pop).toBeLessThan(3 * cap);
    expect(pop).toBeGreaterThan(cap * 0.95);
  });

  it('17.7M people in a 500k cap lose exactly 10 % in one year and stay above the cap', () => {
    const pop = 17.7e6;
    const inc = colonyGrowthStep(pop, growth, cap);
    expect(inc / pop).toBeCloseTo(-BALANCE.colonyOvercapShrink, 12);
    expect(pop + inc).toBeGreaterThan(cap);
  });

  it('just over the cap (1.05x) shrinks by the small logistic step, not the 10 % bound', () => {
    const pop = 1.05 * cap;
    expect(colonyGrowthStep(pop, growth, cap)).toBeCloseTo(pop * growth * (1 - 1.05), 6);
  });

  it('an old-save colony far over its cap never loses more than the 10 % bound in a year, and never goes below zero', () => {
    for (const r of [35, 100, 574, 1e4]) {
      const pop = r * cap;
      const inc = colonyGrowthStep(pop, growth, cap);
      expect(inc).toBeGreaterThanOrEqual(-BALANCE.colonyOvercapShrink * pop - 1e-6);
      expect(pop + inc).toBeGreaterThan(0);
    }
  });

  it('a colony at 35x its cap comes back to the cap over many years, not in one', () => {
    let pop = 35 * cap;
    let years = 0;
    while (pop > 1.05 * cap && years < 1000) {
      pop += colonyGrowthStep(pop, growth, cap);
      years++;
    }
    expect(pop).toBeLessThanOrEqual(1.05 * cap);
    expect(years).toBeGreaterThan(10);
    expect(years).toBeLessThan(200);
  });
});

describe('a colony that reaches zero people ends its civ', () => {
  it('a civ whose only holding is a pop-0 colony goes extinct on its next yearly step', () => {
    const sim = makeSim('colony-zero', 64, (c) => { c.settings.startEra = 4; c.settings.startCivs = 2; });
    const civ = [...sim.w.civs.values()][0];
    civ.settlements.length = 0;
    civ.bands.length = 0;
    civ.space.colonies.length = 0;
    sim.w.colonies.set(990001, { id: 990001, civId: civ.id, name: 'Dead Colony', body: 'Mars', pop: 0, founded: 0, independence: 0, independentCiv: 0, output: 0, cultureId: civ.cultureId });
    civ.space.colonies.push(990001);
    civYearly(sim, civ);
    expect(civ.alive).toBe(false);
    expect(sim.w.colonies.has(990001)).toBe(false);
  });
});

