/**
 * Round 11 Task 12: the pinned behaviour of the per-pass cuts. Auto and High must stay as they were; the Low-only
 * thinning is the only change. A recording stub stands in for the canvas (node has no DOM).
 */
import { describe, it, expect } from 'vitest';
import { Camera } from '../../src/rendering/camera';
import { GroundLayer } from '../../src/rendering/layers/ground';
import { OverlayPass } from '../../src/rendering/layers/overlay';
import { sweepSize } from '../../src/rendering/overlays';
import { CloseLayer, LOW_REBAKE_MS, rebakeAllowed } from '../../src/rendering/closeLayer';
import { makeSim } from '../helpers';
import { TerrainLayer } from '../../src/rendering/terrainLayer';
import { CanvasSink } from '../../src/rendering/layers/sink';

const map = { w: 64, h: 64 };

/** The layers draw through a DrawSink: the fake ctx is wrapped in the Canvas sink (the atlas is unused by images). */
const sinkOf = (ctx: any) => new CanvasSink(ctx, {} as any);
const fake = () => ({ drawImage: () => {} });

/** The ground pass over a 400x800 view at mid zoom; returns the bake budget of each refresh call. */
function groundBudgets(quality: 'low' | 'high'): number[] {
  const budgets: number[] = [];
  const terrain = {
    get: () => null,
    touch: () => {},
    updateOverview: () => 0,
    overview: { width: 0 },
    refresh: (_wanted: number[], budget: number) => budgets.push(budget),
  };
  const sim = { w: { map } };
  const ground = new GroundLayer(sim as any, {} as any, terrain as any, { readyForMapChunk: () => false } as any);
  const cam = new Camera();
  cam.resize(400, 800);
  cam.zoom = 1;
  const ctx = { drawImage: () => {} };
  ground.draw(sinkOf(ctx), { cam, tier: 'mid', tilePx: 8, closeAlpha: 0, quality } as any);
  return budgets;
}

describe('ground pass: Low bakes one terrain chunk a frame (High keeps four)', () => {
  it('High: a refresh budget of 4', () => {
    expect(groundBudgets('high')).toEqual([4]);
  });

  it('Low: a refresh budget of 1', () => {
    expect(groundBudgets('low')).toEqual([1]);
  });
});

describe('overlay pass: the rolling sweep', () => {
  it('High keeps the old sweep sizes: a quarter of the zones for live modes, a sixteenth for tile modes', () => {
    for (let n = 0; n <= 200; n++) {
      expect(sweepSize(n, true, 'high')).toBe(Math.ceil(n / 4));
      expect(sweepSize(n, false, 'high')).toBe(Math.ceil(n / 16));
    }
  });

  it('Low sweeps a quarter of that', () => {
    expect(sweepSize(64, true, 'low')).toBe(4);
    expect(sweepSize(64, false, 'low')).toBe(1);
    expect(sweepSize(0, true, 'low')).toBe(0);
  });

  it('the overlay pass hands its quality to the overlay update', () => {
    const quals: string[] = [];
    const overlay = { mode: 'political', canvas: {}, update: (_f: boolean, q: string) => quals.push(q) };
    const pass = new OverlayPass({ w: { map } } as any, overlay as any);
    const ctx = { drawImage: () => {} };
    pass.draw(sinkOf(ctx), ctx as any, { dt: 1, quality: 'low', cam: midCam() } as any);
    expect(quals).toEqual(['low']);
  });
});

/** A 400x800 view centred on tile (8, 8) of the 64x64 map at 8 px per tile: tiles 0..33 x 0..58 are on screen. */
function midCam(): Camera {
  const cam = new Camera();
  cam.resize(400, 800);
  cam.zoom = 1;
  cam.x = 64; cam.y = 64;
  return cam;
}

describe('overlay pass: only zones in view (plus one chunk) are repainted (2026-12-10 frame budget)', () => {
  it('hands the update a view test: true near the view, false far outside it', () => {
    let inView: ((k: number) => boolean) | undefined;
    const overlay = { mode: 'political', canvas: {}, update: (_f: boolean, _q: string, v?: (k: number) => boolean) => { inView = v; } };
    const sim = { w: { map }, chunksX: 4, chunksY: 4 }; // 64 / CHUNK 16
    new OverlayPass(sim as any, overlay as any).draw(sinkOf(fake()), fake() as any, { dt: 1, quality: 'high', cam: midCam(), tier: 'close' } as any);
    expect(inView).toBeTypeOf('function');
    const zoom = (k: number) => inView!(k);
    expect(zoom(0)).toBe(true); // the chunk under the view
    expect(zoom(1 * 4 + 1)).toBe(true);
    expect(zoom(3)).toBe(true); // x 48..63: one chunk past the view's right edge (tile 33 is in chunk 2)
    expect(zoom(3 * 4 + 3)).toBe(true);
  });
  it('at close zoom far chunks are out of view', () => {
    let inView: ((k: number) => boolean) | undefined;
    const overlay = { mode: 'political', canvas: {}, update: (_f: boolean, _q: string, v?: (k: number) => boolean) => { inView = v; } };
    const big = { w: 256, h: 256 };
    const cam = new Camera(); cam.resize(400, 800); cam.zoom = 5; cam.x = 8 * 8; cam.y = 8 * 8; // 40 px per tile, top-left corner
    new OverlayPass({ w: { map: big }, chunksX: 16, chunksY: 16 } as any, overlay as any).draw(sinkOf(fake()), fake() as any, { dt: 1, quality: 'high', cam, tier: 'close' } as any);
    expect(inView!(0)).toBe(true);
    expect(inView!(15)).toBe(false); // top-right chunk
    expect(inView!(15 * 16 + 15)).toBe(false); // bottom-right chunk
  });
});

