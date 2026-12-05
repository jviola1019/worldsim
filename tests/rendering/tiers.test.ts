/**
 * Round 11 Foundations, Task 4: zoom tiers with hysteresis, the timed close fade, and the far tier's reachability.
 */
import { describe, it, expect } from 'vitest';
import { FAR_ENTER, FAR_LEAVE, CLOSE_ENTER, CLOSE_LEAVE, FADE_MS, nextTier, stepFade, type Tier } from '../../src/rendering/tiers';
import { Camera, TILE } from '../../src/rendering/camera';

/** Run a sequence of tile sizes through nextTier, from a start tier; returns the tier after each step. */
function run(start: Tier, sizes: number[]): Tier[] {
  const out: Tier[] = [];
  let t = start;
  for (const px of sizes) out.push((t = nextTier(t, px)));
  return out;
}

describe('tier thresholds', () => {
  it('mid→far only below 2.4, far→mid only above 2.8', () => {
    expect(FAR_ENTER).toBe(2.4);
    expect(FAR_LEAVE).toBe(2.8);
    expect(nextTier('mid', 2.41)).toBe('mid');
    expect(nextTier('mid', 2.39)).toBe('far');
    expect(nextTier('far', 2.8)).toBe('far');
    expect(nextTier('far', 2.81)).toBe('mid');
  });
  it('mid→close at 22, close→mid below 18', () => {
    expect(CLOSE_ENTER).toBe(22);
    expect(CLOSE_LEAVE).toBe(18);
    expect(nextTier('mid', 21.9)).toBe('mid');
    expect(nextTier('mid', 22)).toBe('close');
    expect(nextTier('close', 18)).toBe('close');
    expect(nextTier('close', 17.9)).toBe('mid');
  });
  it('sweeping 1→100→1 in 0.1 steps changes tier exactly 4 times', () => {
    const up = Array.from({ length: 991 }, (_, i) => 1 + i / 10);
    const down = [...up].reverse();
    const seq = run('far', [...up, ...down]);
    let changes = 0;
    let prev: Tier = 'far';
    for (const t of seq) { if (t !== prev) changes++; prev = t; }
    expect(changes).toBe(4);
  });
  it('wobbling ±0.15 around 2.6 (mid) and ±0.3 around 20 (close) never changes tier after the first crossing', () => {
    // inside the bands: 2.45..2.75 stays between 2.4 and 2.8; 19.7..20.3 stays between 18 and 22
    const midWobble = Array.from({ length: 40 }, (_, i) => (i % 2 ? 2.75 : 2.45));
    expect(new Set(run('mid', midWobble))).toEqual(new Set(['mid']));
    const closeWobble = Array.from({ length: 40 }, (_, i) => (i % 2 ? 20.3 : 19.7));
    expect(new Set(run('close', closeWobble))).toEqual(new Set(['close']));
    // and the 20 band from mid never enters close (it needs 22)
    expect(new Set(run('mid', closeWobble))).toEqual(new Set(['mid']));
  });
  it('a jump from far straight to close works', () => {
    expect(nextTier('far', 40)).toBe('close');
  });
});

describe('stepFade', () => {
  it('reaches 1 after 150 ms and is instant under reduce motion', () => {
    expect(FADE_MS).toBe(150);
    let a = 0;
    for (let i = 0; i < 2; i++) a = stepFade(a, 1, 50, false);
    expect(a).toBeLessThan(1);
    a = stepFade(a, 1, 50, false);
    expect(a).toBe(1);
    expect(stepFade(0, 1, 0, true)).toBe(1);
    expect(stepFade(1, 0, 0, true)).toBe(0);
  });
  it('fades out linearly and stays within 0..1', () => {
    expect(stepFade(1, 0, 75, false)).toBeCloseTo(0.5, 10);
    expect(stepFade(0.1, 0, 1000, false)).toBe(0);
  });
});

describe('camera minimum zoom keeps the far tier reachable', () => {
  it('after fitWorld on a 128² map in a 1280×800 view, the minimum is below the far threshold', () => {
    const cam = new Camera();
    cam.resize(1280, 800);
    cam.fitWorld(128, 128);
    expect(cam.minZoom * TILE).toBeLessThan(FAR_ENTER);
  });
});
