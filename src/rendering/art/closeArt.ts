/**
 * Close-zoom art (art part 1): keys, facing, the hand-drawn fallback resolver and the style-bible lint.
 *
 * A hand-drawn id is used only when the atlas holds it. Otherwise the draw site keeps today's sprite path, so a type
 * or tier without art is never a hole. Keys: lot homes `lot.<kind>.<band>.<v>.<facing>`; every other building
 * `bld32.<TYPE>.<tier>.<facing>`. Facing is front (door on the street side) or back; nothing is mirrored.
 */
import type { SpriteDef } from './types';
import { PALETTE, TEAM_KEYS, outlineKeys } from './palette';
import type { BlockPlan, Lot, StreetSeg } from '../cityBlocks';
import type { TileMap } from '../../world/tilemap';
import type { BuildingKey } from '../../civilizations/buildingTypes';

export type Facing = 'front' | 'back';

/** A street counts as touching a lot edge within this many px (lots sit 0-2 px inside their block's streets). */
const TOUCH = 2;
/** Team colour keys may cover at most this share of a sprite's opaque pixels (style bible §4, §3). */
const TEAM_LIMIT = 0.15;

/** Facing of a lot: front if a street touches its south, east or west edge; back if only north; front if none. */
export function lotFacing(plan: BlockPlan, lot: Lot): Facing {
  let north = false;
  const near = (gap: number) => gap >= 0 && gap <= TOUCH;
  for (const s of plan.streets as StreetSeg[]) {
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

/**
 * Style-bible checks on one sprite: returns the broken rules (empty when it passes).
 * Shortcut: the shadow check compares the centroid of outline-coloured pixels with the rest; a sprite whose dark
 * roof sits high can trip it, so a flagged sprite is for a person to look at, not an automatic reject.
 */
export function lintCloseSprite(id: string, def: SpriteDef, limits: { maxW: number; maxH: number }): string[] {
  const problems: string[] = [];
  const outline = outlineKeys();
  const badKeys = new Set<string>();
  const dark: [number, number][] = [], body: [number, number][] = [];
  let opaque = 0, team = 0, edge = false;
  for (const frame of def.frames)
    for (let y = 0; y < def.h; y++)
      for (let x = 0; x < def.w; x++) {
        const ch = frame[y]?.[x] ?? '.';
        if (ch === '.') continue;
        if (!(ch in PALETTE)) { badKeys.add(ch); continue; }
        opaque++;
        if ((TEAM_KEYS as readonly string[]).includes(ch)) team++;
        const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
          const c = frame[y + dy]?.[x + dx];
          return c === undefined || c === '.';
        });
        if (open && !outline.has(ch)) edge = true;
        (outline.has(ch) ? dark : body).push([x, y]);
      }
  if (badKeys.size) problems.push(`${id}: unknown palette key ${[...badKeys].map((k) => `'${k}'`).join(' ')}`);
  if (edge) problems.push(`${id}: an edge pixel is not an outline or shadow key (use the darkest ramp shade)`);
  if (dark.length && body.length) {
    const mean = (ps: [number, number][], a: 0 | 1) => ps.reduce((s, p) => s + p[a], 0) / ps.length;
    if (mean(dark, 0) - mean(body, 0) < -0.5 || mean(dark, 1) - mean(body, 1) < -0.5)
      problems.push(`${id}: the shadow sits up or left of the body (light comes from the top left)`);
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
