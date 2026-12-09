/**
 * Round 11 Task 12: the pinned behaviour of the per-pass cuts. Auto and High must stay as they were; the Low-only
 * thinning is the only change. A recording stub stands in for the canvas (node has no DOM).
 */
import { describe, it, expect } from 'vitest';
import { Camera } from '../../src/rendering/camera';
import { GroundLayer } from '../../src/rendering/layers/ground';
import { OverlayPass } from '../../src/rendering/layers/overlay';
import { sweepSize } from '../../src/rendering/overlays';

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

