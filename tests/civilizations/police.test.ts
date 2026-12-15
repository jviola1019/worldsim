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

  it('with policed false the result is the unchanged monthly formula (0.97 carry-over)', () => {
    expect(nextUnrest(0.5, 1, 0)).toBeCloseTo(0.485, 12);
    expect(nextUnrest(0.5, 1, 0, false)).toBeCloseTo(0.485, 12);
    // food shortfall and poor buildings still add on top
    expect(nextUnrest(0.5, 0.5, 0.4, false)).toBeCloseTo(0.5 * 0.97 + 0.35 * 0.08 + BALANCE.condUnrest * 0.4 * 0.03, 12);
  });
});