describe('ground pass: Low rebakes an already-baked dirty terrain chunk at most once per 2 s (2026-12-10)', () => {
  /** A TerrainLayer without a DOM: drawChunk records the chunk and gives it a canvas. */
  function layer() {
    const baked: number[] = [];
    const t = Object.create(TerrainLayer.prototype) as TerrainLayer;
    // refresh reads the nations (the era stamp) and the towns (their size); a real TerrainLayer always has a sim
    Object.assign(t, { sim: { w: { civs: new Map(), settlements: new Map() } }, chunks: new Array(4).fill(null), dirty: new Uint8Array(4).fill(1), bakedAt: new Float64Array(4) });
    (t as any).drawChunk = (k: number) => { baked.push(k); t.chunks[k] = {} as HTMLCanvasElement; };
    return { t, baked };
  }
  it('Low: a baked dirty chunk waits 2 s, a never-baked chunk bakes at once', () => {
    const { t, baked } = layer();
    t.refresh([0, 1], 4, 'low', 10_000);
    expect(baked).toEqual([0, 1]);
    t.dirty[0] = 1;
    t.refresh([0, 1, 2], 4, 'low', 10_000 + LOW_REBAKE_MS - 1);
    expect(baked).toEqual([0, 1, 2]); // 0 waits; 2 was never baked
    t.refresh([0], 4, 'low', 10_000 + LOW_REBAKE_MS);
    expect(baked).toEqual([0, 1, 2, 0]);
  });
  it('a waiting chunk does not use up the budget', () => {
    const { t, baked } = layer();
    t.refresh([0], 1, 'low', 5_000);
    t.dirty[0] = 1;
    t.refresh([0, 1], 1, 'low', 5_001);
    expect(baked).toEqual([0, 1]);
  });
  it('High never waits', () => {
    const { t, baked } = layer();
    t.refresh([0], 4, 'high', 10_000);
    t.dirty[0] = 1;
    t.refresh([0], 4, 'high', 10_001);
    expect(baked).toEqual([0, 0]);
  });
});

describe('close pass: Low rebakes an already-baked dirty chunk at most once per 2 s (Task 12 fix round 1)', () => {
  const stubCanvas = (): HTMLCanvasElement => {
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, p) => {
        if (p === 'createImageData') return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
        if (p in t) return t[p as string];
        return () => undefined;
      },
      set: (t, p, v) => { t[p as string] = v; return true; },
    }) as unknown as CanvasRenderingContext2D;
    return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
  };
  const noAtlas = { get: () => undefined, draw: () => undefined } as any;

  it('the pure rule: Low waits 2000 ms after the last bake, High never waits, a time that went back is allowed', () => {
    expect(LOW_REBAKE_MS).toBe(2000);
    expect(rebakeAllowed('low', 1999, 0)).toBe(false);
    expect(rebakeAllowed('low', 2000, 0)).toBe(true);
    expect(rebakeAllowed('low', 100, 5000)).toBe(true);
    expect(rebakeAllowed('high', 1, 0)).toBe(true);
  });

  it('a baked dirty chunk at Low is skipped inside the 2 s window and rebaked after it', () => {
    const layer = new CloseLayer(makeSim('throttle-low', 64), noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1, 'low', 0);
    expect(layer.redraws).toBe(1);
    layer.dirty[0] = 1;
    layer.refresh([0], 1, 'low', 1000);
    expect(layer.redraws).toBe(1);
    expect(layer.dirty[0]).toBe(1); // still owed a rebake; it keeps its last bake meanwhile
    expect(layer.ready(0)).toBe(true);
    layer.refresh([0], 1, 'low', 2000);
    expect(layer.redraws).toBe(2);
    expect(layer.dirty[0]).toBe(0);
  });

  it('a never-baked chunk at Low is baked at once, whatever the last bake time of others', () => {
    const layer = new CloseLayer(makeSim('throttle-new', 64), noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1, 'low', 0);
    layer.refresh([1], 1, 'low', 100);
    expect(layer.ready(1)).toBe(true);
    expect(layer.redraws).toBe(2);
  });

  it('High rebakes a dirty chunk every time, with no wait', () => {
    const layer = new CloseLayer(makeSim('throttle-high', 64), noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1, 'high', 0);
    layer.dirty[0] = 1;
    layer.refresh([0], 1, 'high', 1);
    expect(layer.redraws).toBe(2);
  });
});

describe('overlay pass: repaints spread over frames (2026-12-10 frame budget)', () => {
  type Call = { sweepDue: boolean; limit: number };
  function run(quality: 'low' | 'high', frames: number, dt: number): Call[] {
    const calls: Call[] = [];
    const overlay = { mode: 'political', canvas: {}, update: (_f: boolean, _q: string, _v: unknown, sweepDue: boolean, limit: number) => { calls.push({ sweepDue, limit }); } };
    const pass = new OverlayPass({ w: { map }, chunksX: 4, chunksY: 4 } as any, overlay as any);
    for (let k = 0; k < frames; k++) pass.draw(sinkOf(fake()), fake() as any, { dt, quality, cam: midCam(), tier: 'mid' } as any);
    return calls;
  }
  it('updates every frame with a zone limit (Low 3, High 8); the safety sweep stays on the 0.4 s timer', () => {
    const low = run('low', 10, 0.2);
    expect(low.length).toBe(10);
    expect(low.every((c) => c.limit === OverlayPass.zoneLimit('low'))).toBe(true);
    expect(OverlayPass.zoneLimit('low')).toBe(3);
    expect(OverlayPass.zoneLimit('high')).toBe(8);
    expect(low.filter((c) => c.sweepDue).length).toBe(5); // frames 0, 2, 4, 6 and 8 (dt 0.2, timer 0.4)
  });
});
