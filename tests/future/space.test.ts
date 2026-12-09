/**
 * Round 11 (Task 13): off-world colonies grow logistically toward a habitat cap instead of compounding forever.
 */
import { describe, it, expect } from 'vitest';
import { colonyCap, colonyGrowthStep } from '../../src/future/space';
import { BALANCE } from '../../src/config/balance';
import type { Civ } from '../../src/sim/types';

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

  it('a colony at 3x its cap shrinks toward it, and never below zero', () => {
    expect(colonyGrowthStep(3 * cap, growth, cap)).toBeLessThan(0);
    const inc = colonyGrowthStep(1e9 * cap, growth, cap);
    expect(1e9 * cap + inc).toBeGreaterThanOrEqual(0);
    let pop = 3 * cap;
    for (let y = 0; y < 400; y++) pop += colonyGrowthStep(pop, growth, cap);
    expect(pop).toBeLessThan(3 * cap);
    expect(pop).toBeGreaterThan(cap * 0.95);
  });
});
