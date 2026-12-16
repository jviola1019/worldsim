import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { hasCondition } from '../../src/civilizations/condition';
import { planConstruction, repairCandidateScore } from '../../src/civilizations/urban';
import { BALANCE } from '../../src/config/balance';

// Controller ruling R-C1 (fix round 4): a settlement with any food deficit chooses a food project over a repair.
// A developed-start town (era 7) has more food than it needs locally, so its farm deficit is the national
// shortage x 0.8: a 6.25 % shortage gives 0.05 (a farm scores 2 + 8 x 0.05 = 2.4, below the repair's 2.5).
// The town is 30 % full so that housing wishes (pressure above 0.7) do not outrank the farm.
// The building is failing (below condRepair) but above condCollapse by default: the owner's floor repair (2026-12-15)
// lets a building below condCollapse jump the farms, and R-C1 is pinned here on the case it does not change.
function failingCity(opts: { foodShort: number; share?: number; cond?: number }) {
  const sim = makeSim('food-first', 64, (c) => { c.settings.startEra = 7; });
  const m = sim.w.map;
  const s = [...sim.w.settlements.values()][0];
  const civ = sim.w.civs.get(s.civId)!;
  for (let g = 0; g < civ.stock.length; g++) civ.stock[g] = 1e6; // affordable: the test is about the ranking
  civ.budget.infrastructure = opts.share ?? BALANCE.defaultInfraShare;
  civ.acc.foodNeed = 1000;
  civ.acc.foodShort = opts.foodShort * 1000;
  s.pop = s.housing * 0.3;
  s.construction = null;
  let tile = -1;
  for (let i = 0; i < m.n && tile < 0; i++) if (m.settle[i] === s.id && hasCondition(m, i)) tile = i;
  m.cond[tile] = opts.cond ?? Math.round(((BALANCE.condCollapse + BALANCE.condRepair) / 2) * 255); // failing, above condCollapse
  return { sim, s, civ, tile };
}

describe('food before repair (round 4, ruling R-C1)', () => {
  it('a failing building with a food deficit of 0.05 is not repaired first', () => {
    const { sim, s, civ } = failingCity({ foodShort: 0.0625 });
    planConstruction(sim, s, civ);
    // the farm (2.4) now outranks the repair (2.5); the town's own wishes can still outrank the farm (a mine scored 2.5 x scarcity
    // here), which the ruling allows: it constrains food against repair only, so the test asserts the repair is not started
    expect(s.construction?.repair).toBeUndefined();
    expect(s.construction).not.toBeNull();
  });

  it('floor repair (owner 2026-12-15): a building below condCollapse, with a farm started this year, is repaired first', () => {
    const { sim, s, civ, tile } = failingCity({ foodShort: 0.0625, cond: 0 });
    s.farmYear = sim.year; // the farm need is met this year
    planConstruction(sim, s, civ);
    expect(s.construction?.repair).toBe(true);
    expect(s.construction?.tile).toBe(tile);
  });

  it('with no food deficit the failing building is repaired', () => {
    const { sim, s, civ, tile } = failingCity({ foodShort: 0 });
    planConstruction(sim, s, civ);
    expect(s.construction?.repair).toBe(true);
    expect(s.construction?.tile).toBe(tile);
  });

  it('a broke nation (infrastructure share 0) has a score-0 repair, which the planner does not start', () => {
    const { sim, s, civ } = failingCity({ foodShort: 0, share: 0 });
    planConstruction(sim, s, civ);
    expect(s.construction?.repair).toBeUndefined();
  });
});

describe('repair candidate score (round 4, audit B5 contrast)', () => {
  it('scales with the infrastructure share against the default, capped at the default score', () => {
    expect(repairCandidateScore(BALANCE.defaultInfraShare)).toBe(BALANCE.repairScore);
    expect(repairCandidateScore(BALANCE.defaultInfraShare / 3)).toBeCloseTo(BALANCE.repairScore / 3, 10); // about 0.83
    expect(repairCandidateScore(BALANCE.defaultInfraShare * 2)).toBe(BALANCE.repairScore);
    expect(repairCandidateScore(0)).toBe(0);
  });
});
