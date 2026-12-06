/**
 * Line networks (rivers, roads, rails) and the land tints (smog, radiation), shared by the mid layer (terrainLayer, 8 px
 * per tile) and the close layer (closeLayer, 32 px per tile: the same ops at ×4). The rules are computed once here, so the
 * two scales cannot drift apart. Pure apart from drawOps, which needs a canvas.
 */
import type { TileMap } from '../world/tilemap';
import { HAZARD } from '../world/tilemap';
import { DX8, DY8 } from '../core/math';
import { pollutionLook } from '../sim/context';

export const ROAD_COLORS = ['', '#a98b62', '#9b8466', '#7d7a78', '#5f5d63'];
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
 * The network ops of tile (x, y) in draw order, into `out` (cleared first): the river, then per direction the road,
 * its centre or median line and the rail, then the road junction. The centre of a tile is (4, 4) in mid px.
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
  const road = m.roadTier(i), rail = m.railTier(i);
  if (road || rail) {
    for (let d = 0; d < 4; d++) {
      const dir = d * 2; // E,S,W,N
      const nx = x + DX8[dir];
      const ny = y + DY8[dir];
      if (!m.inBounds(nx, ny)) continue;
      const j = ny * m.w + nx;
      if (road && (m.roadTier(j) || m.bld[j])) {
        const ex = cx + DX8[dir] * 4, ey = cy + DY8[dir] * 4;
        out.push({ line: true, x0: cx, y0: cy, x1: ex, y1: ey, w: road >= 4 ? 3 : 2, color: ROAD_COLORS[road] });
        // highways read as highways: a dashed centre line on paved roads, a pale median on divided highways
        if (road >= 3 && (road >= 4 || (x + y) % 2 === 0)) out.push({ line: true, x0: cx, y0: cy, x1: ex, y1: ey, w: 1, color: road >= 4 ? '#b9b4ab' : '#e8d27a' });
      }
      if (rail && m.railTier(j)) out.push({ line: true, x0: cx, y0: cy, x1: cx + DX8[dir] * 4, y1: cy + DY8[dir] * 4, w: 1, color: RAIL });
    }
    if (road) out.push({ line: false, x: cx - 1, y: cy - 1, w: 2, h: 2, color: ROAD_COLORS[road] });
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
