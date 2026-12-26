/**
 * Where and how big an effect sprite is drawn. Kept apart from the renderer so it can be tested. Presentation only.
 * (The big disasters are painted at their real radius: rendering/disasters/.)
 *
 * Full size: the sickness haze and smoke fill the ground they affect as copies at their own pixel scale, so they keep the
 * world's pixel density. The ring then only marks the edge. Depth: smoke casts a soft ground shadow down and to the right
 * (the art is lit from the top left). Spacing: tall effects fade the name labels they cover; the sick-town marker sits below
 * its label; duplicates of one effect in one place spread apart.
 */
import { TILE } from './camera';

export interface Placement {
  /** Offset from the effect's anchor, in world px. */
  dx: number;
  dy: number;
  /** Whole-number pixel scale. */
  scale: number;
  /** Frame offset, so copies do not move in lockstep. */
  frame: number;
  /** Mirrored (ground copies alternate, so a tiled area does not read as a wallpaper). */
  flip?: boolean;
}

/** Copies tiled over the ring: `gap` scales the spacing between copies (1 = just touching), `cap` limits the count. */
const TILED: Record<string, { gap: number; cap: number }> = {
  'fx.pall': { gap: 0.8, cap: 7 },
  'fx.smoke': { gap: 1.4, cap: 6 },
  'fx.smoke_dark': { gap: 1.4, cap: 6 },
};

/** Does this effect fill its ring with its own body (so the ring is drawn faint)? */
export const fillsRing = (kind: string): boolean => kind in TILED;

const ONE: Placement[] = [{ dx: 0, dy: 0, scale: 1, frame: 0 }];

/**
 * Where to draw an effect of `ringTiles` radius whose sprite is w x h: one placement per copy, back to front.
 * No area (radius 0): one sprite at scale 1, as before.
 */
export function fxLayout(kind: string, ringTiles: number, w: number, h: number): Placement[] {
  if (!(ringTiles > 0)) return ONE;
  const tiled = TILED[kind];
  if (!tiled) return ONE;
  const s = ringTiles >= 8 ? 2 : 1;
  const bw = w * s, bh = h * s;
  // copy centres stay inside the ring, less a third of a body, so bodies end near the edge
  const R = Math.max(0, ringTiles * TILE - bw * 0.35);
  // a staggered grid; when it holds more copies than the cap, widen it (the copies spread out rather than bunch)
  let out: Placement[] = [];
  for (let grow = 1; grow < 8; grow *= 1.15) {
    const stepX = Math.max(4, bw * tiled.gap * grow);
    const stepY = Math.max(4, Math.max(bh * 0.7, bw * 0.45) * tiled.gap * grow);
    out = [];
    const rows = Math.floor(R / stepY);
    const cols = Math.floor(R / stepX) + 1;
    for (let j = -rows; j <= rows; j++)
      for (let i = -cols; i <= cols; i++) {
        const dx = (i + (Math.abs(j) % 2 === 1 ? 0.5 : 0)) * stepX;
        const dy = j * stepY;
        if (Math.hypot(dx, dy) <= R) out.push({ dx: Math.round(dx), dy: Math.round(dy), scale: s, frame: 0 });
      }
    if (out.length <= tiled.cap) break;
  }
  // break the grid: a fixed jitter per copy (no randomness, so it is the same every frame) and mirrored ground copies
  out.forEach((p, k) => {
    p.frame = k;
    if (k > 0) {
      p.dx += Math.round(((((k * 7919) % 11) - 5) / 5) * bw * 0.15);
      p.dy += Math.round(((((k * 104729) % 7) - 3) / 3) * bh * 0.12);
    }
    if (k % 2 === 1) p.flip = true;
  });
  // back to front: higher on screen first, so lower copies overlap them
  return out.sort((a, b) => a.dy - b.dy || a.dx - b.dx);
}

/** Width in world px that a layout spans (for tests and the label fade). */
export function coverage(ps: Placement[], w: number): number {
  let x0 = Infinity, x1 = -Infinity;
  for (const p of ps) {
    x0 = Math.min(x0, p.dx - (w * p.scale) / 2);
    x1 = Math.max(x1, p.dx + (w * p.scale) / 2);
  }
  return x1 - x0;
}

/**
 * The soft ground shadow of smoke, relative to its anchor (world px): an ellipse offset down-right. Null for what lies on the ground.
 */
export function fxShadow(kind: string, k: number, w: number): { dx: number; dy: number; rx: number; ry: number; alpha: number } | null {
  return kind === 'fx.smoke' || kind === 'fx.smoke_dark' ? { dx: 2 * k, dy: 1, rx: w * 0.4 * k, ry: 1.2 * k, alpha: 0.14 } : null;
}

export interface Rect { x0: number; y0: number; x1: number; y1: number }

/** Whether a tall effect stands over a name label: the label waits until it is gone (half-hidden it would leave a grey box on the cloud). */
export function covered(label: Rect, covers: Rect[]): boolean {
  return covers.some((c) => label.x0 < c.x1 && label.x1 > c.x0 && label.y0 < c.y1 && label.y1 > c.y0);
}

/**
 * The sick-town marker's bottom (world px) for a town on tile row `ty`, drawn at scale `k`: just below the town's
 * centre, and never above the name label's bottom edge (`ty * TILE - 10`, see drawLabels) plus a 2 px gap.
 */
export function sickMarkerY(ty: number, k: number, zoom: number): number {
  return Math.max((ty + 0.5) * TILE + 2 * k, ty * TILE - 10 + 2 / zoom + 7 * k);
}

/** The n-th duplicate of one effect in one place, offset on a spiral (world px) so copies do not stack. */
export function spreadOffset(n: number): [number, number] {
  if (n <= 0) return [0, 0];
  const a = n * 2.4; // the golden angle, in radians: even spacing round the spiral
  const r = 6 * Math.sqrt(n);
  return [Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)];
}
