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

const map = { w: 64, h: 64 };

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
  ground.draw(ctx as any, { cam, tier: 'mid', tilePx: 8, closeAlpha: 0, quality } as any);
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
    pass.draw(ctx as any, { dt: 1, quality: 'low' } as any);
    expect(quals).toEqual(['low']);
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
