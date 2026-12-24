/**
 * Rivers (owner, 2026-12-24): one winding stream from the source to the sea instead of bars from tile to tile. The course is the
 * simulation's (TileMap.river and flow); each stretch is a curve through a point off the tile's middle that meets the next
 * stretch halfway, so bends run on across tiles and map pieces. Both zooms paint the same curves. Pure and hash-driven:
 * nothing here touches sim.rng.
 */
import { DX8, DY8, lerp, smoothstep } from '../core/math';
import { hash3 } from '../core/rng';
import { isWaterTerrain, type TerrainId } from '../world/terrain';
import type { TileMap } from '../world/tilemap';
import { sides } from './cityEdge';
import { nearestEdge } from './painters/edges';
import { materialOf, rampRgb } from './painters/terrain';

const PX = 32;
const [DARK, BODY, LIGHT] = rampRgb('lake');
/** How far (close pixels) a stretch bends away from the middle of its tile. */
const BEND = 6;
/** Where a river ends in open water, as a share of the way to that tile's middle: past the foam and the shore band. */
const MOUTH = 0.74;
/** Chance in percent that a pixel d px off the shore still has the river's colour. */
const FAN = [100, 100, 100, 85, 70, 50, 35, 20, 10];
/** On the mid map a stream is never thinner than its pixels, so it does not break up. */
const MID_HALF = 2.6;

const isRiver = (m: TileMap, i: number): boolean => m.river[i] > 0 && m.isLand(i);
/** Half the width in close pixels: 2 at a source, 5.6 at the greatest flow seen (91). */
const half = (flow: number): number => Math.min(6.5, 2 + 1.03 * Math.log2(Math.max(flow, 8) / 8));

/** The point a stretch bends through, in world pixels. */
const bend = (x: number, y: number): [number, number] => {
  const h = hash3(x, y, 2001);
  return [x * PX + PX / 2 + (h % (2 * BEND + 1)) - BEND, y * PX + PX / 2 + ((h >>> 8) % (2 * BEND + 1)) - BEND];
};

/** Smooth noise -1..1 over world pixels, one value per 16: it sways the course inside a tile, the same for every tile it runs through. */
function sway(px: number, py: number, seed: number): number {
  const u = px / 16, v = py / 16, i = Math.floor(u), j = Math.floor(v), fu = smoothstep(i, i + 1, u);
  const n = lerp(lerp(hash3(i, j, seed), hash3(i + 1, j, seed), fu), lerp(hash3(i, j + 1, seed), hash3(i + 1, j + 1, seed), fu), smoothstep(j, j + 1, v));
  return n / 2147483648 - 1;
}
const SWAY = 4;

/** One curve: from, through and to in world pixels, with the half widths at both ends. */
type Reach = [x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, r0: number, r1: number];

/** The curves of river tile (x, y): one from each tile that flows into it, or from its source, all to the next tile. */
function reachesOf(m: TileMap, x: number, y: number): Reach[] {
  const i = m.idx(x, y), [cx, cy] = bend(x, y), r = half(m.river[i]), out: Reach[] = [];
  /** The point where this tile's water meets the water of the tile in direction d. */
  const meet = (d: number): [number, number] => {
    const nx = x + DX8[d], ny = y + DY8[d];
    // straight out into open water: towards that tile's middle along the way it flows, but no turn across it
    if (isWaterTerrain(m.terrain[m.idx(nx, ny)])) return [lerp(cx, DX8[d] ? nx * PX + PX / 2 : cx, MOUTH), lerp(cy, DY8[d] ? ny * PX + PX / 2 : cy, MOUTH)];
    const [bx, by] = bend(nx, ny);
    return [(cx + bx) / 2, (cy + by) / 2];
  };
  const down = m.flow[i], on = down >= 0 && m.inBounds(x + DX8[down], y + DY8[down]);
  const [ex, ey] = on ? meet(down) : [cx, cy], er = on && isWaterTerrain(m.terrain[m.idx(x + DX8[down], y + DY8[down])]) ? r * 1.6 : r;
  for (let d = 0; d < 8; d++) {
    const nx = x + DX8[d], ny = y + DY8[d];
    if (!m.inBounds(nx, ny)) continue;
    const j = m.idx(nx, ny);
    if (m.flow[j] !== ((d + 4) & 7) || !(isRiver(m, j) || isWaterTerrain(m.terrain[j]))) continue; // a lake flows out into a river too
    out.push([...meet(d), cx, cy, ex, ey, isRiver(m, j) ? half(m.river[j]) : r, er]);
  }
  if (!out.length) out.push([cx, cy, (cx + ex) / 2, (cy + ey) / 2, ex, ey, 0.6, er]);
  return out;
}

