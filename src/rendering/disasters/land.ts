/** The map as the disaster painters see it: tile facts, the struck ground with soft edges, and the distance to the shore. */
import { TILE } from '../camera';
import { isOpenWork } from '../fields';
import { T } from '../../world/terrain';
import type { TileMap } from '../../world/tilemap';
import { B } from '../../civilizations/buildingTypes';
import { BUILT, HIGH, OUTSIDE, WATER, WORKED, clamp, type Land } from './scene';

const SHORE_REACH = 7; // tiles

/** The land inside a box of world px. `tiles`: the struck tiles (absent: every land tile). It is read once, when the disaster starts. */
export function landOf(m: TileMap, x0: number, y0: number, x1: number, y1: number, tiles?: ReadonlySet<number>): Land {
  const tx0 = Math.floor(x0 / TILE) - 2, ty0 = Math.floor(y0 / TILE) - 2, w = Math.ceil(x1 / TILE) + 2 - tx0, h = Math.ceil(y1 / TILE) + 2 - ty0;
  const bits = new Uint8Array(w * h), hit = new Float32Array(w * h);
  const isLand = (x: number, y: number) => m.inBounds(x, y) && m.isLand(m.idx(x, y));
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = tx0 + i, y = ty0 + j;
      if (!m.inBounds(x, y)) { bits[j * w + i] = OUTSIDE; continue; }
      const k = m.idx(x, y), b = m.bld[k];
      const land = m.isLand(k);
      bits[j * w + i] = (land ? 0 : WATER) | (m.terrain[k] === T.HILLS || m.terrain[k] === T.MOUNTAIN ? HIGH : 0) | (!b || b === B.RUINS || b === B.CRATER ? 0 : isOpenWork(b) ? WORKED : BUILT);
      if (land) { if (!tiles || tiles.has(k)) hit[j * w + i] = 1; continue; }
      // open water beside struck ground counts as struck, so floodwater meets the shore instead of thinning out before it
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (isLand(x + u, y + v) && (!tiles || tiles.has(m.idx(x + u, y + v)))) hit[j * w + i] = 1;
    }
  /** A tile grid read between tile centres. */
  const between = (g: Float32Array, x: number, y: number): number => {
    const u = clamp(x / TILE - 0.5 - tx0, 0, w - 1.001), v = clamp(y / TILE - 0.5 - ty0, 0, h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * w + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + w] * (1 - a) + g[k + w + 1] * a) * b;
  };
  let coast: Float32Array | undefined;
  const coastGrid = (): Float32Array => {
    const g = new Float32Array(w * h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const land = isLand(tx0 + i, ty0 + j);
        let best = SHORE_REACH + 1;
        for (let v = -SHORE_REACH; v <= SHORE_REACH; v++) for (let u = -SHORE_REACH; u <= SHORE_REACH; u++) {
          const x = tx0 + i + u, y = ty0 + j + v;
          if (m.inBounds(x, y) && isLand(x, y) !== land) best = Math.min(best, Math.hypot(u, v));
        }
        g[j * w + i] = (land ? 1 : -1) * (best - 0.5) * TILE;
      }
    return g;
  };
  return {
    at: (x, y) => { const u = x / TILE - tx0, v = y / TILE - ty0; return u < 0 || v < 0 || u >= w || v >= h ? OUTSIDE : bits[(v | 0) * w + (u | 0)]; },
    struck: (x, y) => between(hit, x, y),
    shore: (x, y) => between((coast ??= coastGrid()), x, y),
  };
}
