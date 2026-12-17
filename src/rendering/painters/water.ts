/**
 * Water painters at the close tier: wave bands, crests, foam where land touches, and the river band.
 * Pure: no canvas, no DOM, no sim.
 */
import { hash3 } from '../../core/rng';
import type { TerrainId } from '../../world/terrain';
import type { RgbaImage } from '../art/raster';
import { isWaterTerrain } from '../../world/terrain';
import { CLOSE_PX, blank, materialOf, put, rampRgb, seedOf, tone } from './terrain';
import { nearestEdge, shoreTone, type Edge } from './edges';

/** Quantises TileMap.river (a flow amount) to 0-3, the same bands as terrainLayer.ts. */
export function riverLevel(flow: number): number {
  return flow <= 0 ? 0 : flow <= 20 ? 1 : flow <= 60 ? 2 : 3;
}

/** A water tile. Foam sits on the sides that border land, nowhere else; a side that borders deeper or shallower water has none. */
export function paintWater(t: TerrainId, edge: Edge, variant: number): RgbaImage {
  const seed = seedOf(t, variant);
  const img = blank();
  const R = rampRgb(materialOf(t));
  const FOAM = rampRgb('foam');
  let landMask = 0;
  edge.across.forEach((u, k) => {
    if (u !== null && !isWaterTerrain(u)) landMask |= 1 << k;
  });
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      const shift = hash3(x >> 3, 0, seed) % 3;
      let c = tone(R, 1);
      if ((y + shift + variant) % 5 === 0 && ((x + y) & 7) < 6) c = tone(R, 2);
      else if (hash3(x, y, seed + 3) % 47 === 0) c = tone(R, 3);
      else if (hash3(x, y, seed + 4) % 19 === 0) c = tone(R, 0);
      put(img, x, y, c);
    }
  if (landMask)
    for (let y = 0; y < CLOSE_PX; y++)
      for (let x = 0; x < CLOSE_PX; x++) {
        const { d } = nearestEdge(landMask, x, y);
        if (d >= 3) continue; // foam is 2 or 3 px deep
        const depth = 2 + (hash3(x, y, seed + 5) % 2);
        if (d < depth) put(img, x, y, tone(FOAM, d === 0 ? 3 : hash3(x, y, seed + 6) % 3 === 0 ? 2 : 1));
      }
  if (landMask)
    for (let y = 0; y < CLOSE_PX; y++)
      for (let x = 0; x < CLOSE_PX; x++) {
        // the shore band, 2 px past the foam (distances 3 and 4)
        const { d, k } = nearestEdge(landMask, x, y);
        if (d >= 3 && d < 5) put(img, x, y, tone(R, shoreTone(k)));
      }
  return img;
}

/** Draws a river band through the tile centre, 2 to 4 px wide for levels 1 to 3, meandering by a pixel. */
export function paintRiver(img: RgbaImage, q: number, seed: number): void {
  if (q <= 0) return;
  const w = q + 1;
  const R = rampRgb('waterShallow');
  const top = CLOSE_PX / 2 - (w >> 1);
  for (let x = 0; x < CLOSE_PX; x++) {
    const wob = (hash3(x >> 2, 0, seed + 9) % 3) - 1;
    for (let k = 0; k < w; k++) {
      const edge = k === 0 || k === w - 1;
      const c = edge ? R[1] : hash3(x, k, seed + 10) % 4 === 0 ? R[3] : R[2];
      put(img, x, top + wob + k, c);
    }
  }
}
