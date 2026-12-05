import { describe, it, expect } from 'vitest';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../src/config/laws';
import { createSimulation } from '../../src/sim/bootstrap';
import { BALANCE } from '../../src/config/balance';
import { TICKS_PER_YEAR } from '../../src/core/time';

// Owner decision 2026-12-03 (audit band B5): cities of a nation that funds infrastructure at the default share
// hold Fair (mean condition >= 0.5); the same cities at a low share are allowed to fall below it.
// Each nation's infrastructure share is pinned before every tick. The yearly politics step (civYearly, once per civ a year)
// moves the budget 25 % toward its target inside its own tick; pinning per year let that drift hold for a whole year
// (R-C3: a fixture defect). Per tick, the drift lasts only that one tick, and every other tick sees the pinned share.
function meanConditionAfter(share: number, years: number): number {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = 7;
  c.settings.startCivs = eraPeopleDefault('observer', 7);
  c.name = 'Funded';
  c.gen.seed = 'b5-a';
  c.gen.width = 96;
  c.gen.height = 96;
  const sim = createSimulation(c);
  for (let t = 0; t < years * TICKS_PER_YEAR; t++) {
    for (const civ of sim.w.civs.values()) civ.budget.infrastructure = share;
    sim.runTicks(1);
  }
  const ss = [...sim.w.settlements.values()];
  return ss.reduce((a, s) => a + (s.cond ?? 1), 0) / ss.length;
}

describe('funded cities hold Fair (band B5)', () => {
  it('a nation at the default infrastructure share keeps its cities at Fair (mean >= 0.5) after 150 years', () => {
    expect(meanConditionAfter(BALANCE.defaultInfraShare, 150)).toBeGreaterThanOrEqual(0.5);
  }, 300000);

  // the broke arm is share 0 (no infrastructure money, so no repair candidate at all). It replaces an earlier 0.05 arm,
  // which was chosen after its result (fix round 3 review); 0 is fixed in advance, not tuned to the outcome.
  it('the same cities with no infrastructure money (share 0, a broke nation) fall below Fair', () => {
    expect(meanConditionAfter(0, 150)).toBeLessThan(0.5);
  }, 300000);
});