/** Marks of the raster below: dry land, the bank beside the water, water. */
const BANK = 1, WATER = 2;

/**
 * Bank and water pixels of nx × ny tiles from (x0, y0) with one pixel more all round, and which of those tiles have any; null when
 * all is dry. A curve is laid down as discs, row by row.
 */
function raster(m: TileMap, x0: number, y0: number, nx: number, ny: number, step: 1 | 4): { at: Uint8Array; w: number; hit: Uint8Array } | null {
  let at: Uint8Array | null = null;
  const size = PX / step, w = nx * size + 2, h = ny * size + 2, X = x0 * PX - step / 2, Y = y0 * PX - step / 2; // the world place of pixel (0, 0)'s middle
  const hit = new Uint8Array(nx * ny);
  for (let y = Math.max(0, y0 - 1); y <= Math.min(m.h - 1, y0 + ny); y++)
    for (let x = Math.max(0, x0 - 1); x <= Math.min(m.w - 1, x0 + nx); x++) {
      if (!isRiver(m, y * m.w + x)) continue;
      for (const [ax, ay, bx, by, cx, cy, r0, r1] of reachesOf(m, x, y)) {
        const room = Math.max(r0, r1) + SWAY + step + 1;
        if (Math.max(ax, bx, cx) + room < X || Math.max(ay, by, cy) + room < Y || Math.min(ax, bx, cx) - room > X + w * step || Math.min(ay, by, cy) - room > Y + h * step) continue;
        at ??= new Uint8Array(w * h);
        const n = Math.ceil((Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by)) / Math.max(1.5, step)) + 1;
        for (let k = 0; k <= n; k++) {
          const t = k / n, u = 1 - t, r = (step === 4 ? Math.max(MID_HALF, lerp(r0, r1, t)) : lerp(r0, r1, t)) / step, out = r + 1;
          const wx = u * u * ax + 2 * u * t * bx + t * t * cx, wy = u * u * ay + 2 * u * t * by + t * t * cy;
          const px = (wx + SWAY * sway(wx, wy, 2007) - X) / step, py = (wy + SWAY * sway(wx, wy, 2009) - Y) / step;
          if (px < -out || py < -out || px > w + out || py > h + out) continue;
          for (let b = Math.max(0, Math.ceil(py - out)); b <= Math.min(h - 1, py + out); b++) {
            const dy2 = (b - py) ** 2, wet = r * r - dy2, span = Math.sqrt(Math.max(0, out * out - dy2));
            const row = b * w, inner = wet > 0 ? Math.sqrt(wet) : -1;
            for (let a = Math.max(0, Math.ceil(px - span)); a <= Math.min(w - 1, px + span); a++) {
              if (Math.abs(a - px) < inner) at[row + a] = WATER;
              else if (!at[row + a]) at[row + a] = BANK;
            }
          }
          const ty0 = Math.max(0, Math.floor((py - out - 1) / size)), ty1 = Math.min(ny - 1, Math.floor((py + out) / size)), tx0 = Math.max(0, Math.floor((px - out - 1) / size)), tx1 = Math.min(nx - 1, Math.floor((px + out) / size));
          for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) hit[ty * nx + tx] = 1;
        }
      }
    }
  return at && { at, w, hit };
}

