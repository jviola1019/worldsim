/**
 * The world law "Rebellions" did almost nothing: the old rule for a coup asked for an army stronger, angrier and a crown
 * weaker than any of 1,606 measured nation-years had (docs/data/round11/presets/revolts/). A coup is now a yearly chance.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { coupChance, politicsYearly } from '../../src/politics/government';
import { BALANCE } from '../../src/config/balance';

describe('the yearly chance of a coup', () => {
  it('grows as people stop accepting the rulers, and an army that is content never rises', () => {
    const at = (legitimacy: number, satisfaction: number) => coupChance({ legitimacy, settlements: [1, 2] }, { satisfaction });
    expect(at(0, -0.5)).toBe(BALANCE.coupRate);
    expect(at(0.3, 0)).toBeGreaterThan(at(0.7, 0));
    expect(at(0.7, 0)).toBeGreaterThan(0);
    expect(at(0.3, -0.3)).toBeGreaterThan(at(0.3, 0.3));
    expect(at(0, 0.5)).toBe(0);
  });

  it('needs an army, and more than one settlement to rule', () => {
    expect(coupChance({ legitimacy: 0, settlements: [1, 2] }, undefined)).toBe(0);
    expect(coupChance({ legitimacy: 0, settlements: [1] }, { satisfaction: -1 })).toBe(0);
  });
});

describe('a nation whose people do not accept the rulers', () => {
  /** Sixty yearly rounds of politics for the largest nation, with rejected rulers in an otherwise calm country. */
  function coups(rebellions: boolean): number {
    const sim = makeSim('coup-drive', 96, (c) => { c.settings.startEra = 7; });
    sim.w.laws.rebellions = rebellions;
    const civ = [...sim.w.civs.values()].filter((c) => c.alive).sort((a, b) => b.settlements.length - a.settlements.length)[0]!;
    expect(civ.settlements.length).toBeGreaterThan(1);
    let n = 0;
    sim.onEvent((e) => { if (e.type === 'coup') n++; });
    for (let year = 0; year < 60; year++) {
      civ.legitimacy = 0.1;
      civ.unrest = 0;
      politicsYearly(sim, civ);
    }
    return n;
  }

  it('has coups while "Rebellions" is on, and none while it is off', () => {
    expect(coups(true)).toBeGreaterThan(0);
    expect(coups(false)).toBe(0);
  });
});
