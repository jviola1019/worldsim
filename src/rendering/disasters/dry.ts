/** Where the ground looks dried out: a drought shows on the land for as long as the rain stays away. */
import type { ClimateState } from '../../sim/types';
import type { TileMap } from '../../world/tilemap';
import { fbm } from './noise';
import { clamp } from './scene';

/** The rain (-1 to 1) of a climate cell at which its ground cracks. Ordinary weather stays above it. */
export const DRY_SHOWN = -0.6;

/** The dried-out land tiles, with a natural edge: the rain is read between the middles of the climate's coarse cells. Empty unless a cell is as dry as DRY_SHOWN. */
export function dryTiles(m: TileMap, c: Pick<ClimateState, 'rain' | 'cellsX' | 'cellsY' | 'cellSize'>): Set<number> {
  const dry = new Set<number>(), { rain, cellsX, cellsY, cellSize } = c;
  if (!rain.some((v) => v <= DRY_SHOWN)) return dry;
  for (let i = 0; i < m.n; i++) {
    if (!m.isLand(i)) continue;
    const x = m.xOf(i), y = m.yOf(i), u = clamp((x + 0.5) / cellSize - 0.5, 0, cellsX - 1), v = clamp((y + 0.5) / cellSize - 0.5, 0, cellsY - 1);
    const a = Math.min(u | 0, Math.max(0, cellsX - 2)), b = Math.min(v | 0, Math.max(0, cellsY - 2)), p = u - a, q = v - b, k = b * cellsX + a, e = cellsX > 1 ? 1 : 0, s = cellsY > 1 ? cellsX : 0;
    const here = (rain[k] * (1 - p) + rain[k + e] * p) * (1 - q) + (rain[k + s] * (1 - p) + rain[k + s + e] * p) * q;
    if (here + (fbm(x / 5, y / 5, 61) - 0.5) * 0.5 <= DRY_SHOWN * 0.75) dry.add(i);
  }
  return dry;
}