/** 0 where no river water can reach tile i, else a number that changes when the water on it does. */
export function riverSig(m: TileMap, i: number): number {
  const x = m.xOf(i), y = m.yOf(i);
  let near = false;
  for (let b = Math.max(0, y - 1); b <= Math.min(m.h - 1, y + 1) && !near; b++) for (let a = Math.max(0, x - 1); a <= Math.min(m.w - 1, x + 1); a++) if (isRiver(m, b * m.w + a)) near = true;
  if (!near) return 0;
  let h = 2166136261;
  // a curve on this tile belongs to a tile beside it, and starts at one beside that
  for (let b = Math.max(0, y - 2); b <= Math.min(m.h - 1, y + 2); b++)
    for (let a = Math.max(0, x - 2); a <= Math.min(m.w - 1, x + 2); a++) {
      const j = b * m.w + a, water = isWaterTerrain(m.terrain[j]);
      h = Math.imul(h ^ (water || m.river[j] ? (m.river[j] * 32 + (m.flow[j] + 1) * 2 + (water ? 1 : 0) + 1) : 0), 16777619);
    }
  return h || 1;
}

/** The water of each tile a river touches, kept until its signature changes: about 1 KB for each of some 1,300 tiles of a world. */
const MASKS = new WeakMap<TileMap, Map<number, { sig: number; mask: Uint8Array | null }>>();

/** The river pixels (1) of a 32 × 32 tile, or null when it has none. */
export function riverMask(m: TileMap, i: number): Uint8Array | null {
  const sig = riverSig(m, i);
  if (!sig) return null;
  let kept = MASKS.get(m);
  if (!kept) MASKS.set(m, (kept = new Map()));
  const hit = kept.get(i);
  if (hit && hit.sig === sig) return hit.mask;
  const f = raster(m, m.xOf(i), m.yOf(i), 1, 1, 1);
  let mask: Uint8Array | null = null;
  if (f) for (let k = 0; k < PX * PX; k++) if (f.at[((k >> 5) + 1) * f.w + (k & 31) + 1] === WATER) (mask ??= new Uint8Array(PX * PX))[k] = 1;
  kept.set(i, { sig, mask });
  return mask;
}

/**
 * Paints the rivers of nx × ny tiles from (x0, y0) into an RGBA buffer `width` px wide whose first pixel is that tile's: every
 * pixel (step 1, over the painted ground), or every fourth (step 4, over an empty buffer). False when there is none.
 */
export function paintRivers(data: Uint8ClampedArray, width: number, m: TileMap, x0: number, y0: number, nx: number, ny: number, step: 1 | 4): boolean {
  const f = raster(m, x0, y0, nx, ny, step);
  if (!f) return false;
  const { at, w, hit } = f, size = PX / step;
  let any = false;
  for (let y = 0; y < Math.min(ny, m.h - y0); y++)
    for (let x = 0; x < Math.min(nx, m.w - x0); x++) {
      if (!hit[y * nx + x]) continue;
      const X = x0 + x, Y = y0 + y, t = m.terrain[m.idx(X, Y)] as TerrainId, sea = isWaterTerrain(t);
      const own = rampRgb(materialOf(t))[1], land = sea ? sides(m, X, Y, (j) => !isWaterTerrain(m.terrain[j])) : 0;
      for (let b = 0; b < size; b++)
        for (let a = 0; a < size; a++) {
          const k = (y * size + b + 1) * w + x * size + a + 1;
          if (!at[k]) continue;
          const o = ((y * size + b) * width + x * size + a) * 4;
          if (at[k] === BANK) { // the ground beside the water, a shade darker
            if (step === 1 && !sea) for (let c = 0; c < 3; c++) data[o + c] *= 0.78;
            continue;
          }
          const wx = X * size + a, wy = Y * size + b;
          let c = BODY;
          if (sea) {
            const off = Math.floor(nearestEdge(land, a, b, size).d) * step;
            if (hash3(wx, wy, 2003) % 100 >= (FAN[off] ?? 0)) { if (step === 4) continue; c = own; } // the sea's own colour, over its foam
          } else if (step === 1) c = at[k - w] !== WATER ? DARK : (wy + (hash3(wx >> 3, 0, 2005) % 3)) % 5 === 0 && ((wx + wy) & 7) < 6 ? LIGHT : BODY; // a shaded north bank, and the ripples of a lake
          data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
          any = true;
        }
    }
  return any;
}
