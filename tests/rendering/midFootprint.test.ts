// Style pass layer 2, fix round 2 (review focus 4, seams): a mid decor sprite never covers a blocked tile (a street, lot,
// quay, water, building or vent), on its own tile or across a chunk edge. The test bakes a lower chunk whose top row sits
// under a street row in the chunk above, records every nature sprite the bake draws, and checks each sprite's footprint
// (body plus cast: left = x - ax, top = y - (h - 1), size w × h, in chunk pixels) against the blocked tiles of the map.
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { TerrainLayer, PAD } from '../../src/rendering/terrainLayer';
import { NAT_DIMS } from '../../src/rendering/art/nature';
import { TILE } from '../../src/rendering/camera';
import { CHUNK } from '../../src/sim/context';
import { decorBlocked } from '../../src/rendering/closeLayer';
import type { Atlas } from '../../src/rendering/atlas';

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

describe('mid decor footprint never covers a blocked tile (layer 2, fix round 2, review focus 4 seams)', () => {
  it('a decor sprite on a chunk-top row does not cover the street row above it', () => {
    const g = globalThis as unknown as { document?: unknown };
    const saved = g.document;
    g.document = { createElement: () => stubCanvas() };
    const draws: { id: string; x: number; y: number }[] = [];
    const atlas = {
      get: () => undefined,
      buildingId: () => undefined,
      draw: (_ctx: unknown, id: string, x: number, y: number) => { draws.push({ id, x, y }); },
    } as unknown as Atlas;
    try {
      const sim = makeSim('mid-footprint-seam', 96, (c) => { c.settings.startEra = 6; });
      const m = sim.w.map;
      // a street row on the last tile row of chunk row 0 (y = 15), across the whole map: the chunk row 1 below it starts at y = 16
      const streetY = CHUNK - 1;
      for (let x = 0; x < m.w; x++) m.setRoad(streetY * m.w + x, 1);
      const cx = Math.ceil(m.w / CHUNK);
      const k = 1 * cx + 2; // chunk row 1, chunk column 2: its top row sits under the street
      const layer = new TerrainLayer(sim, atlas, {});
      layer.refresh([k], 1);

      const nat = draws.filter((d) => d.id.startsWith('nat.'));
      expect(nat.length).toBeGreaterThan(0); // the seam chunk carries decor (otherwise the test checks nothing)

      const x0 = (k % cx) * CHUNK, y0 = Math.floor(k / cx) * CHUNK;
      const bad: string[] = [];
      for (const d of nat) {
        const dim = NAT_DIMS[d.id];
        // the sprite's pixels: left = x - ax, top = y - (h - 1); its tiles in chunk-local cells (rows shifted by PAD)
        const left = Math.round(d.x) - dim.ax, top = Math.round(d.y) - (dim.h - 1);
        const cellX0 = Math.floor(left / TILE), cellX1 = Math.floor((left + dim.w - 1) / TILE);
        const cellY0 = Math.floor((top - PAD) / TILE), cellY1 = Math.floor((top + dim.h - 1 - PAD) / TILE);
        for (let cy = cellY0; cy <= cellY1; cy++)
          for (let cx2 = cellX0; cx2 <= cellX1; cx2++) {
            const gx = x0 + cx2, gy = y0 + cy;
            if (gx < 0 || gy < 0 || gx >= m.w || gy >= m.h) continue;
            const i = gy * m.w + gx;
            // every covered tile must be unblocked (a decor's own tile is unblocked by construction)
            if (decorBlocked(m, i)) bad.push(`${d.id} at chunk px (${d.x},${d.y}) covers blocked tile (${gx},${gy})`);
          }
      }
      expect(bad).toEqual([]);
    } finally {
      g.document = saved;
    }
  });
});
