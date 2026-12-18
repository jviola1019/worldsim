// Style pass layer 2 (microbench fix, step 3): a mid chunk's decor is stamped once into a cached canvas. A bake whose
// decor list is unchanged reuses the stamp (one drawImage) instead of rendering it again. Runs in node with stub canvases.
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { TerrainLayer } from '../../src/rendering/terrainLayer';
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
const noAtlas = { get: () => undefined, draw: () => undefined, has: () => false } as unknown as Atlas;

describe('mid decor stamp (layer 2, step 3)', () => {
  it('renders a chunk stamp once, and a re-bake with an unchanged decor list reuses it', () => {
    const g = globalThis as unknown as { document?: unknown };
    const saved = g.document;
    g.document = { createElement: () => stubCanvas() };
    try {
      const sim = makeSim('mid-decor-stamp', 96, (c) => { c.settings.startEra = 6; });
      const layer = new TerrainLayer(sim, noAtlas, {});
      // the first chunk that carries mid decor (the seeded era 6 world has some; the test needs one)
      let k = -1;
      for (let c = 0; c < layer.chunks.length && k < 0; c++) {
        layer.refresh([c], 1);
        if (layer.midStampRenders > 0) k = c;
      }
      expect(k).toBeGreaterThanOrEqual(0);

      const before = layer.midStampRenders;
      layer.dirty[k] = 1; // a re-bake with the same decor (for example a building elsewhere in the chunk changed)
      layer.refresh([k], 1);
      expect(layer.midStampRenders).toBe(before);
    } finally {
      g.document = saved;
    }
  });
});
