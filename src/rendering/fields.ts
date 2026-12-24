/**
 * Works in the open (town plan, owner 2026-12-23): crops run across farm tiles in narrow strips before the machines and in
 * whole parcels after, quarries side by side are one open pit, and only about one such tile in four has its building; every
 * work stands on its own spot of its tile. Pure and hash-driven: nothing here touches sim.rng.
 */
import { lerp, smoothstep } from '../core/math';
import { hash3 } from '../core/rng';
import { B } from '../civilizations/buildingTypes';
import { BLDF, type TileMap } from '../world/tilemap';
import { RAMPS } from './art/palette';
import { fadeHoles, landSides, sides } from './cityEdge';
import { E, N, NE, NW, S, SE, SW, W } from './painters/edges';
import { riverMask } from './rivers';

const PX = 32;
/** The four straight sides (bits N, E, S, W of painters/edges.ts). */
const SIDES = N | E | S | W;
const rgb = (hex: string): number => parseInt(hex.slice(1), 16);
/** [ground, row, dot]: ripe grain, green rows, ploughed earth, young grain. */
const CROPS = [
  [RAMPS.thatch[3], RAMPS.thatch[2], RAMPS.dryGrass[4]],
  [RAMPS.meadow[1], RAMPS.grass[1], RAMPS.meadow[2]],
  [RAMPS.soil[3], RAMPS.soil[2], RAMPS.stone[1]],
  [RAMPS.dryGrass[3], RAMPS.dryGrass[2], RAMPS.dryGrass[4]],
].map((c) => c.map(rgb));
const TRACK = rgb(RAMPS.sand[1]), BANK = rgb(RAMPS.dryGrass[1]), HEDGE = rgb(RAMPS.grass[0]);
/** A pixel the field leaves to the land under it. */
export const LAND = -1;

const isField = (b: number): boolean => b === B.FARM || b === B.PLANTATION;
const tierOf = (m: TileMap, i: number): number => m.bldFlags[i] & BLDF.TIER_MASK;

/** The buildings whose tile is painted ground (paintField). */
export const isOpenWork = (b: number): boolean => b === B.FARM || b === B.QUARRY;
/** The sides on which a quarry tile does not meet another quarry. */
const pitSides = (m: TileMap, i: number): number => sides(m, m.xOf(i), m.yOf(i), (j) => m.bld[j] !== B.QUARRY);

/** A road or rail through the middle of the tile. */
const onLine = (m: TileMap, i: number): boolean => m.roadTier(i) > 0 || m.railTier(i) > 0;

/** One farm or quarry tile in four has its building, a lone quarry always; none stands on a street. Other buildings always do. */
export function buildingShown(m: TileMap, i: number, onStreet: boolean): boolean {
  if (!isOpenWork(m.bld[i])) return true;
  if (onStreet || (m.bld[i] === B.QUARRY && onLine(m, i))) return false;
  return hash3(m.xOf(i), m.yOf(i), 1607) % 4 === 0 || (m.bld[i] === B.QUARRY && !(sides(m, m.xOf(i), m.yOf(i), (j) => m.bld[j] === B.QUARRY) & SIDES));
}

/** Width and height of the close drawings of the works that stand free on their tile. */
const FREE: Partial<Record<number, readonly [number, number]>> = {
  [B.FARM]: [24, 20], [B.PASTURE]: [24, 13], [B.PLANTATION]: [24, 14], [B.LUMBER]: [14, 12], [B.QUARRY]: [14, 12], [B.MINE]: [14, 16], [B.OIL_WELL]: [14, 13],
};
/**
 * How far (close pixels) a work stands from the bottom middle of its tile: anywhere on open land, in a corner beside a road or street,
 * and where the least river runs under it. */
export function workShift(m: TileMap, i: number, onStreet: boolean): { x: number; y: number } {
  const size = FREE[m.bld[i]];
  if (!size) return { x: 0, y: 0 };
  const h = hash3(m.xOf(i), m.yOf(i), 1619), rx = (PX - size[0]) / 2 - 1, ry = PX - size[1] - 2;
  if (onStreet) return { x: -rx, y: -ry }; // the streets run along the east and south edges
  const at = onLine(m, i) ? { x: h & 1 ? rx : -rx, y: h & 2 ? 0 : -ry } : { x: (h % (2 * rx + 1)) - rx, y: -((h >>> 8) % (ry + 1)) };
  const wet = riverMask(m, i);
  if (!wet) return at;
  const under = (s: { x: number; y: number }): number => {
    let n = 0;
    for (let b = PX + s.y - size[1]; b < PX + s.y; b++) for (let a = (PX - size[0]) / 2 + s.x; a < (PX + size[0]) / 2 + s.x; a++) n += wet[b * PX + a];
    return n;
  };
  return [at, { x: -rx, y: -ry }, { x: rx, y: -ry }, { x: -rx, y: 0 }, { x: rx, y: 0 }].reduce((p, c) => (under(c) < under(p) ? c : p));
}

