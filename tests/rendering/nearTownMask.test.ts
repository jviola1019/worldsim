// Style pass layer 2 (microbench fix): the near-town mask equals nearTownOf on every tile, built in O(w·h).
import { describe, it, expect } from 'vitest';
import { buildNearTownMask, nearTownOf } from '../../src/rendering/natureScatter';
import { makeSim } from '../helpers';

/** A seeded random map with the fields nearTownOf reads (bld, settle, bounds, index). */
function randomMap(w: number, h: number, seed: number, density: number) {
  let s = seed >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const bld = new Uint16Array(w * h);
  const settle = new Uint16Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (rnd() < density) bld[i] = 1 + Math.floor(rnd() * 5);
    if (rnd() < density) settle[i] = 1 + Math.floor(rnd() * 3);
  }
  return {
    w, h, bld, settle,
    inBounds: (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h,
    idx: (x: number, y: number) => y * w + x,
  };
}

describe('near-town mask', () => {
  it('equals nearTownOf on every tile of random maps, edges and tiny maps included', () => {
    for (const [w, h, seed, density] of [[23, 17, 1, 0.02], [40, 9, 7, 0.05], [5, 5, 3, 0.3], [1, 1, 9, 1]] as const) {
      const m = randomMap(w, h, seed, density);
      const mask = buildNearTownMask(m);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(mask[y * w + x] === 1).toBe(nearTownOf(m, x, y));
    }
  });

  it('equals nearTownOf on every tile of a seeded game world, and is not trivially all-false', () => {
    const sim = makeSim('near-town-mask', 96, (c) => { c.settings.startEra = 6; });
    const m = sim.w.map;
    const mask = buildNearTownMask(m);
    let yes = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const t = nearTownOf(m, x, y);
      if (t) yes++;
      expect(mask[y * m.w + x] === 1).toBe(t);
    }
    expect(yes).toBeGreaterThan(0);
  });
});
