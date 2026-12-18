// Style pass layer 2, fix round 1 (review focus 3): the close tier refreshes an era-group change every frame, not only at the
// yearly check. A nation that changes era group marks its baked close chunks dirty at once; a change inside one era group
// re-plans nothing. Runs in node with stub canvases (as closeLayer.test.ts does).
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { CloseLayer } from '../../src/rendering/closeLayer';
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
const noAtlas = { get: () => undefined, draw: () => undefined } as unknown as Atlas;

describe('close era refresh (layer 2, fix round 1, review focus 3)', () => {
  it('a nation that changes era group marks its baked close chunk dirty before the next year', () => {
    const sim = makeSim('close-era-refresh', 64);
    const m = sim.w.map;
    const civ = [...sim.w.civs.values()][0];
    civ.era = 1; // wild
    m.owner[0] = civ.id; // the first tile (in close chunk 0) is the nation's
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1); // bake close chunk 0 under the wild look
    expect(layer.dirty[0]).toBe(0);
    civ.era = 7; // industrial: a new era group, in the same sim year
    layer.eraCheck();
    expect(layer.dirty[0]).toBe(1);
  });

  it('a change inside one era group re-plans no chunk', () => {
    const sim = makeSim('close-era-same-group', 64);
    const m = sim.w.map;
    const civ = [...sim.w.civs.values()][0];
    civ.era = 7; // industrial
    m.owner[0] = civ.id;
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1);
    layer.eraCheck(); // the first check records the stamp
    const replans = layer.eraReplans;
    civ.era = 8; // still industrial: no group changed
    layer.eraCheck();
    expect(layer.eraReplans).toBe(replans);
    expect(layer.dirty[0]).toBe(0);
  });
});