/** The crop of a tile: per strip below tier 5, per parcel of 2 × 2 tiles (every other row shifted by one) from tier 5. */
function cropOf(x: number, y: number, tier: number, strip: number): number {
  const r = (tier >= 5 ? hash3((x + (hash3(0, y >> 1, 1601) & 1)) >> 1, y >> 1, 1603) : hash3(x * 5 + strip, y, 1603)) % 10;
  return r < 4 ? 0 : r < 7 ? 1 : r < 8 ? 2 : 3;
}

/** What a field tile's look depends on besides its place: the sides that meet wild land, the parcel borders and the tier. */
function fieldKey(m: TileMap, i: number): { land: number; tier: number; dir: number; east: boolean; south: boolean } {
  const x = m.xOf(i), y = m.yOf(i), tier = tierOf(m, i);
  const dir = hash3((x + 1) >> 2, (y + 1) >> 2, 1609) & 1; // rows run the same way across a farm district
  const border = (nx: number, ny: number) => !m.inBounds(nx, ny) || !isField(m.bld[m.idx(nx, ny)]) || cropOf(nx, ny, tier, 0) !== cropOf(x, y, tier, 0);
  return { land: landSides(m, x, y, (j) => isField(m.bld[j])), tier, dir, east: tier >= 5 ? border(x + 1, y) : dir === 0, south: tier >= 5 ? border(x, y + 1) : dir === 1 };
}

/** 0 where there is no field or pit, else a number that changes when it must be drawn again. */
export function fieldSig(m: TileMap, i: number): number {
  if (m.bld[i] === B.QUARRY) return 1 + pitSides(m, i);
  if (m.bld[i] !== B.FARM) return 0;
  const k = fieldKey(m, i);
  return 1 + k.tier * 4 + (k.east ? 1 : 0) + (k.south ? 2 : 0) + k.land * 64;
}

/** The colour (0xRRGGBB) of each pixel of a 32 × 32 field tile, or LAND. */
export function fieldAt(m: TileMap, i: number): (a: number, b: number) => number {
  const { land, tier, dir, east, south } = fieldKey(m, i);
  const x = m.xOf(i), y = m.yOf(i), holes = fadeHoles(land, hash3(x, y, 67));
  const strips = Array.from({ length: tier >= 5 ? 1 : 4 }, (_, n) => CROPS[cropOf(x, y, tier, n)]);
  const track = tier >= 5 ? TRACK : BANK;
  return (a, b) => {
    if (holes?.[b * PX + a]) return LAND;
    if ((east && a === PX - 1) || (south && b === PX - 1)) return track;
    if (tier < 5 && ((east && a === PX - 2 && hash3(b >> 1, y * 7 + x, 1615) % 3) || (south && b === PX - 2 && hash3(a >> 1, y + x * 7, 1613) % 3))) return HEDGE;
    const across = dir ? a : b, c = strips[(across * strips.length) >> 5];
    return across % 4 === 3 ? c[1] : hash3(a + x * PX, b + y * PX, 1611) % 9 === 0 ? c[2] : c[0];
  };
}

const STONE = RAMPS.stone.map(rgb), CLAY = rgb(RAMPS.sand[1]), POOL = RAMPS.waterShallow.map(rgb);
/** The floor of a pit, from the rim down: [ground, grit]. */
const FLOOR = [[CLAY, STONE[2]], [STONE[3], STONE[2]], [STONE[2], STONE[3]], [STONE[3], CLAY], [STONE[2], STONE[1]]];

/** Side of the square a pit is worked out on: the tile and two pixels of its neighbours all round. */
const SPAN = PX + 4;
/** Smooth noise 0..1 over world pixels, one value per `cell` pixels, for the SPAN × SPAN pixels round tile (x, y). */
function noiseOf(x: number, y: number, cell: number, seed: number): Float32Array {
  const X = x * PX - 2, Y = y * PX - 2, gx = Math.floor(X / cell), gy = Math.floor(Y / cell), n = Math.ceil(SPAN / cell) + 2;
  const at = Array.from({ length: n * n }, (_, j) => hash3(gx + (j % n), gy + Math.floor(j / n), seed) / 4294967296);
  const out = new Float32Array(SPAN * SPAN);
  for (let b = 0; b < SPAN; b++) {
    const v = (Y + b) / cell - gy, j = Math.floor(v), fv = smoothstep(j, j + 1, v);
    for (let a = 0; a < SPAN; a++) {
      const u = (X + a) / cell - gx, i = Math.floor(u), fu = smoothstep(i, i + 1, u), k = j * n + i;
      out[b * SPAN + a] = lerp(lerp(at[k], at[k + 1], fu), lerp(at[k + n], at[k + n + 1], fu), fv);
    }
  }
  return out;
}

