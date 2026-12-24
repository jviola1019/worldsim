/**
 * Line networks (rivers, rails; the roads are streets, cityBlocks streetsOn) and the land tints (smog, radiation), shared by the mid layer (terrainLayer, 8 px
 * per tile) and the close layer (closeLayer, 32 px per tile: the same ops at ×4). The rules are computed once here, so the
 * two scales cannot drift apart. Pure apart from drawOps, which needs a canvas.
 */
import type { TileMap } from '../world/tilemap';
import { HAZARD } from '../world/tilemap';
import { DX8, DY8 } from '../core/math';
import { pollutionLook } from '../sim/context';

const RIVER = '#3f86c8';
const RAIL = '#3b3340';
/** A land tile under radiation (drawn over the ground). */
export const RADIATION_TINT = 'rgba(120,200,60,0.18)';

/** One drawn piece: a line of square dots (`line`), or a rectangle. Coordinates are mid px from the tile's top left. */
export type NetOp =
  | { line: true; x0: number; y0: number; x1: number; y1: number; w: number; color: string }
  | { line: false; x: number; y: number; w: number; h: number; color: string };

/** The smog fill of a tile with pollution band `smog` (pollutionLook); `smog` must be above 0. */
export const smogColor = (smog: number): string => `rgba(70,60,50,${smog * 0.05})`;

/**
 * The network ops of tile (x, y) in draw order, into `out` (cleared first): the river, then the rail to each neighbour
 * with one (across the corner where a line steps diagonally). The centre of a tile is (4, 4) in mid px.
 */
export function networkOps(m: TileMap, x: number, y: number, out: NetOp[]): NetOp[] {
  out.length = 0;
  const i = y * m.w + x;
  const cx = 4, cy = 4;
  if (m.river[i] > 0 && m.isLand(i)) {
    const d = m.flow[i];
    const w = m.river[i] > 60 ? 3 : m.river[i] > 20 ? 2 : 1;
    out.push({ line: false, x: cx - (w >> 1), y: cy - (w >> 1), w, h: w, color: RIVER });
    if (d >= 0) out.push({ line: true, x0: cx, y0: cy, x1: cx + DX8[d] * 8, y1: cy + DY8[d] * 8, w, color: RIVER });
  }
  const rail = (d: number) => { const nx = x + DX8[d & 7], ny = y + DY8[d & 7]; return m.inBounds(nx, ny) && m.railTier(ny * m.w + nx) > 0; };
  if (m.railTier(i)) for (let d = 0; d < 8; d++) {
    if (!rail(d) || (d & 1 && (rail(d + 1) || rail(d + 7)))) continue;
    out.push({ line: true, x0: cx, y0: cy, x1: cx + DX8[d] * 4, y1: cy + DY8[d] * 4, w: 1, color: RAIL });
  }
  return out;
}

/** Draw ops at offset (ox, oy) in device px per mid px `s` (1 for the mid layer, 4 for the close layer). */
export function drawOps(ctx: CanvasRenderingContext2D, ops: readonly NetOp[], ox: number, oy: number, s = 1): void {
  for (const o of ops) {
    if (o.line) line(ctx, ox + o.x0 * s, oy + o.y0 * s, ox + o.x1 * s, oy + o.y1 * s, o.w * s, o.color);
    else {
      ctx.fillStyle = o.color;
      ctx.fillRect(ox + o.x * s, oy + o.y * s, o.w * s, o.h * s);
    }
  }
}

/** Smog band of tile i (0 when clear): the same band the mid layer tints by and the close signature keys on. */
export const smogOf = (m: TileMap, i: number): number => pollutionLook(m.pollution[i]);

/** A line of w×w dots from (x0, y0) to (x1, y1) (the mid layer's line, unchanged). */
function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number, color: string): void {
  ctx.fillStyle = color;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const half = w >> 1;
  for (let s = 0; s <= steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / (steps || 1));
    const y = Math.round(y0 + ((y1 - y0) * s) / (steps || 1));
    ctx.fillRect(x - half, y - half, w, w);
  }
}

/** The radiation flag of tile i (the close signature keys on it too). */
export const radiationOf = (m: TileMap, i: number): boolean => (m.hazard[i] & HAZARD.RADIATION) !== 0;
