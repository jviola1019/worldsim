/**
 * Edge masks and the land edge blend. A mask bit is set when the neighbour in that direction belongs to a
 * different group. The mask does not say which group is across, so land transitions use a generic target ramp.
 */
import { hash3 } from '../../core/rng';
import type { Material } from '../art/palette';
import type { RgbaImage } from '../art/raster';
import { CLOSE_PX, groupOf, materialOf, put, rampRgb, seedOf, tone, type Group } from './terrain';
import type { TerrainId } from '../../world/terrain';

/** Bits, in the order N, NE, E, SE, S, SW, W, NW. */
export const N = 1;
export const NE = 2;
export const E = 4;
export const SE = 8;
export const S = 16;
export const SW = 32;
export const W = 64;
export const NW = 128;

const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];

/** Off-map neighbours count as the same group, so the map border never gets an edge. */
export function edgeMask(terrain: Uint8Array, w: number, h: number, x: number, y: number): number {
  const g = groupOf(terrain[y * w + x] as TerrainId);
  let m = 0;
  for (let k = 0; k < 8; k++) {
    const nx = x + DX[k];
    const ny = y + DY[k];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (groupOf(terrain[ny * w + nx] as TerrainId) !== g) m |= 1 << k;
  }
  return m;
}

/** Pixel distance from (x, y) to the nearest edge or corner that the mask marks; 99 when no bit is set. */
export function edgeDistance(mask: number, x: number, y: number): number {
  const last = CLOSE_PX - 1;
  const dN = y;
  const dE = last - x;
  const dS = last - y;
  const dW = x;
  let best = 99;
  if (mask & N) best = Math.min(best, dN);
  if (mask & NE) best = Math.min(best, Math.max(dN, dE));
  if (mask & E) best = Math.min(best, dE);
  if (mask & SE) best = Math.min(best, Math.max(dS, dE));
  if (mask & S) best = Math.min(best, dS);
  if (mask & SW) best = Math.min(best, Math.max(dS, dW));
  if (mask & W) best = Math.min(best, dW);
  if (mask & NW) best = Math.min(best, Math.max(dN, dW));
  return best;
}

/** Land groups blend their border toward this ramp. Water is handled by foam, not by a blend. */
const EDGE_TARGET: Partial<Record<Group, Material>> = { sand: 'soil', open: 'soil', wood: 'soil', rock: 'stone', ice: 'ice' };
/** Chance in percent that a pixel at distance d (0..4) takes the target shade. */
const EDGE_PROB = [90, 70, 50, 30, 15];

/**
 * Blend the land border toward the transition ramp by dithering. A pixel takes the target shade of the same
 * relative lightness, so only ramp colours appear. Rock and ice get a dark 1 px seam on the masked edge.
 */
export function applyEdges(img: RgbaImage, t: TerrainId, mask: number, variant: number): void {
  const g = groupOf(t);
  const target = EDGE_TARGET[g];
  if (!mask || target === undefined) return;
  const own = rampRgb(materialOf(t));
  const to = rampRgb(target);
  const seam = g === 'rock' || g === 'ice';
  const seed = seedOf(t, variant);
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      const d = edgeDistance(mask, x, y);
      if (d >= EDGE_PROB.length) continue;
      if (seam && d === 0) {
        put(img, x, y, own[0]);
        continue;
      }
      if (hash3(x, y, seed + 11) % 100 >= EDGE_PROB[d]) continue;
      const o = (y * img.width + x) * 4;
      let i = -1;
      for (let k = 0; k < own.length && i < 0; k++)
        if (own[k][0] === img.data[o] && own[k][1] === img.data[o + 1] && own[k][2] === img.data[o + 2]) i = k;
      if (i >= 0) put(img, x, y, tone(to, Math.round((i * (to.length - 1)) / (own.length - 1))));
    }
}
