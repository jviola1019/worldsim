/**
 * Police stations (round 11 art plan, task 4): a policed city carries unrest over at policeUnrestDecay (0.94)
 * instead of 0.97. Without a police station nextUnrest must return exactly what it returned before.
 */
import { describe, it, expect } from 'vitest';
import { nextUnrest } from '../../src/civilizations/settlement';
import { BALANCE } from '../../src/config/balance';

describe('police stations', () => {
  it('a policed city settles lower than an unpoliced one, all else equal', () => {
    expect(nextUnrest(0.5, 1, 0, true)).toBeLessThan(nextUnrest(0.5, 1, 0, false));
  });

  it('the policed carry-over is policeUnrestDecay', () => {
    expect(BALANCE.policeUnrestDecay).toBe(0.94);
    expect(nextUnrest(0.5, 1, 0, true)).toBeCloseTo(0.5 * BALANCE.policeUnrestDecay, 12);
  });

  it('with policed false the result is exactly the unchanged monthly formula (0.97 carry-over)', () => {
    // the old formula, written out with the same operation order so the comparison is exact
    const old = (u: number, a: number, p: number) => Math.min(1, Math.max(0, u * 0.97 + (a < 0.85 ? (0.85 - a) * 0.08 : 0) + BALANCE.condUnrest * p * 0.03));
    expect(nextUnrest(0.5, 1, 0)).toBe(old(0.5, 1, 0));
    expect(nextUnrest(0.5, 1, 0, false)).toBe(old(0.5, 1, 0));
    // food shortfall and poor buildings still add on top
    expect(nextUnrest(0.5, 0.5, 0.4, false)).toBe(old(0.5, 0.5, 0.4));
    expect(nextUnrest(0.5, 0.5, 0.4)).toBe(old(0.5, 0.5, 0.4));
  });
});
