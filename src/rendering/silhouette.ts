/**
 * Round 11 Foundations, Task 8: city silhouettes at the far tier. A settlement is a small block skyline drawn in screen
 * pixels over the overview: whole pixels only, the nation colour for the body and the darkest rock shade for the outline.
 * The rects are pure and cached per (band, era), and nothing here uses randomness or sim state, so a frame allocates
 * nothing per settlement.
 */
import { RAMPS } from './art/palette';

export interface Rect { x: number; y: number; w: number; h: number }

/** Darkest shade of the rock ramp: the silhouette outline. */
export const SILHOUETTE_OUTLINE = RAMPS.rock[0];
/** Light halo one pixel outside the outline (owner 2026-12-10, WCAG 1.4.11): on dark ground the halo carries the 3:1 edge. */
export const SILHOUETTE_HALO = RAMPS.snow[2];

/** Body width in screen px by band (6 for a hamlet, 18 for a metropolis). */
const WIDTH = [6, 8, 11, 14, 18] as const;
const cache = new Map<number, readonly Rect[]>();

/** Population band: < 100, < 1,000, < 10,000, < 100,000, else 4. */
export function silhouetteBand(pop: number): 0 | 1 | 2 | 3 | 4 {
  if (pop < 100) return 0;
  if (pop < 1000) return 1;
  if (pop < 10000) return 2;
  if (pop < 100000) return 3;
  return 4;
}

/** Blocks relative to the anchor (0, 0), which is the body's bottom centre. Era 9 and later (Late Industrial on) are taller. */
export function silhouetteRects(band: number, era: number): readonly Rect[] {
  const key = band * 1000 + era;
  let rs = cache.get(key);
  if (!rs) {
    const w = WIDTH[band];
    const h = 3 + band * 2 + (era >= 9 ? 4 : 0);
    const body: Rect = { x: -(w >> 1), y: -h, w, h };
    rs = band >= 3 ? [body, { x: -1, y: -h - 3, w: 2, h: 3 }] : [body];
    cache.set(key, rs);
  }
  return rs;
}

/** Draws one settlement at screen point (sx, sy), CSS px, with the context already in CSS px. Halo, outline, then body. */
export function drawSilhouette(ctx: CanvasRenderingContext2D, band: number, era: number, sx: number, sy: number, body: string, outline: string): void {
  const rs = silhouetteRects(band, era);
  const ox = Math.round(sx);
  const oy = Math.round(sy);
  ctx.fillStyle = SILHOUETTE_HALO;
  for (const r of rs) ctx.fillRect(ox + r.x - 2, oy + r.y - 2, r.w + 4, r.h + 2);
  ctx.fillStyle = outline;
  for (const r of rs) ctx.fillRect(ox + r.x - 1, oy + r.y - 1, r.w + 2, r.h + 1);
  ctx.fillStyle = body;
  for (const r of rs) ctx.fillRect(ox + r.x, oy + r.y, r.w, r.h);
}
