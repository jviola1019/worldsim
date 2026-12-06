/**
 * Round 11 Foundations, Task 8: city silhouettes at the far tier. Band thresholds, widening rects, era height,
 * integer placement, and the cache (same array for the same band and era).
 */
import { describe, it, expect } from 'vitest';
import { silhouetteBand, silhouetteRects, drawSilhouette } from '../../src/rendering/silhouette';

const extent = (rs: readonly { x: number; w: number }[]) => Math.max(...rs.map((r) => r.x + r.w)) - Math.min(...rs.map((r) => r.x));
const tallest = (rs: readonly { h: number }[]) => Math.max(...rs.map((r) => r.h));

describe('silhouette bands', () => {
  it('thresholds: < 100, < 1,000, < 10,000, < 100,000, else 4', () => {
    const cases: [number, number][] = [[0, 0], [99, 0], [100, 1], [999, 1], [1000, 2], [9999, 2], [10000, 3], [99999, 3], [100000, 4], [5e6, 4]];
    for (const [pop, band] of cases) expect(silhouetteBand(pop), `pop ${pop}`).toBe(band);
  });
});

describe('silhouette rects', () => {
  it('are 6 to 18 px wide and widen with the band', () => {
    const widths = [0, 1, 2, 3, 4].map((b) => extent(silhouetteRects(b, 3)));
    expect(widths[0]).toBe(6);
    expect(widths[4]).toBe(18);
    for (let b = 1; b < 5; b++) expect(widths[b]).toBeGreaterThan(widths[b - 1]);
  });
  it('era 9 and later are taller than era 3 at the same band', () => {
    for (let b = 0; b < 5; b++) expect(tallest(silhouetteRects(b, 9))).toBeGreaterThan(tallest(silhouetteRects(b, 3)));
  });
  it('are integer, pure, and cached per (band, era)', () => {
    const a = silhouetteRects(2, 5);
    expect(silhouetteRects(2, 5)).toBe(a);
    for (const r of a) for (const v of [r.x, r.y, r.w, r.h]) expect(Number.isInteger(v)).toBe(true);
  });
  it('the body stands on the anchor: its bottom edge is y = 0', () => {
    for (let b = 0; b < 5; b++) {
      const body = silhouetteRects(b, 9)[0];
      expect(body.y + body.h).toBe(0);
    }
  });
});

describe('silhouette drawing', () => {
  // a stub context that records every fillRect call and the fill style in force
  const stub = () => {
    const calls: { style: string; r: number[] }[] = [];
    let style = '';
    const ctx = { set fillStyle(v: string) { style = v; }, fillRect: (...r: number[]) => calls.push({ style, r }) };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
  };
  it('draws the outline first, then the body, on whole pixels, with the body bottom on the rounded anchor', () => {
    const { ctx, calls } = stub();
    drawSilhouette(ctx, 3, 10, 40.4, 75.6, '#c9463d', '#2b2534');
    for (const c of calls) for (const v of c.r) expect(Number.isInteger(v)).toBe(true);
    const outline = calls.filter((c) => c.style === '#2b2534');
    const body = calls.filter((c) => c.style === '#c9463d');
    expect(outline.length).toBe(body.length);
    expect(calls.indexOf(outline[0])).toBeLessThan(calls.indexOf(body[0]));
    const [bx, by, bw, bh] = body[0].r;
    expect(by + bh).toBe(76);
    expect(bx + bw / 2).toBe(40); // centred on the rounded anchor x (40.4 rounds to 40)
  });
  it('draws nothing but the body and outline (no per-frame arrays)', () => {
    const { ctx, calls } = stub();
    drawSilhouette(ctx, 4, 2, 0, 0, '#000000', '#111111');
    expect(calls.length).toBe(2 * silhouetteRects(4, 2).length);
  });
});
