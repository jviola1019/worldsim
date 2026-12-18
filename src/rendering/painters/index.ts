/**
 * 32-px terrain and water painters (close tier), with an LRU tile cache. Pure and DOM-free, so the close layer
 * (Task 7) and the mid recolour (Task 8) share them, and tests run them in node.
 */
import { isWaterTerrain, type TerrainId } from '../../world/terrain';
import type { RgbaImage } from '../art/raster';
import { VARIANTS, paintGround, seedOf } from './terrain';
import { applyEdges, edgeCode, type Edge } from './edges';
import { paintRiver, paintWater } from './water';

export { CLOSE_PX, VARIANTS, groupOf, materialOf, type Group } from './terrain';
export { N, NE, E, SE, S, SW, W, NW, NO_EDGE, edgeTo, midBorder, neighbourMask, type Edge } from './edges';
export { riverLevel } from './water';

/**
 * One 32x32 tile. `edge` is the neighbour-aware edge (neighbourMask), `variant` 0..VARIANTS-1 and `river` the quantised
 * river level 0..3 (riverLevel). A river has no direction here: it is a band through the tile centre.
 */
export function paintTile(t: TerrainId, edge: Edge, variant: number, river: number): RgbaImage {
  const img = isWaterTerrain(t) ? paintWater(t, edge, variant) : paintGround(t, variant);
  applyEdges(img, t, edge, variant);
  if (!isWaterTerrain(t)) paintRiver(img, river, seedOf(t, variant));
  return img;
}

/** LRU cache of painted tiles. A hit refreshes its place; the least recently used tile is dropped past `cap`. */
/** The cache key of one close painter: the terrain, the edge code, the variant and the river level. */
export function painterKey(t: TerrainId, edge: Edge, variant: number, river: number): string {
  return `${t}|${edgeCode(edge)}|${variant}|${river}`;
}

export class PainterCache {
  private readonly cap: number;
  private readonly map = new Map<string, RgbaImage>();

  constructor(cap = 1024) {
    this.cap = cap;
  }

  get(t: TerrainId, edge: Edge, variant: number, river: number): RgbaImage {
    // the key packs variant and river in 2 bits each: out-of-range values would alias another tile
    if (!(variant >= 0 && variant < VARIANTS) || !(river >= 0 && river <= 3)) throw new RangeError(`painter key: variant ${variant}, river ${river}`);
    // the edge code names the mask and the terrain across each side, so two tiles that differ only there never alias
    const key = painterKey(t, edge, variant, river);
    const hit = this.map.get(key);
    if (hit) {
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const img = paintTile(t, edge, variant, river);
    this.map.set(key, img);
    if (this.map.size > this.cap) this.map.delete(this.map.keys().next().value as string);
    return img;
  }

  size(): number {
    return this.map.size;
  }
}
