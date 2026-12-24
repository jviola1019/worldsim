/**
 * The nature kit's scatter (style pass layer 2): which round decor sprites a tile carries, and where, in 32 px close-tile
 * offsets. Pure and hash-driven: the same tile hash gives the same decor, and nothing touches sim.rng. Blocked spots
 * (lots, streets, quays, water, buildings, wonders) are passed in and skipped; the tile's own sprites are the caller's.
 */
import { T, isWaterTerrain } from '../world/terrain';
import type { EraGroup } from './art/eraTheme';
import { NAT_DIMS } from './art/nature';
import { VEGETATION_SPRITES, vegVariants } from './art/vegetation';

/** Variants per nature kind: sprite id nat.<kind>.<variant>, variant 0 to count-1. */
export const NATURE_VARIANTS: Readonly<Record<string, number>> = {
  tree_broad: 6, tree_conifer: 4, tree_palm: 2, tree_jungle: 3, tree_dead: 1, tree_snow: 1,
  bush: 5, rock: 2, flowers: 2, tallgrass: 2, reeds: 1, pond: 1, mushroom: 1, cactus: 1,
  orchard: 1, hedgerow: 1, field: 1, avenue_tree: 1, planter: 1, crystal: 1,
  peak: 5, snowpeak: 5, hill: 4,
};
export const NATURE_KINDS: readonly string[] = Object.keys(NATURE_VARIANTS);

/** The kinds the mid tier draws: trees, ponds and the orchard, field and hedgerow rows. Rocks and the speckle kinds are close-only. */
const MID_DECOR = /^nat\.(tree_\w+|pond|orchard|field|hedgerow)\./;
export function isMidDecor(id: string): boolean {
  return MID_DECOR.test(id);
}

/** One decor sprite: its anchor (bottom centre) at px offset (x, y) inside a 32 × 32 close tile. */
export interface Decor { id: string; x: number; y: number }

/** The near-town kinds of each era group (fields and orchards from agriculture; avenues from industry; planted greens later). */
const FARM = ['orchard', 'hedgerow', 'field'];
const ERA_NEAR: Partial<Record<EraGroup, readonly string[]>> = {
  farmland: FARM, classical: FARM, medieval: FARM,
  industrial: ['avenue_tree'], modern: ['avenue_tree', 'planter'], digital: ['planter'], future: ['crystal'],
};

/** Ground kinds by terrain (no trees: those need the sim's tree look, see the trees flag). */
const GROUND: Partial<Record<number, readonly string[]>> = {
  [T.GRASS]: ['flowers', 'tallgrass', 'bush', 'rock'],
  [T.STEPPE]: ['tallgrass', 'bush', 'rock'],
  [T.SAVANNA]: ['tallgrass', 'rock', 'bush'],
  [T.DESERT]: ['rock', 'cactus'],
  [T.BEACH]: ['rock'],
  [T.FOREST]: ['mushroom', 'bush', 'flowers', 'rock'],
  [T.TAIGA]: ['mushroom', 'bush', 'rock'],
  [T.JUNGLE]: ['mushroom', 'bush', 'flowers', 'tallgrass'],
  [T.SWAMP]: ['reeds', 'pond', 'mushroom'],
  [T.TUNDRA]: ['rock', 'tallgrass'],
  [T.SNOW]: ['rock'],
  [T.HILLS]: ['rock', 'bush', 'tallgrass'],
  [T.VOLCANIC]: ['rock'],
  [T.ASH]: ['rock'],
};
/** The tree kind the sim's tree look draws as extra crowns, by terrain. */
const TREE: Partial<Record<number, string>> = {
  [T.GRASS]: 'tree_broad', [T.FOREST]: 'tree_broad', [T.HILLS]: 'tree_broad', [T.SAVANNA]: 'tree_broad',
  [T.TAIGA]: 'tree_conifer', [T.JUNGLE]: 'tree_jungle', [T.BEACH]: 'tree_palm', [T.SWAMP]: 'tree_dead',
  [T.SNOW]: 'tree_snow', [T.VOLCANIC]: 'tree_dead', [T.ASH]: 'tree_dead',
};

/** Ground slots, one per quadrant of the tile (anchor px); a fertile tile fills all four. Each is jittered across its quadrant. */
const SLOTS: readonly (readonly [number, number])[] = [[9, 10], [23, 11], [10, 23], [22, 24]];

/** A 32-bit mix of the tile hash and a slot index: the scatter's only randomness. */
function mix(h: number, k: number): number {
  let v = Math.imul(h ^ Math.imul(k + 1, 0x9e3779b1), 0x85ebca6b);
  v ^= v >>> 13;
  v = Math.imul(v, 0xc2b2ae35);
  v ^= v >>> 16;
  return v >>> 0;
}

