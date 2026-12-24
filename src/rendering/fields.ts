/**
 * Farmland as fields (town plan, owner 2026-12-23): crops run across farm tiles in narrow strips before the machines and in
 * whole parcels after, with a farmstead on about one tile in four. Pure and hash-driven: nothing here touches sim.rng.
 */
import { hash3 } from '../core/rng';
import { B } from '../civilizations/buildingTypes';
import { BLDF, type TileMap } from '../world/tilemap';
import { RAMPS } from './art/palette';
import { fadeHoles, landSides } from './cityEdge';

const PX = 32;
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

/** One farm tile in four has the farmhouse and barn; the rest is open field. Every other building always stands. */
export const hasFarmstead = (m: TileMap, i: number): boolean => m.bld[i] !== B.FARM || hash3(m.xOf(i), m.yOf(i), 1607) % 4 === 0;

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

/** 0 where there is no field, else a number that changes when the field must be drawn again. */
export function fieldSig(m: TileMap, i: number): number {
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

/** Writes a field tile into an RGBA buffer `width` px wide, at (ox, oy): every pixel (step 1) or every fourth (step 4). */
export function paintField(data: Uint8ClampedArray, width: number, ox: number, oy: number, m: TileMap, i: number, step: 1 | 4): void {
  const at = fieldAt(m, i), first = step >> 2; // the second pixel of each four, so the rows between the plants do not take over
  for (let b = 0; b < PX / step; b++)
    for (let a = 0; a < PX / step; a++) {
      const c = at(a * step + first, b * step + first);
      if (c === LAND) continue;
      const o = ((oy + b) * width + ox + a) * 4;
      data[o] = c >> 16; data[o + 1] = (c >> 8) & 255; data[o + 2] = c & 255; data[o + 3] = 255;
    }
}
