/**
 * The mid tier's decor for one render chunk (style pass layer 2, fix round 2). Pure: it reads the sim and never writes it.
 *
 * A decor sprite is kept only when its whole drawn footprint (body plus cast) covers no blocked tile (streets, lots,
 * quays, water, buildings, vents: decorBlocked), on its own tile or across a chunk edge. So no street is ever painted
 * over by a crown, whatever order the chunks are drawn in. The footprint is the sprite drawn at its anchor: its top-left
 * is (x - ax, y - (h - 1)) and its size is w × h (nature sprites anchor at the bottom centre, see NAT_DIMS).
 */
import type { Sim } from '../sim/context';
import { CHUNK } from '../sim/context';
import { TILE } from './camera';
import { TERRAIN, T } from '../world/terrain';
import { hash3 } from '../core/rng';
import { HAZARD, type TileMap } from '../world/tilemap';
import { decorBlocked } from './closeLayer';
import { tileEraGroup } from './art/eraTheme';
import { NAT_DIMS } from './art/nature';
import { PEAK_LOOKS, TERRAIN_SPRITES } from './art/terrain';
import { decorAnchor, isMidDecor, natureScatter, nearTownMaskOf, noSpotBlocked } from './natureScatter';

/** One mid decor sprite: its id and its anchor point in chunk pixels (the pad rows above the chunk included). */
export interface MidDecor { id: string; px: number; py: number }

/**
 * The mid decor of chunk k (`pad` rows of overhang above it), with every sprite whose footprint covers a blocked tile
 * dropped. A blocked tile has no decor of its own, as before.
 */
export function midDecorOf(sim: Sim, k: number, pad: number): MidDecor[] {
  const m = sim.w.map;
  const cx = Math.ceil(m.w / CHUNK);
  const x0 = (k % cx) * CHUNK, y0 = Math.floor(k / cx) * CHUNK;
  const x1 = Math.min(m.w, x0 + CHUNK), y1 = Math.min(m.h, y0 + CHUNK);
  const near = nearTownMaskOf(sim);
  const out: MidDecor[] = [];
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = y * m.w + x;
      if (m.bld[i] || TERRAIN[m.terrain[i]].water || m.terrain[i] === T.MOUNTAIN || m.hazard[i] & HAZARD.VENT) continue;
      if (m.terrain[i] === T.HILLS && hash3(x, y, 11) % 3 === 0) continue;
      // a blocked tile has no decor (decorBlocked is per tile), so it skips the scatter
      if (decorBlocked(m, i)) continue;
      const trees = sim.vegShown[i] >= 2 && !m.fire[i];
      for (const d of natureScatter(m.terrain[i], m.fert[i], tileEraGroup(sim, i), near[i] === 1, hash3(x, y, 13), noSpotBlocked, trees)) {
        if (!isMidDecor(d.id)) continue;
        const item: MidDecor = { id: d.id, px: (x - x0) * TILE + d.x / 4, py: (y - y0) * TILE + pad + d.y / 4 + (decorAnchor(d).y - d.y) };
        if (footprintClear(m, x0, y0, pad, item)) out.push(item);
      }
    }
  return out;
}

/**
 * The peak on a mountain tile (null: bare rock, or a road's pass), moved (dx, dy) px from the tile's foot. Low where the range
 * ends or a building stands beside it, middling or tall inside. Neighbours never match: down a column the three drawings take turns
 * (each column starts with its own), and side by side the heights differ. A peak leans over its tile, but never over the chunk's canvas.
 */
export function midPeak(m: TileMap, x: number, y: number): { id: string; dx: number; dy: number } | null {
  const i = y * m.w + x, rock = (a: number, b: number) => !m.inBounds(a, b) || (m.terrain[b * m.w + a] === T.MOUNTAIN && !m.bld[b * m.w + a]);
  if (!m.inBounds(x, y) || m.terrain[i] !== T.MOUNTAIN || m.roadTier(i) > 0 || m.railTier(i) > 0) return null;
  const h = hash3(x, y, 11), look = (y + (hash3(x, 0, 12) % PEAK_LOOKS)) % PEAK_LOOKS;
  let inner = true;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) inner &&= rock(x + a, y + b);
  if (inner && h % 10 < 3) return null;
  const id = `mtn.${m.temp[i] < 2 ? 'snowpeak' : 'peak'}.${inner ? (h % 10 < 7 ? 'm' : 't') : 'l'}${look}`;
  const { w, ax = w >> 1 } = TERRAIN_SPRITES[id], col = (x % CHUNK) * TILE + TILE / 2;
  const dx = Math.min(CHUNK * TILE - w + ax - col, Math.max(ax - col, ((h >>> 4) % 5) - 2));
  return { id, dx, dy: -(x % 2) - ((h >>> 8) & 2) };
}

/** Whether no map tile under the sprite's footprint is blocked (tiles outside the map are not covered). */
function footprintClear(m: TileMap, x0: number, y0: number, pad: number, item: MidDecor): boolean {
  const dim = NAT_DIMS[item.id];
  if (!dim) return true;
  const left = Math.round(item.px) - dim.ax, top = Math.round(item.py) - (dim.h - 1);
  // chunk-local cells (rows shifted by the pad), then global tiles
  const cx0 = Math.floor(left / TILE), cx1 = Math.floor((left + dim.w - 1) / TILE);
  const cy0 = Math.floor((top - pad) / TILE), cy1 = Math.floor((top + dim.h - 1 - pad) / TILE);
  for (let cy = cy0; cy <= cy1; cy++)
    for (let cxx = cx0; cxx <= cx1; cxx++) {
      const gx = x0 + cxx, gy = y0 + cy;
      if (gx < 0 || gy < 0 || gx >= m.w || gy >= m.h) continue;
      if (decorBlocked(m, gy * m.w + gx)) return false;
    }
  return true;
}
