/**
 * The nature kit's scatter (style pass layer 2): which round decor sprites a tile carries, and where, in 32 px close-tile
 * offsets. Pure and hash-driven: the same tile hash gives the same decor, and nothing touches sim.rng. Blocked spots
 * (lots, streets, quays, water, buildings, wonders) are passed in and skipped; the tile's own sprites are the caller's.
 */
import { T, isWaterTerrain } from '../world/terrain';
import type { EraGroup } from './art/eraTheme';
import { NAT_DIMS } from './art/nature';

/** Variants per nature kind: sprite id nat.<kind>.<variant>, variant 0 to count-1. */
export const NATURE_VARIANTS: Readonly<Record<string, number>> = {
  tree_broad: 3, tree_conifer: 2, tree_palm: 1, tree_jungle: 1, tree_dead: 1, tree_snow: 1,
  bush: 2, rock: 2, flowers: 2, tallgrass: 2, reeds: 1, pond: 1, mushroom: 1, cactus: 1,
  orchard: 1, hedgerow: 1, field: 1, avenue_tree: 1, planter: 1, crystal: 1,
};
export const NATURE_KINDS: readonly string[] = Object.keys(NATURE_VARIANTS);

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
  // the point is the body's base; clamp so the sprite and its cast stay inside the tile (review focus 4)
  const put = (kind: string, x0: number, y0: number, r: number) => {
    const id = `nat.${kind}.${r % NATURE_VARIANTS[kind]}`;
    const dim = NAT_DIMS[id];
    const x = Math.min(Math.max(x0, dim.ax), 32 + dim.ax - dim.w);
    const y = Math.min(Math.max(y0, dim.h - 1 - dim.lift), 31 - dim.lift);
    if (blocked(x, y)) return;
    out.push({ id, x, y });
  };
  const ground = GROUND[biome] ?? [];
  const slots = Math.min(SLOTS.length, 2 + Math.floor(fertility / 96));
  for (let k = 0; k < slots && ground.length; k++) {
    const r = mix(h, k);
    const [sx, sy] = SLOTS[k];
    put(ground[(r >>> 8) % ground.length], sx + (r % 13) - 6, sy + ((r >>> 4) % 9) - 4, r >>> 12);
  }
  if (trees && TREE[biome]) {
    const r = mix(h, 7);
    put(TREE[biome]!, 16 + (r % 5) - 2, 13 + ((r >>> 4) % 3) - 1, r >>> 12);
  }
  const era = nearTown ? ERA_NEAR[group] : undefined;
  if (era) {
    const r = mix(h, 9);
    put(era[(r >>> 8) % era.length], 16 + (r % 5) - 2, 24 + ((r >>> 4) % 3) - 1, r >>> 12);
  }
  return out;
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

/** Where a decor sprite is drawn: its body base is the point, so the sprite's bottom (its cast) sits `lift` px lower. */
export function decorAnchor(d: Decor): { x: number; y: number } {
  return { x: d.x, y: d.y + NAT_DIMS[d.id].lift };
}