/**
 * The decor of one tile. `fertility` (0 to 255, the tile's fert) sets how many ground slots fill (2 to 4). `nearTown`
 * adds one era kind from the group (none for wild). `trees` adds one extra tree crown when the sim shows trees on the tile.
 * `blocked(x, y)` is asked for each spot's px offset; a blocked spot draws nothing.
 */
export function natureScatter(
  biome: number,
  fertility: number,
  group: EraGroup,
  nearTown: boolean,
  h: number,
  blocked: (x: number, y: number) => boolean,
  trees = false,
): Decor[] {
  if (isWaterTerrain(biome) || biome === T.MOUNTAIN || biome === T.GLACIER) return [];
  const out: Decor[] = [];
  const ground = GROUND[biome] ?? [];
  const slots = Math.min(SLOTS.length, 2 + Math.floor(fertility / 96));
  for (let k = 0; k < slots && ground.length; k++) {
    const r = mix(h, k);
    const [sx, sy] = SLOTS[(k + (h >>> 5)) % SLOTS.length]; // a different corner first on each tile
    putDecor(out, blocked, ground[(r >>> 8) % ground.length], sx + (r % 13) - 6, sy + ((r >>> 4) % 9) - 4, r >>> 12);
  }
  if (trees && TREE[biome]) {
    const r = mix(h, 7);
    putDecor(out, blocked, TREE[biome]!, 16 + (r % 5) - 2, 13 + ((r >>> 4) % 3) - 1, r >>> 12);
  }
  const era = nearTown ? ERA_NEAR[group] : undefined;
  if (era) {
    const r = mix(h, 9);
    putDecor(out, blocked, era[(r >>> 8) % era.length], 16 + (r % 5) - 2, 24 + ((r >>> 4) % 3) - 1, r >>> 12);
  }
  return out;
}

/** The nature kit's drawing of the terrain table's plant kinds, and of peaks and hills; a kind not listed keeps its own veg.* sprite. */
const KIT_OF: Readonly<Record<string, string>> = {
  oak: 'tree_broad', birch: 'tree_broad', pine: 'tree_conifer', snowpine: 'tree_snow', palm: 'tree_palm', jungle: 'tree_jungle', deadtree: 'tree_dead',
  bush: 'bush', reeds: 'reeds', cactus: 'cactus', crystal: 'crystal', peak: 'peak', snowpeak: 'snowpeak', hill: 'hill',
};
interface TreeSprite { id: string; ax: number; w: number; lift: number }
const treeSprites = new Map<string, readonly TreeSprite[]>();
/** The sprites of one plant kind with the room they need round their base point (built once per kind). */
function treeSpritesOf(kind: string): readonly TreeSprite[] {
  let list = treeSprites.get(kind);
  if (!list) {
    const kit = KIT_OF[kind];
    list = kit
      ? KIND_IDS[kit].map(({ id, dim }) => ({ id, ax: dim.ax, w: dim.w, lift: dim.lift }))
      : Array.from({ length: vegVariants(kind) }, (_, v) => { const id = `veg.${kind}.${v}`, s = VEGETATION_SPRITES[id]; return { id, ax: s.ax ?? s.w >> 1, w: s.w, lift: s.h - 1 - (s.ay ?? s.h - 1) }; });
    treeSprites.set(kind, list);
  }
  return list;
}
/**
 * The trees (or peaks, or knolls) of one close tile at house scale: n small ones, each of its own kind, back to front. Each
 * takes the freest of six random spots, so they keep their distance without rows. Beside a road they stand on the two back
 * corners only. They may lean over the tile's border, but not where the chunk's canvas ends: its side columns and bottom row.
 */
export function treeStand(kinds: readonly string[], n: number, h: number, col: number, row: number, road = false): Decor[] {
  const out: Decor[] = [];
  for (let k = 0; k < n; k++) {
    const r = mix(h, 21 + k), list = treeSpritesOf(kinds[(r >>> 6) % kinds.length]), s = list[(r >>> 12) % list.length];
    let x = (k ? 23 : 8) + (r % 7) - 3, y = 11 + ((r >>> 3) % 7) - 3;
    for (let c = 0, best = -1; c < 6 && !road; c++) {
      const q = mix(h, 40 + k * 6 + c), cx = q & 31, cy = (q >>> 5) & 31;
      const room = out.reduce((d, o) => Math.min(d, (o.x - cx) ** 2 + (o.y - cy) ** 2), 9999);
      if (room > best) { best = room; x = cx; y = cy; }
    }
    if (col === 0) x = Math.max(x, s.ax);
    if (col === 7) x = Math.min(x, 32 + s.ax - s.w);
    if (row === 7) y = Math.min(y, 31 - s.lift);
    out.push({ id: s.id, x, y });
  }
  return out.sort((p, q) => p.y - q.y);
}

