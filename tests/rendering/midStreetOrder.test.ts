// Style pass layer 2, fix round 1 (review focus 4): the mid decor stamp is drawn BEFORE the street pass, so a street always
// paints over a neighbour's crown that reaches into its tile. Pixels need a real canvas, so this checks the draw order
// of a recording context: the stamp's drawImage comes before every street fillRect on the same chunk canvas.
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { TerrainLayer } from '../../src/rendering/terrainLayer';
import { streetColor, streetFor } from '../../src/rendering/cityBlocks';
import type { Atlas } from '../../src/rendering/atlas';

interface Call { owner: object; name: string; args: unknown[]; fill: string }

/** A canvas whose every method call is recorded with the canvas it belongs to and the fillStyle at the time. */
function recordingCanvas(calls: Call[]): HTMLCanvasElement {
  const canvas = { width: 0, height: 0 } as unknown as HTMLCanvasElement;
  const state = { fillStyle: '' };
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get: (t, p) => {
      if (p === 'createImageData') return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      if (p === 'fillStyle') return state.fillStyle;
      if (p in t) return t[p as string];
      return (...args: unknown[]) => { calls.push({ owner: canvas, name: String(p), args, fill: state.fillStyle }); };
    },
    set: (t, p, v) => { if (p === 'fillStyle') state.fillStyle = String(v); else t[p as string] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  (canvas as unknown as { getContext: () => CanvasRenderingContext2D }).getContext = () => ctx;
  return canvas;
}
const noAtlas = { get: () => undefined, draw: () => undefined, buildingId: () => undefined } as unknown as Atlas;

describe('mid decor stamp is drawn before the streets (layer 2, fix round 1, review focus 4)', () => {
  it('a street paints over an overhanging crown: the stamp drawImage precedes every street fillRect of its chunk', () => {
    const g = globalThis as unknown as { document?: unknown };
    const saved = g.document;
    const calls: Call[] = [];
    g.document = { createElement: () => recordingCanvas(calls) };
    try {
      const sim = makeSim('mid-street-order', 96, (c) => { c.settings.startEra = 6; });
      const m = sim.w.map;
      // a north-south street down column x = 20 (tier 1), so decor on the neighbouring columns can reach into it
      for (let y = 0; y < m.h; y++) m.setRoad(y * m.w + 20, 1);
      const layer = new TerrainLayer(sim, noAtlas, {});
      const cx = Math.ceil(m.w / 16);
      // the first chunk in the street's column that carries mid decor (its stamp exists after the bake)
      let k = -1;
      for (let row = 0; row < Math.ceil(m.h / 16) && k < 0; row++) {
        const c = row * cx + 1;
        layer.refresh([c], 1);
        if ((layer as unknown as { decorStamps: Map<number, unknown> }).decorStamps.has(c)) k = c;
      }
      expect(k).toBeGreaterThanOrEqual(0);

      calls.length = 0;
      layer.dirty[k] = 1;
      layer.refresh([k], 1);
      const chunk = layer.chunks[k];
      const stamp = (layer as unknown as { decorStamps: Map<number, { canvas: object }> }).decorStamps.get(k)!.canvas;
      const onChunk = calls.filter((c) => c.owner === chunk);
      const stampAt = onChunk.findIndex((c) => c.name === 'drawImage' && c.args[0] === stamp);
      const streetAt = onChunk.findIndex((c) => c.name === 'fillRect' && c.fill === streetColor(streetFor(1, 2).surface));
      expect(streetAt).toBeGreaterThanOrEqual(0);
      expect(stampAt).toBeGreaterThanOrEqual(0);
      expect(stampAt).toBeLessThan(streetAt);
    } finally {
      g.document = saved;
    }
  });
});
