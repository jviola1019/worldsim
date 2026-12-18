// Style pass layer 2, fix round 1 (review focus 3): the close tier refreshes an era-group change every frame, not only at the
// yearly check. A nation that changes era group marks its baked close chunks dirty at once; a change inside one era group
// re-plans nothing. Runs in node with stub canvases (as closeLayer.test.ts does).
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { CloseLayer } from '../../src/rendering/closeLayer';
import type { Atlas } from '../../src/rendering/atlas';
import { B } from '../../src/civilizations/buildingTypes';
import { BLDF } from '../../src/world/tilemap';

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

describe('close era refresh draws the new group (fix round 1, I2)', () => {
  /** A spy atlas: records every building draw and get with the era group it was given. */
  function spyAtlas(calls: { id: string; group: unknown }[]): Atlas {
    const spr = { canvas: {}, w: 8, h: 8, frames: 1, ax: 4, ay: 7, fps: 4, fw: 1, fh: 1, team: true };
    return {
      has: () => true,
      get: (id: string, _t?: string, _m?: boolean, group?: unknown) => { calls.push({ id, group }); return spr; },
      draw: (_ctx: unknown, id: string, _x: number, _y: number, _f?: number, _t?: string, _fl?: boolean, _m?: boolean, _s?: number, group?: unknown) => { calls.push({ id, group }); },
    } as unknown as Atlas;
  }

  it('a chunk re-baked after its nation changes era group draws its buildings with the new group, not the old one', () => {
    const sim = makeSim('close-era-draws', 64);
    const m = sim.w.map;
    const civ = [...sim.w.civs.values()][0];
    civ.era = 1; // wild
    m.owner[0] = civ.id;
    m.bld[0] = B.HOUSE; // a plain building (no settlement, so not a city block): drawn through the hand or stamp path
    m.bldFlags[0] = (m.bldFlags[0] & ~BLDF.TIER_MASK) | 3;
    const calls: { id: string; group: unknown }[] = [];
    const layer = new CloseLayer(sim, spyAtlas(calls), () => 'bld.HOUSE.3', stubCanvas);
    layer.refresh([0], 1);
    const before = calls.filter((c) => c.id.startsWith('bld'));
    expect(before.length).toBeGreaterThan(0); // the first bake draws buildings (their group is checked after the rebake)
    calls.length = 0;
    civ.era = 7; // industrial: a new era group
    layer.eraCheck();
    expect(layer.dirty[0]).toBe(1);
    layer.refresh([0], 2); // the rebake
    const after = calls.filter((c) => c.id.startsWith('bld'));
    expect(after.length).toBeGreaterThan(0);
    expect(after.map((c) => c.group)).toEqual(after.map(() => 'industrial'));
  });
});
