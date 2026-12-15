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
 * so the test then asserts the art exists rather than passing on an empty set.
 */
export const CLOSE_ART_MIN_IDS = 0;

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

/** True when the covered flags form one unbroken run of at least 2 that ends at the last item (the shadow's silhouette). */
function trailingRun(cov: boolean[]): boolean {
  let t = 0;
  for (let i = cov.length - 1; i >= 0 && cov[i]; i--) t++;
  return t >= 2 && cov.filter(Boolean).length === t;
}

/** Lengths of the runs of `hit` pixels that end at a transparent (or out of bounds) pixel, along rows or columns. */
function edgeRuns(frame: readonly string[], w: number, h: number, hit: (x: number, y: number) => boolean, along: 'x' | 'y'): number[] {
  const out: number[] = [];
  const at = (x: number, y: number) => (y >= 0 && y < h && x >= 0 && x < w ? frame[y]?.[x] ?? '.' : '.');
  const lines = along === 'x' ? h : w; // rows are scanned along x, columns along y
  const len = along === 'x' ? w : h;
  for (let line = 0; line < lines; line++) {
    let run = 0;
    for (let k = 0; k <= len; k++) {
      const x = along === 'x' ? k : line, y = along === 'x' ? line : k;
      if (k < len && hit(x, y)) { run++; continue; }
      if (run && at(x, y) === '.') out.push(run);
      run = 0;
    }
  }
  return out;
}

/**
 * Style-bible checks on one sprite: returns the broken rules (empty when it passes).
 * Shadow rule (§2): the close-tier shadow is SHADOW_KEY, a 2-px hard shadow down-right. A sprite must have one, on the
 * right and on the bottom silhouette, every run on those edges at least 2 px long, and the shadow's centroid must not sit
 * up or left of the body's. Shortcut: the centroid test is coarse; a deliberately asymmetric silhouette may need a person.
 */
export function lintCloseSprite(id: string, def: SpriteDef, limits: { maxW: number; maxH: number }): string[] {
  const problems: string[] = [];
  const outline = outlineKeys();
  const badKeys = new Set<string>();
  let opaque = 0, team = 0, edge = false, shadowAny = false, rightOk = false, bottomOk = false, thin = false, direction = false;
  for (const frame of def.frames) {
    const cell = (x: number, y: number) => (y >= 0 && y < def.h && x >= 0 && x < def.w ? frame[y]?.[x] ?? '.' : '.');
    const shadow: [number, number][] = [], body: [number, number][] = [];
    for (let y = 0; y < def.h; y++)
      for (let x = 0; x < def.w; x++) {
        const ch = cell(x, y);
        if (ch === '.') continue;
        if (!(ch in PALETTE)) { badKeys.add(ch); continue; }
        opaque++;
        if ((TEAM_KEYS as readonly string[]).includes(ch)) team++;
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => cell(x + dx, y + dy) === '.');
        if (open && !outline.has(ch) && ch !== SHADOW_KEY) edge = true;
        (ch === SHADOW_KEY ? shadow : body).push([x, y]);
      }
    const isShadow = (x: number, y: number) => cell(x, y) === SHADOW_KEY;
    if (shadow.length) {
      shadowAny = true;
      // down-right, along the silhouette: the shadow sits against the body's right side on its lowest rows, and against
      // its bottom on its rightmost columns; every covered row or column is in that unbroken run (no detached pieces)
      const rightmost = new Map<number, number>(), lowest = new Map<number, number>();
      for (const [x, y] of body) {
        rightmost.set(y, Math.max(rightmost.get(y) ?? -1, x));
        lowest.set(x, Math.max(lowest.get(x) ?? -1, y));
      }
      const rightCov = [...rightmost.keys()].sort((a, b) => a - b).map((y) => cell(rightmost.get(y)! + 1, y) === SHADOW_KEY);
      const bottomCov = [...lowest.keys()].sort((a, b) => a - b).map((x) => cell(x, lowest.get(x)! + 1) === SHADOW_KEY);
      if (trailingRun(rightCov)) rightOk = true;
      if (trailingRun(bottomCov)) bottomOk = true;
      const right = edgeRuns(frame, def.w, def.h, isShadow, 'x');
      const bottom = edgeRuns(frame, def.w, def.h, isShadow, 'y');
      if ([...right, ...bottom].some((n) => n < 2)) thin = true;
      if (body.length) {
        const mean = (ps: [number, number][], a: 0 | 1) => ps.reduce((s, p) => s + p[a], 0) / ps.length;
        if (mean(shadow, 0) - mean(body, 0) < -0.5 || mean(shadow, 1) - mean(body, 1) < -0.5) direction = true;
      }
    }
  }
  if (badKeys.size) problems.push(`${id}: unknown palette key ${[...badKeys].map((k) => `'${k}'`).join(' ')}`);
  if (edge) problems.push(`${id}: an edge pixel is not an outline or shadow key (use the darkest ramp shade)`);
  if (!shadowAny) problems.push(`${id}: no 2 px hard shadow (shadow key ${SHADOW_KEY} down-right)`);
  else {
    if (!rightOk || !bottomOk) problems.push(`${id}: the shadow must run on the right and bottom silhouette`);
    if (thin) problems.push(`${id}: the shadow is 1 px wide where it should be 2 px`);
    if (direction) problems.push(`${id}: the shadow sits up or left of the body (light comes from the top left)`);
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