/** The blocked test for a tile that is not blocked (decorBlocked is per tile, so the caller checks it once and passes this). */
export const noSpotBlocked = (): boolean => false;

/** Each kind's sprite ids with their dimensions, built once so the scatter's hot loop makes no strings. */
const KIND_IDS: Readonly<Record<string, readonly { id: string; dim: (typeof NAT_DIMS)[string] }[]>> = Object.fromEntries(
  NATURE_KINDS.map((k) => [k, Array.from({ length: NATURE_VARIANTS[k] }, (_, v) => { const id = `nat.${k}.${v}`; return { id, dim: NAT_DIMS[id] }; })]),
);

/** Adds one sprite, clamped so the sprite and its cast stay inside the tile (review focus 4); a blocked spot draws nothing. */
function putDecor(out: Decor[], blocked: (x: number, y: number) => boolean, kind: string, x0: number, y0: number, r: number): void {
  const list = KIND_IDS[kind];
  const e = list[r % list.length];
  const x = Math.min(Math.max(x0, e.dim.ax), 32 + e.dim.ax - e.dim.w);
  const y = Math.min(Math.max(y0, e.dim.h - 1 - e.dim.lift), 31 - e.dim.lift);
  if (blocked(x, y)) return;
  out.push({ id: e.id, x, y });
}

/** Whether a settlement with a building lies within 4 tiles of tile (x, y): the era kinds show near towns only. */
export function nearTownOf(m: { w: number; h: number; inBounds(x: number, y: number): boolean; idx(x: number, y: number): number; bld: Uint16Array | Uint8Array; settle: Uint16Array }, x: number, y: number): boolean {
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      if (!m.inBounds(x + dx, y + dy)) continue;
      const j = m.idx(x + dx, y + dy);
      if (m.bld[j] && m.settle[j]) return true;
    }
  return false;
}

/** The fields the near-town mask reads: the map's size, buildings and settlement ids. */
export interface NearTownSource { w: number; h: number; bld: ArrayLike<number>; settle: ArrayLike<number> }

/**
 * nearTownOf for every tile at once (1 where true): a settled building within 4 tiles, from two sliding-window sums
 * (a row pass, then a column pass). O(w·h), so the decor passes read a byte per tile instead of 81 probes.
 */
export function buildNearTownMask(m: NearTownSource): Uint8Array {
  const { w, h, bld, settle } = m;
  const R = 4;
  const src = new Uint8Array(w * h);
  for (let j = 0; j < w * h; j++) src[j] = bld[j] && settle[j] ? 1 : 0;
  const rows = new Uint8Array(w * h); // count of sources in [x-R, x+R] on this row (at most 9)
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let s = 0;
    for (let x = 0; x <= Math.min(R, w - 1); x++) s += src[row + x];
    for (let x = 0; x < w; x++) {
      if (x > 0) {
        if (x + R < w) s += src[row + x + R];
        if (x - R - 1 >= 0) s -= src[row + x - R - 1];
      }
      rows[row + x] = s;
    }
  }
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = 0; y <= Math.min(R, h - 1); y++) s += rows[y * w + x];
    for (let y = 0; y < h; y++) {
      if (y > 0) {
        if (y + R < h) s += rows[(y + R) * w + x];
        if (y - R - 1 >= 0) s -= rows[(y - R - 1) * w + x];
      }
      out[y * w + x] = s > 0 ? 1 : 0;
    }
  }
  return out;
}

// shortcut: mask refreshes once per year or on a settlement-count change; upgrade if the lag shows
const maskCache = new WeakMap<object, { key: string; mask: Uint8Array }>();
/**
 * The mask for the sim's map, rebuilt once per calendar year or when the settlement count changes. It reads buildings and
 * settlement ids only (no era), so an era change does not rebuild it.
 */
export function nearTownMaskOf(sim: { w: { map: NearTownSource; settlements: { size: number } }; year: number }): Uint8Array {
  const m = sim.w.map;
  const key = `${sim.year}:${sim.w.settlements.size}`;
  const hit = maskCache.get(m);
  if (hit && hit.key === key) return hit.mask;
  const mask = buildNearTownMask(m);
  maskCache.set(m, { key, mask });
  return mask;
}

/** Where a decor sprite is drawn: its body base is the point, so the sprite's bottom (its cast) sits `lift` px lower. */
export function decorAnchor(d: Decor): { x: number; y: number } {
  return { x: d.x, y: d.y + (NAT_DIMS[d.id]?.lift ?? 0) }; // a veg.* sprite has its own anchor
}
