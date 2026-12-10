/**
 * Founders (owner 2026-12-10): a small human band drifts toward the nearest other human band within bandSeekRadius,
 * so founder groups placed apart can meet and merge (round 11 founders audit: groups had no pull toward each other).
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { presetByKey } from '../../src/config/laws';
import { seekTarget, spawnBand } from '../../src/population/bands';
import { BALANCE } from '../../src/config/balance';
import type { Sim } from '../../src/sim/context';

const realistic = (seed: string) => makeSim(seed, 64, (c) => presetByKey('realistic')!.apply(c));

/** A dry, unowned run of `gap` tiles along a row (its two ends), or throws. */
function dryPair(sim: Sim, gap: number): [number, number, number] {
  const m = sim.w.map;
  for (let y = 10; y < m.h - 10; y++) for (let x = 6; x + gap < m.w - 6; x++) {
    let ok = true;
    for (let k = 0; k <= gap && ok; k++) ok = !m.isWater(m.idx(x + k, y)) && !m.owner[m.idx(x + k, y)];
    if (ok) return [x, y, x + gap];
  }
  throw new Error('no dry pair');
}

describe('seekTarget', () => {
  it('the smaller band seeks the larger within the radius; the larger waits', () => {
    const sim = realistic('seek-near');
    const [x, y, x2] = dryPair(sim, 12);
    const a = spawnBand(sim, x, y, 'human', 6, undefined, true)!;
    const b = spawnBand(sim, x2, y, 'human', 4, undefined, true)!;
    expect(seekTarget(sim, b)).toBe(a);
    expect(seekTarget(sim, a)).toBeUndefined();
  });
  it('on equal size the higher id seeks the lower', () => {
    const sim = realistic('seek-tie');
    const [x, y, x2] = dryPair(sim, 12);
    const a = spawnBand(sim, x, y, 'human', 4, undefined, true)!;
    const b = spawnBand(sim, x2, y, 'human', 4, undefined, true)!;
    expect(a.id).toBeLessThan(b.id);
    expect(seekTarget(sim, b)).toBe(a);
    expect(seekTarget(sim, a)).toBeUndefined();
  });
  it('a band does not seek across water', () => {
    const sim = realistic('seek-water');
    const [x, y, x2] = dryPair(sim, 12);
    const a = spawnBand(sim, x, y, 'human', 6, undefined, true)!;
    const b = spawnBand(sim, x2, y, 'human', 4, undefined, true)!;
    expect(seekTarget(sim, b)).toBe(a);
    sim.w.map.terrain[sim.w.map.idx(x + 6, y)] = 0; // deep ocean
    expect(sim.w.map.isWater(sim.w.map.idx(x + 6, y))).toBe(true);
    expect(seekTarget(sim, b)).toBeUndefined();
  });
  it('nothing beyond the radius is sought, and a band at the merge size does not seek', () => {
    const sim = realistic('seek-far');
    const [x, y, x2] = dryPair(sim, BALANCE.bandSeekRadius + 2);
    const a = spawnBand(sim, x, y, 'human', 6, undefined, true)!;
    const b = spawnBand(sim, x2, y, 'human', 4, undefined, true)!;
    expect(seekTarget(sim, b)).toBeUndefined();
    a.members.push(...b.members.slice(0, 0)); // a stays put; grow b past the merge size by its own count
    while (b.members.length < BALANCE.bandMergeSize) b.members.push(b.members[0]);
    const [nx, ny] = dryPair(sim, 6);
    b.x = nx + 0.5; b.y = ny + 0.5; a.x = nx + 6.5; a.y = ny + 0.5;
    expect(seekTarget(sim, b)).toBeUndefined();
  });
});

describe('founder groups meet', () => {
  /** Two 5-person bands 16 tiles apart; years until a merge (someone from one band is now in the other), or -1 within 40. */
  function yearsToMeet(seed: string): number {
    const sim = realistic(seed);
    const [x, y, x2] = dryPair(sim, 16);
    const a = spawnBand(sim, x, y, 'human', 5, undefined, true)!;
    const b = spawnBand(sim, x2, y, 'human', 5, undefined, true)!;
    const fromA = a.members.slice(), fromB = b.members.slice();
    const moved = () => fromA.some((id) => sim.w.persons.get(id)?.bandId === b.id) || fromB.some((id) => sim.w.persons.get(id)?.bandId === a.id);
    for (let yr = 1; yr <= 40; yr++) {
      sim.runYears(1);
      if (moved()) return yr;
    }
    return -1;
  }
  it('with the pull, two small groups 16 tiles apart merge within 40 years in most of 6 seeds; without it, fewer do', () => {
    const seeds = ['meet-1', 'meet-2', 'meet-3', 'meet-4', 'meet-5', 'meet-6'];
    const withPull = seeds.map(yearsToMeet).filter((v) => v > 0).length;
    const keep = BALANCE.bandSeekPull;
    (BALANCE as { bandSeekPull: number }).bandSeekPull = 0;
    let without: number;
    try { without = seeds.map(yearsToMeet).filter((v) => v > 0).length; } finally { (BALANCE as { bandSeekPull: number }).bandSeekPull = keep; }
    expect(withPull).toBeGreaterThanOrEqual(4);
    expect(withPull).toBeGreaterThan(without);
  }, 240_000);
});
