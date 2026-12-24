/**
 * 32-px terrain and water painters (close tier), with an LRU tile cache. Pure and DOM-free, so the close layer
 * (Task 7) and the mid recolour (Task 8) share them, and tests run them in node.
 */
import { isWaterTerrain, type TerrainId } from '../../world/terrain';
import type { RgbaImage } from '../art/raster';
import { VARIANTS, paintGround } from './terrain';
import { applyEdges, edgeCode, type Edge } from './edges';
import { paintWater } from './water';

export { CLOSE_PX, VARIANTS, groupOf, materialOf, type Group } from './terrain';
export { N, NE, E, SE, S, SW, W, NW, NO_EDGE, edgeTo, midBorder, neighbourMask, type Edge } from './edges';

/**
 * One 32x32 tile. `edge` is the neighbour-aware edge (neighbourMask), `variant` 0..VARIANTS-1. Rivers are painted over it (rivers.ts).
 */
export function paintTile(t: TerrainId, edge: Edge, variant: number): RgbaImage {
  const img = isWaterTerrain(t) ? paintWater(t, edge, variant) : paintGround(t, variant);
  applyEdges(img, t, edge, variant);
  return img;
}

/** LRU cache of painted tiles. A hit refreshes its place; the least recently used tile is dropped past `cap`. */
/** The cache key of one close painter: the terrain, the edge code and the variant. */
export function painterKey(t: TerrainId, edge: Edge, variant: number): string {
  return `${t}|${edgeCode(edge)}|${variant}`;
}

export class PainterCache {
  private readonly cap: number;
  private readonly map = new Map<string, RgbaImage>();

  constructor(cap = 1024) {
    this.cap = cap;
  }

  get(t: TerrainId, edge: Edge, variant: number): RgbaImage {
    if (!(variant >= 0 && variant < VARIANTS)) throw new RangeError(`painter key: variant ${variant}`);
    // the edge code names the mask and the terrain across each side, so two tiles that differ only there never alias
    const key = painterKey(t, edge, variant);
    const hit = this.map.get(key);
    if (hit) {
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const img = paintTile(t, edge, variant);
    this.map.set(key, img);
    if (this.map.size > this.cap) this.map.delete(this.map.keys().next().value as string);
    return img;
  }

  size(): number {
    return this.map.size;
  }
}
