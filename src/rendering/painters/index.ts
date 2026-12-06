/**
 * 32-px terrain and water painters (close tier), with an LRU tile cache. Pure and DOM-free, so the close layer
 * (Task 7) and the mid recolour (Task 8) share them, and tests run them in node.
 */
import { isWaterTerrain, type TerrainId } from '../../world/terrain';
import type { RgbaImage } from '../art/raster';
import { VARIANTS, paintGround, seedOf } from './terrain';
import { applyEdges } from './edges';
import { paintRiver, paintWater } from './water';

export { CLOSE_PX, VARIANTS, groupOf, materialOf, type Group } from './terrain';
export { edgeMask } from './edges';
export { riverLevel } from './water';

/**
 * One 32x32 tile. `mask` is the 8-bit edge mask (edgeMask), `variant` 0..VARIANTS-1 and `river` the quantised
 * river level 0..3 (riverLevel). A river has no direction here: it is a band through the tile centre.
 */
export function paintTile(t: TerrainId, mask: number, variant: number, river: number): RgbaImage {
  if (isWaterTerrain(t)) return paintWater(t, mask, variant);
  const img = paintGround(t, variant);
  applyEdges(img, t, mask, variant);
  paintRiver(img, river, seedOf(t, variant));
  return img;
}

/** LRU cache of painted tiles. A hit refreshes its place; the least recently used tile is dropped past `cap`. */
export class PainterCache {
  private readonly cap: number;
  private readonly map = new Map<number, RgbaImage>();

  constructor(cap = 1024) {
    this.cap = cap;
  }

  get(t: TerrainId, mask: number, variant: number, river: number): RgbaImage {
    // the key packs variant and river in 2 bits each: out-of-range values would alias another tile
    if (!(variant >= 0 && variant < VARIANTS) || !(river >= 0 && river <= 3)) throw new RangeError(`painter key: variant ${variant}, river ${river}`);
    const key = ((t * 256 + mask) * VARIANTS + variant) * 4 + river;
    const hit = this.map.get(key);
    if (hit) {
      this.map.delete(key);
      this.map.set(key, hit);
      return hit;
    }
    const img = paintTile(t, mask, variant, river);
    this.map.set(key, img);
    if (this.map.size > this.cap) this.map.delete(this.map.keys().next().value as number);
    return img;
  }

  size(): number {
    return this.map.size;
  }
}
