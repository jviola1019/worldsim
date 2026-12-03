/**
 * Founders (round 11, Task 2): small human bands that meet within bandMergeRadius merge into the larger one; an emptied
 * tribe ends as "Merged into …".
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { presetByKey } from '../../src/config/laws';
import { mergeSmallBands, spawnBand } from '../../src/population/bands';
import { encodeWorld } from '../../src/persistence/serialize';
import type { Sim } from '../../src/sim/context';

const realistic = (seed: string) => makeSim(seed, 64, (c) => presetByKey('realistic')!.apply(c));

/** A dry row of six tiles, so bands can be placed up to five tiles apart along it. */
function dryRun(sim: Sim): { x: number; y: number } {
  const m = sim.w.map;
  for (let y = 8; y < m.h - 8; y++) {
    for (let x = 8; x < m.w - 8; x++) {
      if ([0, 1, 2, 3, 4, 5].every((k) => !m.isWater(m.idx(x + k, y)))) return { x, y };
    }
  }
  throw new Error('no dry run');
}

describe('mergeSmallBands', () => {
  it('bands of 1 and 3 within 2 tiles merge, and the empty tribe ends as Merged into…', () => {
    const sim = realistic('merge-small');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 30 })!;
    const large = spawnBand(sim, x + 2, y, 'human', 3)!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    const largeCiv = sim.w.civs.get(large.civId)!;
    const woman = sim.w.persons.get(small.members[0])!;
    mergeSmallBands(sim);
    expect(sim.w.bands.has(small.id)).toBe(false);
    expect(sim.w.bands.has(large.id)).toBe(true);
    expect(large.members).toContain(woman.id);
    expect(woman.bandId).toBe(large.id);
    expect(woman.civId).toBe(largeCiv.id);
    expect(smallCiv.alive).toBe(false);
    expect(smallCiv.ending?.type).toBe('dispersal');
    expect(smallCiv.fellCause).toBe('Merged into ' + largeCiv.name);
  });

  it('bands of 20 and 20 within 2 tiles do not merge', () => {
    const sim = realistic('merge-big');
    const { x, y } = dryRun(sim);
    spawnBand(sim, x, y, 'human', 20);
    spawnBand(sim, x + 2, y, 'human', 20);
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('bands of 3 and 3 at 3 tiles do not merge', () => {
    const sim = realistic('merge-far');
    const { x, y } = dryRun(sim);
    spawnBand(sim, x, y, 'human', 3);
    spawnBand(sim, x + 3, y, 'human', 3);
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('each band takes part in at most one merge a year', () => {
    const sim = realistic('merge-once');
    const { x, y } = dryRun(sim);
    for (let k = 0; k < 3; k++) spawnBand(sim, x + k, y, 'human', 1, undefined, true, { female: k % 2 === 0, age: 30 });
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('merged people can pair within 10 years', () => {
    const sim = realistic('merge-pair');
    const { x, y } = dryRun(sim);
    const a = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 25 })!;
    const b = spawnBand(sim, x + 2, y, 'human', 1, undefined, true, { female: false, age: 30 })!;
    const woman = sim.w.persons.get(a.members[0])!;
    const man = sim.w.persons.get(b.members[0])!;
    mergeSmallBands(sim);
    sim.runYears(10);
    expect(woman.spouseId).toBe(man.id);
  });

  it('a brother and sister from merged bands never pair', () => {
    const sim = realistic('merge-kin');
    const { x, y } = dryRun(sim);
    const a = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 25 })!;
    const b = spawnBand(sim, x + 2, y, 'human', 1, undefined, true, { female: false, age: 27 })!;
    const sister = sim.w.persons.get(a.members[0])!;
    const brother = sim.w.persons.get(b.members[0])!;
    for (const p of [sister, brother]) {
      p.fatherId = 900001;
      p.motherId = 900002;
    }
    mergeSmallBands(sim);
    sim.runYears(10);
    expect(sister.spouseId).not.toBe(brother.id);
    expect(brother.spouseId).not.toBe(sister.id);
  });

  it('merged tribe ends through killCiv and leaves no relations', () => {
    const sim = realistic('merge-relations');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 30 })!;
    const large = spawnBand(sim, x + 2, y, 'human', 3)!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    const largeCiv = sim.w.civs.get(large.civId)!;
    sim.w.treaties.set(1, { id: 1, kind: 'trade', a: smallCiv.id, b: largeCiv.id, start: 0, end: 1e9, active: true });
    mergeSmallBands(sim);
    expect(smallCiv.bands).toEqual([]);
    expect(smallCiv.settlements).toEqual([]);
    expect(smallCiv.alive).toBe(false);
    expect(sim.w.treaties.get(1)!.active).toBe(false);
  });

  it('merging is deterministic', () => {
    const build = () => {
      const sim = realistic('merge-determinism');
      const { x, y } = dryRun(sim);
      spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 25 });
      spawnBand(sim, x + 2, y, 'human', 3);
      spawnBand(sim, x + 4, y, 'human', 1, undefined, true, { female: false, age: 30 });
      mergeSmallBands(sim);
      sim.runYears(2);
      sim.w.meta.createdAt = 0;
      return Buffer.from(encodeWorld(sim.w));
    };
    expect(build().equals(build())).toBe(true);
  });
});
