/**
 * Close-zoom art (art part 1): keys, facing, the hand-drawn fallback resolver and the style-bible lint.
 *
 * A hand-drawn id is used only when the atlas holds it. Otherwise the draw site keeps today's sprite path, so a type
 * or tier without art is never a hole. Keys: lot homes `lot.<kind>.<band>.<v>.<facing>`; every other building
 * `bld32.<TYPE>.<tier>.<facing>`. Facing is front (door on the street side) or back; nothing is mirrored.
 */
import type { SpriteDef } from './types';
import { PALETTE, SHADOW_KEY, TEAM_KEYS, outlineKeys } from './palette';
import { BLOCK, type BlockPlan, type Lot, type StreetSeg } from '../cityBlocks';
import type { TileMap } from '../../world/tilemap';
import type { BuildingKey } from '../../civilizations/buildingTypes';

export type Facing = 'front' | 'back';

/** A street counts as touching a lot edge within this many px (lots sit 0-2 px inside their block's streets). */
const TOUCH = 2;
/** Team colour keys may cover at most this share of a sprite's opaque pixels (style bible §4, §3). */
const TEAM_LIMIT = 0.15;
/**
 * Hook for the registry test: the number of close-art ids the sheets must hold. Slice 1 (housing) raises it to its count,
 * so the test then asserts the art exists rather than passing on an empty set. Slice 2 (new buildings) adds 50: 70 + 50.
 * Slice 3 (civic and commerce, Task 10) adds 96 (48 tiers, two facings): 120 + 96.
 * Slice 4 (industry, energy, military, transport and special, Task 11) adds 136 (68 tiers, two facings): 216 + 136.
 */
export const CLOSE_ART_MIN_IDS = 352;

const BLD32_RE = /^bld32\.([A-Z_]+)\.(\d)\.(front|back)$/;
const LOT_HOME_RE = /^lot\.(hut|house|rowhouse|apartment|tower)\.[abcd]\.\d+\.(front|back)$/;

/** The close-art ids in a sprite registry: every bld32 grid and every hand-drawn lot home. */
export function closeArtIds(sprites: Readonly<Record<string, unknown>>): string[] {
  return Object.keys(sprites).filter((id) => BLD32_RE.test(id) || LOT_HOME_RE.test(id));
}

/**
 * Streets of the north and west neighbour blocks that border this block's north and west edges, in this block's
 * coordinates (y or x negative). Only a neighbour that is a city block has one: its S street (north) and E street (west).
 */
export function northWestStreets(north: BlockPlan | null, west: BlockPlan | null): StreetSeg[] {
  const out: StreetSeg[] = [];
  for (const s of north?.streets ?? []) if (s.w === BLOCK && s.y > 0) out.push({ ...s, y: s.y - BLOCK });
  for (const s of west?.streets ?? []) if (s.h === BLOCK && s.x > 0) out.push({ ...s, x: s.x - BLOCK });
  return out;
}

/**
 * Facing of a lot: front if a street touches its south, east or west edge; back if only north; front if none.
 * `neighbour` holds the north and west neighbours' streets (northWestStreets): a lot whose only street is a neighbour's
 * north street is back.
 */
export function lotFacing(plan: BlockPlan, lot: Lot, neighbour: readonly StreetSeg[] = []): Facing {
  let north = false;
  const near = (gap: number) => gap >= 0 && gap <= TOUCH;
  for (const s of [...plan.streets, ...neighbour]) {
    const overlapX = s.x < lot.x + lot.w && lot.x < s.x + s.w;
    const overlapY = s.y < lot.y + lot.h && lot.y < s.y + s.h;
    if (overlapX && near(s.y - (lot.y + lot.h))) return 'front'; // south
    if (overlapY && near(s.x - (lot.x + lot.w))) return 'front'; // east
    if (overlapY && near(lot.x - (s.x + s.w))) return 'front'; // west
    if (overlapX && near(lot.y - (s.y + s.h))) north = true;
  }
  return north ? 'back' : 'front';
}

/** Facing of a lone tile: back if the only adjacent road is north of it, else front. */
export function tileFacing(m: TileMap, i: number): Facing {
  const x = m.xOf(i), y = m.yOf(i);
  const road = (dx: number, dy: number) => m.inBounds(x + dx, y + dy) && m.roadTier(m.idx(x + dx, y + dy)) > 0;
  return road(0, -1) && !road(0, 1) && !road(1, 0) && !road(-1, 0) ? 'back' : 'front';
}

/** The hand-drawn home for a lot sprite id, or the id itself when none exists. */
export function closeLotId(atlas: { has(id: string): boolean }, lotSprite: string, facing: Facing): string {
  const id = `${lotSprite}.${facing}`;
  return atlas.has(id) ? id : lotSprite;
}

