/**
 * Owner decision (B5, 2026-12-15, "Floor repair"): while a town is hungry, farms still come first, except that a repair
 * of a building about to collapse (condition below condCollapse) may go ahead once the town's farm need is met for the
 * year (a farm started this year by the planner). The cap is lifted and the repair competes on score, so it does not
 * outrank the farms of a very hungry town. Otherwise the food cap holds exactly as before, and the new civic types stay
 * capped.
 */
import { describe, it, expect } from 'vitest';
import { rankCandidates } from '../../src/civilizations/urban';
import { B } from '../../src/civilizations/buildingTypes';
import { BALANCE } from '../../src/config/balance';
import { makeSim } from '../helpers';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';

type C = { type: number; score: number; repair?: boolean; cond?: number };
const REPAIR_TYPE = B.HOUSE;
const farms = (): C[] => [{ type: B.FARM, score: 1.2 }, { type: B.FARM, score: 1.6 }];

describe('floor repair: farmYear survives a save', () => {
  it('round-trips the year a farm was last started', () => {
    const a = makeSim('floor-save', 64);
    a.runYears(5);
    const s = [...a.w.settlements.values()][0];
    expect(s).toBeDefined();
    s.farmYear = 123;
    const b = decodeWorld(encodeWorld(a.w));
    expect([...b.settlements.values()].find((x) => x.id === s.id)?.farmYear).toBe(123);
  });

  it('an older save with no farmYear loads with farmYear undefined (no farm start recorded)', () => {
    const a = makeSim('floor-save-old', 64);
    a.runYears(5);
    const s = [...a.w.settlements.values()][0];
    delete s.farmYear;
    const b = decodeWorld(encodeWorld(a.w));
    const loaded = [...b.settlements.values()].find((x) => x.id === s.id);
    expect(loaded).toBeDefined();
    expect(loaded!.farmYear).toBeUndefined();
  });
});

describe('rankCandidates: floor repair (owner decision 2026-12-15)', () => {
  it('a hungry town whose farm need is met repairs a building about to collapse above lower-scored farms', () => {
    const cands: C[] = [...farms(), { type: REPAIR_TYPE, score: 2.5, repair: true, cond: BALANCE.condCollapse / 2 }];
    const ranked = rankCandidates(cands, true, true);
    expect(ranked[0].repair).toBe(true);
  });

  it('the lifted cap is not a promotion: a farm for a 20 % food deficit still outranks the repair', () => {
    const farm = { type: B.FARM, score: 2 + 0.2 * 8 }; // the planner's farm score, 2 + 8 x deficit
    const repair = { type: REPAIR_TYPE, score: BALANCE.repairScore, repair: true, cond: BALANCE.condCollapse / 2 };
    expect(rankCandidates<C>([farm, repair], true, true)[0].type).toBe(B.FARM);
  });

  it('a hungry town with no farm started this year keeps the cap: farms first', () => {
    const cands: C[] = [...farms(), { type: REPAIR_TYPE, score: 2.5, repair: true, cond: BALANCE.condCollapse / 2 }];
    const ranked = rankCandidates(cands, true, false);
    expect(ranked[0].type).toBe(B.FARM);
  });

  it('a failing building above the collapse line keeps the cap even when the farm need is met', () => {
    const cands: C[] = [...farms(), { type: REPAIR_TYPE, score: 2.5, repair: true, cond: BALANCE.condCollapse + 0.2 }];
    const ranked = rankCandidates(cands, true, true);
    expect(ranked[0].type).toBe(B.FARM);
  });

  it('the new civic types stay capped while hungry, even with the farm need met', () => {
    const cands: C[] = [...farms(), { type: B.POLICE_STATION, score: 4.5 }];
    const ranked = rankCandidates(cands, true, true);
    expect(ranked[0].type).toBe(B.FARM);
  });

  it('not hungry, the floor repair changes nothing: score order stands', () => {
    const cands: C[] = [...farms(), { type: REPAIR_TYPE, score: 2.5, repair: true, cond: BALANCE.condCollapse / 2 }];
    expect(rankCandidates(cands, false, true)[0].type).toBe(REPAIR_TYPE);
  });
});
