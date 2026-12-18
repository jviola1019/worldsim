// Style pass layer 2 (review focus 3): a baked mid chunk is marked for a rebuild when a nation changes era group, and is not
// when no nation changes era group. The canvas-free parts run in node with a stub document and a stub atlas.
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

describe('mid chunk era rebuild (layer 2, review focus 3)', () => {
  it('marks a baked mid chunk dirty when a tile owner changes era group, and not when no nation changes era', () => {
    const g = globalThis as unknown as { document?: unknown };
    const saved = g.document;
    g.document = { createElement: () => stubCanvas() };
    try {
      const sim = makeSim('terrain-era', 64);
      const m = sim.w.map;
      const layer = new TerrainLayer(sim, noAtlas, {});
      const k = 0; // the first 16x16 chunk, baked (a stub canvas stands in for its bake)
      layer.chunks[k] = stubCanvas();
      const priv = layer as unknown as { eraSig: Uint32Array; eraSignature(k: number): number };
      priv.eraSig[k] = priv.eraSignature(k);
      layer.refresh([], 0); // the first era stamp
      layer.dirty[k] = 0;

      // no nation changes era group: nothing is marked
      layer.refresh([], 0);
      expect(layer.dirty[k]).toBe(0);

      // a nation's tile enters the industrial group: the baked chunk is marked
      const civ = [...sim.w.civs.values()][0];
      civ.era = 1;
      layer.refresh([], 0);
      layer.dirty[k] = 0;
      m.owner[0] = civ.id;
      civ.era = 7;
      layer.refresh([], 0);
      expect(layer.dirty[k]).toBe(1);

      // the same era again: no rebuild
      layer.dirty[k] = 0;
      layer.refresh([], 0);
      expect(layer.dirty[k]).toBe(0);
    } finally {
      g.document = saved;
    }
  });
});