/** bld32 id for a type, tier and facing (nearest lower tier first), or null to use today's scaled sprite. */
export function closeBuildingId(atlas: { has(id: string): boolean }, key: BuildingKey, tier: number, facing: Facing): string | null {
  for (let t = Math.min(7, tier); t >= 0; t--) {
    const id = `bld32.${key}.${t}.${facing}`;
    if (atlas.has(id)) return id;
  }
  return null;
}

/** The fraction of the ideal 2 px cast that must be shadow-keyed (a stepped or notched silhouette may leave a few cells bare). */
const CAST_COVERAGE = 0.75;

/**
 * Style-bible checks on one sprite: returns the broken rules (empty when it passes).
 * Shadow rule (§2): the close-tier shadow is SHADOW_KEY, a hard cast down-right. Per frame, the ideal cast is the body
 * shifted by (2, 2) minus the body, clipped to the sprite. At least CAST_COVERAGE of it must be shadow, and every shadow
 * cell must lie in the body shifted by (1 or 2, 1 or 2): nothing may fall outside a 1–2 px down-right cast.
 */
export function lintCloseSprite(id: string, def: SpriteDef, limits: { maxW: number; maxH: number }): string[] {
  const problems: string[] = [];
  const outline = outlineKeys();
  const badKeys = new Set<string>();
  let opaque = 0, team = 0, edge = false, shadowAny = false, coverageFail = false, outsideFail = false;
  for (const frame of def.frames) {
    const cell = (x: number, y: number) => (y >= 0 && y < def.h && x >= 0 && x < def.w ? frame[y]?.[x] ?? '.' : '.');
    const isBody = (x: number, y: number) => {
      const c = cell(x, y);
      return c !== '.' && c !== SHADOW_KEY;
    };
    let ideal = 0, hit = 0, outside = 0, shadowHere = false, bodyHere = false;
    for (let y = 0; y < def.h; y++)
      for (let x = 0; x < def.w; x++) {
        const ch = cell(x, y);
        if (isBody(x, y)) bodyHere = true;
        // the ideal cast: a cell that is not body but lies where the body shifted by (2, 2) reaches (may be transparent)
        if (!isBody(x, y) && isBody(x - 2, y - 2)) {
          ideal++;
          if (ch === SHADOW_KEY) hit++;
        }
        if (ch === '.') continue;
        if (!(ch in PALETTE)) { badKeys.add(ch); continue; }
        opaque++;
        if ((TEAM_KEYS as readonly string[]).includes(ch)) team++;
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cell(x + dx, y + dy) === '.');
        if (open && !outline.has(ch) && ch !== SHADOW_KEY) edge = true;
        if (ch === SHADOW_KEY) {
          shadowHere = true;
          const inCast = [1, 2].some((dx) => [1, 2].some((dy) => isBody(x - dx, y - dy)));
          if (!inCast) outside++;
        }
      }
    if (shadowHere) shadowAny = true;
    // every frame with a body must carry its cast (a bare frame cannot ride on a shadowed one); a body with no in-bounds
    // ideal cell is not penalised
    if (bodyHere && ideal > 0 && hit / ideal < CAST_COVERAGE) coverageFail = true;
    if (shadowHere && ideal === 0) coverageFail = true;
    if (outside) outsideFail = true;
  }
  if (badKeys.size) problems.push(`${id}: unknown palette key ${[...badKeys].map((k) => `'${k}'`).join(' ')}`);
  if (edge) problems.push(`${id}: an edge pixel is not an outline or shadow key (use the darkest ramp shade)`);
  if (!shadowAny) problems.push(`${id}: no 2 px hard shadow (shadow key ${SHADOW_KEY} down-right)`);
  else {
    if (coverageFail) problems.push(`${id}: the shadow does not match a 2 px cast down-right of the body (need ${CAST_COVERAGE * 100}% of the cast)`);
    if (outsideFail) problems.push(`${id}: shadow falls outside a 1–2 px down-right cast of the body`);
  }
  if (def.w > limits.maxW || def.h > limits.maxH) problems.push(`${id}: size ${def.w}x${def.h} is over the limit ${limits.maxW}x${limits.maxH}`);
  if ((def.ax ?? Math.floor(def.w / 2)) !== Math.floor(def.w / 2) || (def.ay ?? def.h - 1) !== def.h - 1)
    problems.push(`${id}: the anchor is not bottom centre`);
  if (opaque && team / opaque > TEAM_LIMIT)
    problems.push(`${id}: team colour keys cover ${Math.round((100 * team) / opaque)}% of opaque pixels (limit 15%)`);
  return problems;
}

/** A back facing that is the front mirrored horizontally: mirrored art is lit from the wrong side, so it is not allowed. */
export function lintMirror(front: SpriteDef, back: SpriteDef): string[] {
  const mirrored = front.frames.length === back.frames.length && front.frames.every((frame, fi) =>
    frame.every((row, y) => row.split('').reverse().join('') === back.frames[fi][y]));
  return mirrored ? ['back is the front mirrored (no mirroring: draw the back by hand)'] : [];
}
