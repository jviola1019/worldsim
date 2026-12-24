/**
 * Soft city edges (owner, art review 2026-12-23): where a city block meets land, its flat grounds fade out pixel by pixel
 * with the coast's falling chances, so the land painted underneath shows through; where two blocks with different grounds
 * meet without a street between them, each takes some of the other's colour. Bushes, grass and saplings grow on both
 * sides of the border. Pure and hash-driven: nothing here touches sim.rng.
 */
import { hash3 } from '../core/rng';
import { T, isWaterTerrain } from '../world/terrain';
import { BLDF, type TileMap } from '../world/tilemap';
import { NAT_DIMS } from './art/nature';
import { isDetailTile } from './cityBlocks';
import { NATURE_VARIANTS, type Decor } from './natureScatter';
import { E, N, S, W, nearestEdge } from './painters/edges';

const PX = 32;
const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
/** Chance in percent that a ground pixel d px from land is left out (the coast's chances, painters/edges.ts). */
const FADE = [90, 70, 50, 30, 15];
/** Chance that a pixel d px from another block's ground takes its colour: both sides do it, so it starts at a half. */
const BLEND = [50, 35, 20, 10];

/** True where the close view paints city ground: a district block, or the plaza of a 2×2 building. */
const isCityGround = (m: TileMap, i: number): boolean => isDetailTile(m, i) || (!!m.settle[i] && !!(m.bldFlags[i] & BLDF.PART));

/** The sides (bits N, NE, E, SE, S, SW, W, NW as in painters/edges.ts) of tile (x, y) for which `hit` holds. */
export function sides(m: TileMap, x: number, y: number, hit: (j: number) => boolean): number {
  let mask = 0;
  for (let k = 0; k < 8; k++) if (m.inBounds(x + DX[k], y + DY[k]) && hit(m.idx(x + DX[k], y + DY[k]))) mask |= 1 << k;
  return mask;
}
/** The sides on which a tile meets land: not water, not a city tile, and not what `except` names (fields next to a field). */
export const landSides = (m: TileMap, x: number, y: number, except?: (j: number) => boolean): number => sides(m, x, y, (j) => !isWaterTerrain(m.terrain[j]) && !isCityGround(m, j) && !except?.(j));
/** The sides on which a land tile meets the city. */
export const citySides = (m: TileMap, x: number, y: number): number => sides(m, x, y, (j) => isCityGround(m, j));

const HOLES = new Map<number, Uint8Array>();
/** The pixels of a block that its flat grounds leave out (1) for its land sides: one of four patterns, by tile hash. Null: none. */
export function fadeHoles(land: number, h: number): Uint8Array | null {
  if (!land) return null;
  const key = land * 4 + (h & 3);
  let out = HOLES.get(key);
  if (!out) {
    out = new Uint8Array(PX * PX);
    for (let y = 0; y < PX; y++)
      for (let x = 0; x < PX; x++) {
        const { d, k } = nearestEdge(land, x, y);
        if (k >= 0 && d < FADE.length && hash3(x, y, 1301 + (h & 3)) % 100 < FADE[Math.floor(d)]) out[y * PX + x] = 1;
      }
    HOLES.set(key, out);
  }
  return out;
}

/** fillRect of a block-local rectangle that leaves the holes out: whole rows are merged, holed rows are drawn in runs. */
export function softFill(ctx: CanvasRenderingContext2D, ox: number, oy: number, x: number, y: number, w: number, h: number, holes: Uint8Array | null): void {
  if (!holes) { ctx.fillRect(ox + x, oy + y, w, h); return; }
  const x1 = Math.min(PX, x + w), y1 = Math.min(PX, y + h);
  let full = -1; // first row of the current run of rows without a hole
  for (let b = y; b <= y1; b++) {
    let holed = b === y1;
    for (let a = x; a < x1 && !holed; a++) holed = holes[b * PX + a] === 1;
    if (!holed) { if (full < 0) full = b; continue; }
    if (full >= 0) { ctx.fillRect(ox + x, oy + full, w, b - full); full = -1; }
    if (b === y1) break;
    for (let a = x; a < x1; a++) {
      if (holes[b * PX + a]) continue;
      const from = a;
      while (a < x1 && !holes[b * PX + a]) a++;
      ctx.fillRect(ox + from, oy + b, a - from, 1);
    }
  }
}

