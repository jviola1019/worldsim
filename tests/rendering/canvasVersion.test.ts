/**
 * Canvas versions and dirty rects (the WebGL composite re-uploads only what changed). The bake sites run in node
 * with the same canvas stub as closeLayer.test.ts.
 */
import { describe, it, expect, vi } from 'vitest';
import { makeSim } from '../helpers';
import { T } from '../../src/world/terrain';
import type { Atlas } from '../../src/rendering/atlas';
import { CloseLayer } from '../../src/rendering/closeLayer';
import { TerrainLayer } from '../../src/rendering/terrainLayer';
import { OverlayLayer, SCALE } from '../../src/rendering/overlays';
import { ChunkSweep, chunkRect, OVERVIEW_GROW, OVERLAY_GROW } from '../../src/rendering/pixelCache';
import { markPainted, takeDirty, versionOf } from '../../src/rendering/gl/canvasVersion';

/** A 2D context stub: every drawing call is a no-op; createImageData returns a real buffer. */
function stubContext(): CanvasRenderingContext2D {
  const target: Record<string, unknown> = {};
  return new Proxy(target, {
    get: (t, p) => {
      if (p === 'createImageData') return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      if (p in t) return t[p as string];
      return () => undefined;
    },
    set: (t, p, v) => { t[p as string] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
}
const stubCanvas = (): HTMLCanvasElement => {
  const ctx = stubContext();
  return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
};
const noAtlas = { get: () => undefined, draw: () => undefined } as unknown as Atlas;

describe('marks and takes', () => {
  it('two rect marks union to their bounding box', () => {
    const c = stubCanvas();
    markPainted(c, { x: 2, y: 3, w: 4, h: 2 });
    markPainted(c, { x: 10, y: 1, w: 2, h: 5 });
    expect(takeDirty(c)).toEqual({ x: 2, y: 1, w: 10, h: 5 });
  });

  it('a rect mark then a whole-canvas mark gives all', () => {
    const c = stubCanvas();
    markPainted(c, { x: 0, y: 0, w: 1, h: 1 });
    markPainted(c);
    expect(takeDirty(c)).toBe('all');
  });

  it('takeDirty clears the marks and returns null when nothing is marked', () => {
    const c = stubCanvas();
    expect(takeDirty(c)).toBeNull();
    markPainted(c, { x: 1, y: 1, w: 1, h: 1 });
    takeDirty(c);
    expect(takeDirty(c)).toBeNull();
  });

  it('versionOf is 0 for a never-marked canvas and rises on each mark', () => {
    const c = stubCanvas();
    expect(versionOf(c)).toBe(0);
    markPainted(c, { x: 0, y: 0, w: 1, h: 1 });
    const v1 = versionOf(c);
    markPainted(c);
    expect(versionOf(c)).toBeGreaterThan(v1);
    expect(v1).toBeGreaterThan(0);
  });
});

describe('bake sites', () => {
  it('baking a close chunk raises that chunk canvas version and leaves the others at 0', () => {
    const sim = makeSim('canvas-version-close', 64);
    sim.w.map.terrain.fill(T.GRASS);
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1);
    const c0 = layer.get(0)!;
    expect(versionOf(c0)).toBeGreaterThan(0);
    expect(takeDirty(c0)).toBe('all');
    expect(layer.get(1)).toBeNull();
  });

  it('a terrain chunk bake raises that chunk canvas version, and a re-bake raises it again', () => {
    vi.stubGlobal('document', { createElement: () => stubCanvas() }); // TerrainLayer creates its canvases with document
    try {
      const sim = makeSim('canvas-version-terrain', 64);
      sim.w.map.terrain.fill(T.GRASS);
      const layer = new TerrainLayer(sim, noAtlas);
      layer.refresh([0], 1);
      const c0 = layer.get(0)!;
      const v1 = versionOf(c0);
      expect(v1).toBeGreaterThan(0);
      expect(layer.get(1)).toBeNull();
      layer.markDirty(0);
      layer.refresh([0], 1);
      expect(versionOf(c0)).toBeGreaterThan(v1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('an overview update marks the rect of each repainted chunk inside the overview canvas', () => {
    const sim = makeSim('canvas-version-overview', 64);
    sim.w.map.terrain.fill(T.GRASS);
    const m = sim.w.map;
    const layer = Object.create(TerrainLayer.prototype) as TerrainLayer;
    const cx = Math.ceil(m.w / 16);
    const cy = Math.ceil(m.h / 16);
    const zones = new ChunkSweep(cx * cy);
    Object.assign(layer, {
      sim,
      overview: stubCanvas(),
      overviewData: stubContext().createImageData(m.w, m.h),
      overviewDirty: true,
      overviewZones: zones,
      overviewRepaints: 0,
    });
    zones.mark(0);
    expect(layer.updateOverview()).toBeGreaterThan(0); // the sweep may repaint more chunks than the marked one
    const r = chunkRect(m, 0, OVERVIEW_GROW);
    const d = takeDirty(layer.overview);
    expect(d).not.toBe('all');
    expect(d).not.toBeNull();
    const rect = d as { x: number; y: number; w: number; h: number };
    expect(rect.x).toBeLessThanOrEqual(r.x0);
    expect(rect.y).toBeLessThanOrEqual(r.y0);
    expect(rect.x + rect.w).toBeGreaterThanOrEqual(r.x1);
    expect(rect.y + rect.h).toBeGreaterThanOrEqual(r.y1);
    expect(rect.x + rect.w).toBeLessThanOrEqual(m.w);
    expect(rect.y + rect.h).toBeLessThanOrEqual(m.h);
  });

  it('the nation tint is lighter in the close view (13 %), where the thin solid line of borders.ts replaces the wide one', () => {
    const sim = makeSim('canvas-version-overlay', 64);
    const m = sim.w.map;
    const civ = [...sim.w.civs.values()][0];
    m.owner.fill(0); m.terrain.fill(T.GRASS); // land all round: along the open sea there is no line
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) m.owner[y * m.w + x] = civ.id;
    const img = stubContext().createImageData(m.w * SCALE, m.h * SCALE);
    const layer = Object.assign(Object.create(OverlayLayer.prototype), { sim, canvas: stubCanvas(), img, mode: 'political', zones: new ChunkSweep(sim.chunksX * sim.chunksY), shownMode: null, shownFocus: -1, shownClose: false, focusCiv: 0, stamp: -1, repaints: 0 }) as OverlayLayer;
    const alpha = (x: number, y: number) => img.data[(y * m.w * SCALE + x) * 4 + 3];
    const inside = 2 * SCALE + 1, edge = 5 * SCALE - 1;
    layer.update(false, 'high', () => true, false, 8, false);
    expect([alpha(inside, inside), alpha(edge, inside)]).toEqual([85, 235]);
    while (layer.update(false, 'high', () => true, false, 8, true)); // entering the close view repaints a few zones a frame
    expect([alpha(inside, inside), alpha(edge, inside)]).toEqual([34, 34]);
    expect(layer.hasBorders).toBe(true); // OverlayPass draws the line now, in the nation's own colour
    expect(layer.lineColor(2 * m.w + 4)).toBe(`rgb(${[1, 3, 5].map((k) => parseInt(civ.color.slice(k, k + 2), 16))})`);
    const n = layer.repaints;
    layer.update(false, 'high', () => true, false, 8, true);
    expect(layer.repaints).toBe(n); // settled: no more repaints
    while (layer.update(false, 'high', () => true, false, 8, false));
    expect([alpha(inside, inside), alpha(edge, inside)]).toEqual([85, 235]); // and back out the wide line returns
  });

  it('a zone repaint marks its rect in overlay-scale pixels (the same numbers as putImageData)', () => {
    const sim = makeSim('canvas-version-overlay', 64);
    sim.w.map.terrain.fill(T.GRASS);
    const m = sim.w.map;
    const layer = Object.create(OverlayLayer.prototype) as OverlayLayer;
    const cx = sim.chunksX;
    const cy = sim.chunksY;
    Object.assign(layer, {
      sim,
      canvas: stubCanvas(),
      img: stubContext().createImageData(m.w * SCALE, m.h * SCALE),
      mode: 'terrain',
      zones: new ChunkSweep(cx * cy),
    });
    (layer as unknown as { render: (ks: number[]) => void }).render([0]);
    const r = chunkRect(m, 0, OVERLAY_GROW);
    expect(takeDirty(layer.canvas)).toEqual({
      x: r.x0 * SCALE, y: r.y0 * SCALE, w: (r.x1 - r.x0) * SCALE, h: (r.y1 - r.y0) * SCALE,
    });
  });
});
