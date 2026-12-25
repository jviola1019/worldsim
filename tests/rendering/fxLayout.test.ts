/**
 * Round 10 second addendum, fix round 1 (owner: full size, depth, spacing). An effect's body fills the area it
 * affects with crisp whole-number scaling or tiled copies; things in the air cast a soft down-right ground shadow;
 * tall effects fade the name labels they cover; symbols keep clear of labels; duplicates spread apart.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { rendererSource } from './rendererSource';
import { EFFECT_SPRITES } from '../../src/rendering/art/effects';
import { fxLayout, fxShadow, labelFade, sickMarkerY, spreadOffset, coverage } from '../../src/rendering/fxLayout';

const TILE = 8;
const dims = (id: string) => [EFFECT_SPRITES[id].w, EFFECT_SPRITES[id].h] as const;
const AREA = ['fx.pall', 'fx.smoke', 'fx.smoke_dark']; // the big disasters are painted (disasterStage.test.ts)

describe('full size: the body fills the ring', () => {
  it('every area effect covers most of its ring (width at least 60% of the diameter) at radius 5', () => {
    for (const id of AREA) {
      const [w, h] = dims(id);
      const c = coverage(fxLayout(id, 5, w, h), w);
      expect(c / (2 * 5 * TILE), id).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('the drawn size grows with the radius (larger scale or more copies)', () => {
    for (const id of AREA) {
      const [w, h] = dims(id);
      const small = coverage(fxLayout(id, 2, w, h), w);
      const big = coverage(fxLayout(id, 8, w, h), w);
      expect(big, id).toBeGreaterThan(small);
    }
  });

  it('scaling stays crisp: every scale is a whole number, and copies stay inside the ring', () => {
    for (const id of AREA)
      for (const r of [2, 3, 5, 6, 8, 10]) {
        const [w, h] = dims(id);
        for (const p of fxLayout(id, r, w, h)) {
          expect(Number.isInteger(p.scale) && p.scale >= 1, `${id} r${r}`).toBe(true);
          expect(Math.hypot(p.dx, p.dy), `${id} r${r}`).toBeLessThanOrEqual(r * TILE);
        }
      }
  });

  it('tiled copies are not a wallpaper: positions are jittered and ground copies mirrored, deterministically', () => {
    const [w, h] = dims('fx.pall');
    const a = fxLayout('fx.pall', 5, w, h);
    expect(a).toEqual(fxLayout('fx.pall', 5, w, h)); // no randomness: the same every frame
    const rows = new Map<number, number[]>();
    for (const p of a) rows.set(p.dy, [...(rows.get(p.dy) ?? []), p.dx]);
    expect(rows.size).toBeGreaterThan(3); // rows are broken up, not a few straight lines
    expect(a.some((p) => p.flip) && a.some((p) => !p.flip)).toBe(true);
  });

  it('effects without an area keep their one sprite at scale 1 (blasts, sparkles, the hand)', () => {
    expect(fxLayout('fx.explosion', 0, 12, 12)).toEqual([{ dx: 0, dy: 0, scale: 1, frame: 0 }]);
    expect(fxLayout('fx.sparkle', 0, 5, 5)).toEqual([{ dx: 0, dy: 0, scale: 1, frame: 0 }]);
  });
});

describe('depth: things in the air cast a ground shadow', () => {
  it('smoke gets a soft shadow offset down-right (light from the top-left) that grows with it; the haze on the ground gets none', () => {
    for (const id of ['fx.smoke', 'fx.smoke_dark']) {
      const s = fxShadow(id, 2, dims(id)[0])!;
      expect(s.dx, id).toBeGreaterThan(0);
      expect(s.dy, id).toBeGreaterThanOrEqual(0);
      expect(s.alpha, id).toBeLessThanOrEqual(0.3);
      expect(s.rx, id).toBeGreaterThan(fxShadow(id, 1, dims(id)[0])!.rx);
    }
    expect(fxShadow('fx.pall', 1, dims('fx.pall')[0])).toBeNull();
  });

  it('the renderer draws the shadows before the sprites and fades labels under tall effects', () => {
    const r = rendererSource();
    expect(r).toContain('fxShadow(');
    expect(r).toContain('fxLayout(');
    expect(r).toContain('labelFade(');
  });
});

describe('spacing', () => {
  it('a label covered by a tall effect fades; one clear of it does not', () => {
    const covers = [{ x0: 100, y0: 50, x1: 160, y1: 140 }];
    expect(labelFade({ x0: 110, y0: 60, x1: 200, y1: 75 }, covers)).toBeLessThan(0.5);
    expect(labelFade({ x0: 300, y0: 60, x1: 380, y1: 75 }, covers)).toBe(1);
  });

  it('the sick-town marker sits below the name label at every zoom', () => {
    for (const zoom of [0.3, 0.5, 1, 2, 4, 8]) {
      const k = Math.max(1, 11 / (7 * zoom));
      const ty = 20;
      const bottom = sickMarkerY(ty, k, zoom);
      const top = bottom - 7 * k; // the sickbed is 8 px tall, anchored on its bottom row
      const labelBottom = ty * TILE - 10; // drawLabels: the label's bottom edge
      expect(top, `zoom ${zoom}`).toBeGreaterThanOrEqual(labelBottom);
    }
  });

  it('duplicates of one effect in one place spread apart instead of stacking into a blob', () => {
    expect(spreadOffset(0)).toEqual([0, 0]);
    const a = spreadOffset(1), b = spreadOffset(2);
    expect(Math.hypot(...a)).toBeGreaterThanOrEqual(5);
    expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(5);
  });
});