/** Dots of a neighbour block's ground along side k (0 N, 2 E, 4 S, 6 W), skipping the pixels `skip` names (streets). */
export function blendSide(ctx: CanvasRenderingContext2D, ox: number, oy: number, k: 0 | 2 | 4 | 6, ground: string, h: number, skip: (x: number, y: number) => boolean): void {
  ctx.fillStyle = ground;
  for (let d = 0; d < BLEND.length; d++)
    for (let t = 0; t < PX; t++) {
      const x = k === 2 ? PX - 1 - d : k === 6 ? d : t, y = k === 0 ? d : k === 4 ? PX - 1 - d : t;
      if (hash3(x, y, h) % 100 < BLEND[d] && !skip(x, y)) ctx.fillRect(ox + x, oy + y, 1, 1);
    }
}

const ids = (...kinds: string[]): string[] => kinds.flatMap((k) => Array.from({ length: NATURE_VARIANTS[k] }, (_, v) => `nat.${k}.${v}`));
const LUSH = [...ids('bush', 'flowers', 'tallgrass'), 'nat.tree_broad.5'];
const COLD = [...ids('bush', 'tallgrass'), 'nat.tree_conifer.2'];
const BARE = ids('tallgrass', 'rock');
/** What grows at a city's edge, by the land under it. Terrains not listed (ash, volcanic, alien) get nothing. */
const EDGE_PLANTS: Partial<Record<number, readonly string[]>> = {
  [T.GRASS]: LUSH, [T.FOREST]: LUSH, [T.JUNGLE]: LUSH, [T.SAVANNA]: LUSH, [T.STEPPE]: LUSH, [T.HILLS]: LUSH,
  [T.SWAMP]: [...ids('bush', 'tallgrass'), 'nat.reeds.0'], [T.TAIGA]: COLD, [T.TUNDRA]: COLD,
  [T.SNOW]: ['nat.tree_conifer.2', 'nat.rock.0'], [T.BEACH]: BARE, [T.DESERT]: [...BARE, 'nat.cactus.0'],
};

/** Plants along the masked straight sides of a tile: up to three a side, inside the tile, none whose box `blocked` rejects. */
export function edgePlants(biome: number, mask: number, h: number, blocked: (x: number, y: number, w: number, h: number) => boolean): Decor[] {
  const list = EDGE_PLANTS[biome];
  const out: Decor[] = [];
  if (!list) return out;
  [N, E, S, W].forEach((side, s) => {
    if (!(mask & side)) return;
    for (let n = 0; n < 3; n++) {
      const r = hash3(h, s * 3 + n, 1307);
      if (r % 100 >= 70) continue;
      const id = list[(r >>> 8) % list.length];
      const dim = NAT_DIMS[id];
      const along = 5 + n * 10 + ((r >>> 16) % 5), deep = (r >>> 20) % 4;
      // the anchor is the bottom centre of the body; the cast below it stays inside the tile too
      const x0 = side === E ? 27 - deep : side === W ? 4 + deep : along;
      const y0 = side === N ? dim.h - 1 - dim.lift + deep : side === S ? 31 - deep : along + 4;
      const x = Math.min(Math.max(x0, dim.ax), PX + dim.ax - dim.w), y = Math.min(Math.max(y0, dim.h - 1 - dim.lift), PX - 1 - dim.lift);
      if (!blocked(x - dim.ax, y + dim.lift - dim.h + 1, dim.w, dim.h)) out.push({ id, x, y });
    }
  });
  return out.sort((a, b) => a.y - b.y);
}
