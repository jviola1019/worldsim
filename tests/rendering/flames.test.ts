/** Burning ground is a ragged front of flames, not a grid of equal torches (owner 2026-12-25: correct sprites for everything). */
import { describe, it, expect } from 'vitest';
import { flamesAt } from '../../src/rendering/flames';
import { TILE } from '../../src/rendering/camera';

describe('the flames on burning tiles', () => {
  it('stand at uneven places, mirrored and out of step, and stay on their tile', () => {
    for (const close of [false, true]) {
      const seen = new Set<string>(), steps = new Set<number>(), sides = new Set<boolean>();
      for (let x = 0; x < 12; x++) for (const f of flamesAt(x, 7, 200, close)) {
        seen.add(`${f.dx},${f.dy}`); steps.add(f.seed % 3); sides.add(f.flip);
        expect(f.dx).toBeGreaterThanOrEqual(1); expect(f.dx).toBeLessThanOrEqual(TILE - 1);
        expect(f.dy).toBeGreaterThanOrEqual(2); expect(f.dy).toBeLessThanOrEqual(TILE);
      }
      expect(seen.size, close ? 'close' : 'mid').toBeGreaterThan(5);
      expect(steps.size).toBe(3);
      expect(sides.size).toBe(2);
    }
  });
  it('are the same every time, one a tile from afar, and up close several of house size, front ones last', () => {
    expect(flamesAt(3, 4, 200, true)).toEqual(flamesAt(3, 4, 200, true));
    expect(flamesAt(3, 4, 200, false)).toHaveLength(1);
    const hot = flamesAt(3, 4, 200, true), low = flamesAt(3, 4, 60, true);
    expect(hot.length).toBeGreaterThan(low.length);
    expect(hot.every((f) => f.k === 1 / 4)).toBe(true); // one flame pixel is one house pixel
    expect(hot.map((f) => f.dy)).toEqual(hot.map((f) => f.dy).sort((a, b) => a - b));
    expect(low.every((f) => f.id === 'fx.fire')).toBe(true);
    expect(hot.some((f) => f.id === 'fx.fire_big')).toBe(true);
  });
});