/** Pixels from (a, b) to the edge of the quarries: along the open sides, round their corners, 99 when there is none. */
function edgeOf(mask: number, a: number, b: number): number {
  const R = 10, n = mask & N ? b : 99, s = mask & S ? PX - 1 - b : 99, w = mask & W ? a : 99, e = mask & E ? PX - 1 - a : 99, v = Math.min(n, s), h = Math.min(w, e);
  if (v < R && h < R) return R - Math.sqrt((R - v) ** 2 + (R - h) ** 2);
  const corner = (bit: number, x: number, y: number): number => (mask & bit ? Math.sqrt(x * x + y * y) : 99);
  return Math.min(v, h, corner(NE, PX - 1 - a, b), corner(SE, PX - 1 - a, PX - 1 - b), corner(SW, a, PX - 1 - b), corner(NW, a, b));
}

/** The colour of each pixel of a quarry tile, or LAND: levels cut deeper from an uneven rim, cut blocks, now and then a pool. */
function pitAt(m: TileMap, i: number): (a: number, b: number) => number {
  const x = m.xOf(i), y = m.yOf(i), mask = pitSides(m, i), rim = noiseOf(x, y, 9, 1621), hill = noiseOf(x, y, 29, 1623);
  const last = PX - 1, clip = (v: number): number => Math.min(last, Math.max(0, v));
  const depth = new Int8Array(SPAN * SPAN); // -1 is the land round the pit
  for (let k = 0; k < depth.length; k++) {
    const d = (mask ? edgeOf(mask, clip((k % SPAN) - 2), clip(Math.floor(k / SPAN) - 2)) : 99) - 9 * rim[k];
    depth[k] = d < 0 ? -1 : Math.min(4, Math.floor(Math.min(d, 9) / 6 + 3.6 * hill[k]));
  }
  const at = (a: number, b: number): number => depth[(b + 2) * SPAN + a + 2];
  const out = new Int32Array(PX * PX);
  for (let b = 0; b < PX; b++)
    for (let a = 0; a < PX; a++) {
      const d = at(a, b), floor = FLOOR[Math.max(0, d)];
      out[b * PX + a] = d < 0 ? LAND
        : at(a, b - 1) < d || at(a - 1, b) < d ? STONE[0] : at(a, b - 2) < d ? STONE[1] // under a wall that faces away from the light
        : at(a, b + 1) < d || at(a + 1, b) < d ? STONE[4] // the foot of a wall that faces it
        : hash3(a + x * PX, b + y * PX, 1625) % 13 === 0 ? floor[1] : floor[0];
    }
  const h = hash3(x, y, 1627);
  const flat = (a: number, b: number, w: number, t: number): boolean => { for (let r = b - 1; r <= b + t; r++) for (let c = a - 1; c <= a + w; c++) if (at(c, r) !== at(a, b) || at(c, r) < 0) return false; return true; };
  if (h % 7 === 0) { // rain stands in the lowest corner
    const w = 9 + (h >>> 4) % 6, t = 5 + (h >>> 8) % 3, a0 = 2 + (h >>> 12) % (PX - w - 4), b0 = 2 + (h >>> 20) % (PX - t - 4);
    if (flat(a0, b0, w, t)) for (let b = 0; b < t; b++) for (let a = 0; a < w; a++) {
      const r = ((a + 0.5) / w - 0.5) ** 2 + ((b + 0.5) / t - 0.5) ** 2;
      if (r < 0.25) out[(b0 + b) * PX + a0 + a] = b === 0 || r > 0.2 ? POOL[0] : POOL[1];
    }
  } else for (let n = 0; n < 3; n++) { // cut blocks, waiting for the cart
    const q = hash3(h, n, 1629), w = 4 + (q % 3), t = 4, a0 = 1 + (q >>> 4) % (PX - w - 2), b0 = 1 + (q >>> 12) % (PX - t - 2);
    if (!flat(a0, b0, w, t)) continue;
    for (let b = 0; b < t; b++) for (let a = 0; a < w; a++) out[(b0 + b) * PX + a0 + a] = b === t - 1 ? STONE[0] : b === 0 ? STONE[4] : a === w - 1 ? STONE[1] : STONE[2];
  }
  return (a, b) => out[b * PX + a];
}

/** The colour (0xRRGGBB) of each pixel of an open work's tile, or LAND. */
export const groundAt = (m: TileMap, i: number): ((a: number, b: number) => number) => (m.bld[i] === B.QUARRY ? pitAt(m, i) : fieldAt(m, i));

/** Writes a field or pit tile into an RGBA buffer `width` px wide, at (ox, oy): every pixel (step 1) or every fourth (step 4). */
export function paintField(data: Uint8ClampedArray, width: number, ox: number, oy: number, m: TileMap, i: number, step: 1 | 4): void {
  const at = groundAt(m, i), first = step >> 2; // the second pixel of each four, so the rows between the plants do not take over
  for (let b = 0; b < PX / step; b++)
    for (let a = 0; a < PX / step; a++) {
      const c = at(a * step + first, b * step + first);
      if (c === LAND) continue;
      const o = ((oy + b) * width + ox + a) * 4;
      data[o] = c >> 16; data[o + 1] = (c >> 8) & 255; data[o + 2] = c & 255; data[o + 3] = 255;
    }
}
