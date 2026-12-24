/**
 * Art part 1, Task 1: close-art plumbing. Keys, facing, the fallback resolver, the style lint and the draw-site helpers.
 */
import { describe, it, expect } from 'vitest';
import {
  lotFacing, tileFacing, closeLotId, closeBuildingId, lintCloseSprite, lintMirror, northWestStreets, closeArtIds, CLOSE_ART_MIN_IDS,
} from '../../src/rendering/art/closeArt';
import { isComposedBlock, neighbourStreetsAt } from '../../src/rendering/cityLayer';
import { S } from '../../src/rendering/art/types';
import type { SpriteDef } from '../../src/rendering/art/types';
import { BuildingSpriteIndex } from '../../src/rendering/art/select';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { BUILDING_KEYS, B, type BuildingKey } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { outlineKeys, PALETTE, SHADOW_SOFT_KEY } from '../../src/rendering/art/palette';
import { HAND_SPRITES } from '../../src/rendering/art/hand';
import { BLOCK, HOME_KINDS, composeBlock, type BlockContext, type BlockPlan, type Lot, type NeighbourKind, type StreetSeg } from '../../src/rendering/cityBlocks';
import { TileMap } from '../../src/world/tilemap';
import { CITY_LOT_SPRITES } from '../../src/rendering/art/city_lots';
import { CIVIC_ENTRANCE } from '../../src/rendering/art/close_civic';
import { INDUSTRY_ENTRANCE } from '../../src/rendering/art/close_industry';

const atlasOf = (ids: string[]) => ({ has: (id: string) => ids.includes(id) });
const plan = (streets: Partial<StreetSeg>[], lots: Lot[] = []): BlockPlan => ({
  ground: '#000',
  streets: streets.map((s) => ({ x: 0, y: 0, w: 1, h: 1, surface: 'paved', sidewalk: false, ...s })),
  edges: [],
  lots,
  features: [],
  dressing: [],
  trees: [],
});
const LOT: Lot = { x: 4, y: 4, w: 10, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'grass' };
const LIMITS = { maxW: 16, maxH: 26 };
const ALL_BUILT = ['built', 'built', 'built', 'built', 'built', 'built', 'built', 'built'] as BlockContext['nb'];
const ctx = (o: Partial<BlockContext> = {}): BlockContext => ({ b: B.HOUSE, tier: 6, band: 'city', nb: [...ALL_BUILT], h: 12345, ...o });

describe('lotFacing', () => {
  it('is front when a street touches the south edge', () => {
    expect(lotFacing(plan([{ x: 0, y: 14, w: 32, h: 3 }], [LOT]), LOT)).toBe('front');
  });
  it('is back when only the north edge has a street', () => {
    expect(lotFacing(plan([{ x: 0, y: 0, w: 32, h: 4 }], [LOT]), LOT)).toBe('back');
  });
  it('is front when north and east both have streets (the east street wins)', () => {
    const streets = [{ x: 0, y: 0, w: 32, h: 4 }, { x: 14, y: 0, w: 3, h: 32 }];
    expect(lotFacing(plan(streets, [LOT]), LOT)).toBe('front');
  });
  it('is front when no street touches the lot', () => {
    expect(lotFacing(plan([], [LOT]), LOT)).toBe('front');
  });
  it('a top-row lot with a city block to the north and no street of its own is back; with no block to the north, front', () => {
    const top: Lot = { x: 4, y: 1, w: 10, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'grass' };
    const north = composeBlock(ctx({ tier: 5 })); // tier 5 has a south street, which borders the block to its north
    expect(lotFacing(plan([], [top]), top, northWestStreets(north, null))).toBe('back');
    expect(lotFacing(plan([], [top]), top, northWestStreets(null, null))).toBe('front');
  });
  it('the west rule changes the outcome: a corner lot touching north and west is front, back without the west block', () => {
    // a corner lot touches the north street and the west street. The west street wins (front); without it the lot is back.
    const corner: Lot = { x: 1, y: 1, w: 10, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'grass' };
    const north = composeBlock(ctx({ tier: 5 })); // a south street, bordering the block to the north
    const west = composeBlock(ctx({ tier: 5 })); // an east street, bordering the block to the west
    expect(lotFacing(plan([], [corner]), corner, northWestStreets(north, west))).toBe('front');
    expect(lotFacing(plan([], [corner]), corner, northWestStreets(north, null))).toBe('back');
    // a lot touching only the west street is front, as is one with no neighbour (the west rule is also a front rule)
    const left: Lot = { x: 1, y: 4, w: 10, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'grass' };
    const westOnly = northWestStreets(null, west);
    expect(westOnly.length).toBe(1);
    expect(westOnly[0].x + westOnly[0].w).toBe(0); // the east street ends at the block's west edge
    expect(lotFacing(plan([], [left]), left, westOnly)).toBe('front');
    expect(lotFacing(plan([], [left]), left, [])).toBe('front');
  });
  it('a footprint-2 anchor is not a composed block, so its plan never shapes a neighbour (the block to its south is not back)', () => {
    const m = new TileMap(4, 4);
    const north = m.idx(1, 1), here = m.idx(1, 2);
    m.settle[north] = 1; m.settle[here] = 1;
    m.bld[here] = B.HOUSE;
    m.bld[north] = B.ARCOLOGY; // a 2×2 landmark: drawn as a plaza, not as a composed block
    const planAt = () => composeBlock(ctx({ tier: 5 }));
    expect(isComposedBlock(m, north)).toBe(false);
    expect(isComposedBlock(m, here)).toBe(true);
    expect(neighbourStreetsAt(m, 1, 2, planAt)).toEqual([]);
    m.bld[north] = B.HOUSE; // control: the same north tile as an ordinary composed block does give a street
    expect(neighbourStreetsAt(m, 1, 2, planAt).length).toBe(1);
  });
  it('northWestStreets takes only the neighbours\' border streets, in this block\'s coordinates', () => {
    const north = composeBlock(ctx({ tier: 5 }));
    const nb = northWestStreets(north, null);
    expect(nb.length).toBe(1);
    expect(nb[0].y + nb[0].h).toBe(0);
    expect(nb[0].w).toBe(BLOCK);
  });
  it('keeps every piece of a jogging neighbour street (tier 3 winds), so a lot under it is back', () => {
    // lanePieces cuts a winding south street into several pieces; each one must still count as the neighbour's street
    let north: BlockPlan | null = null;
    for (let x = 0; x < 64 && !north; x++) {
      const p = composeBlock(ctx({ tier: 3, x, y: 0 }));
      if (p.streets.filter((s) => s.axis === 'h').length > 1) north = p;
    }
    expect(north, 'a jogging tier 3 neighbour exists').not.toBeNull();
    const nb = northWestStreets(north, null);
    expect(nb.length).toBe(north!.streets.filter((s) => s.axis === 'h').length);
    const top: Lot = { x: 4, y: 1, w: 10, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'grass' };
    expect(lotFacing(plan([], [top]), top, nb)).toBe('back');
  });
  it('keeps every piece of a jogging west neighbour street (its east street), shifted to this block\'s west edge', () => {
    let west: BlockPlan | null = null;
    for (let x = 0; x < 64 && !west; x++) {
      const p = composeBlock(ctx({ tier: 3, x, y: 0 }));
      if (p.streets.filter((s) => s.axis === 'v').length > 1) west = p;
    }
    expect(west, 'a jogging tier 3 west neighbour exists').not.toBeNull();
    const nb = northWestStreets(null, west);
    expect(nb.length).toBe(west!.streets.filter((s) => s.axis === 'v').length);
    expect(nb.every((s) => s.x + s.w === 0)).toBe(true);
  });
});

describe('tileFacing', () => {
  it('is back when the only adjacent road is north of the tile, else front', () => {
    const m = new TileMap(4, 4);
    const i = m.idx(1, 2);
    m.setRoad(m.idx(1, 1), 2);
    expect(tileFacing(m, i)).toBe('back');
    m.setRoad(m.idx(2, 2), 2);
    expect(tileFacing(m, i)).toBe('front');
    expect(tileFacing(new TileMap(4, 4), 0)).toBe('front');
  });
});

describe('closeLotId and closeBuildingId', () => {
  it('closeLotId returns the hand-drawn home for the facing, else the lot sprite id', () => {
    expect(closeLotId(atlasOf(['lot.house.a.0.back']), 'lot.house.a.0', 'back')).toBe('lot.house.a.0.back');
    expect(closeLotId(atlasOf(['lot.house.a.0.back']), 'lot.house.a.0', 'front')).toBe('lot.house.a.0');
  });

  it('closeBuildingId returns the grid at or below the tier, else the lowest one, and null when none exists', () => {
    const a = atlasOf(['bld32.HOUSE.3.front', 'bld32.HOUSE.6.front']);
    expect(closeBuildingId(a, 'HOUSE', 5, 'front')).toBe('bld32.HOUSE.3.front');
    expect(closeBuildingId(a, 'HOUSE', 2, 'front'), 'a tier 1 lighthouse: its first drawing is tier 2').toBe('bld32.HOUSE.3.front');
    expect(closeBuildingId(a, 'HOUSE', 5, 'back')).toBeNull();
  });

  it('every building key, tier 0..7 and both facings resolves to a hand-drawn id or to today\'s sprite', () => {
    const index = new BuildingSpriteIndex(Object.keys(ALL_SPRITES));
    const empty = atlasOf([]);
    const drawn = (BUILDING_KEYS as BuildingKey[]).filter((k) => index.tiers(k).length > 0);
    expect(drawn.length).toBeGreaterThan(40);
    for (const key of BUILDING_KEYS as BuildingKey[])
      for (let tier = 0; tier <= 7; tier++)
        for (const facing of ['front', 'back'] as const) {
          // no hand-drawn grid yet: every key falls back to the same sprite id as today (or to none, as today)
          expect(closeBuildingId(empty, key, tier, facing), `${key}/${tier}/${facing}`).toBeNull();
          const today = index.resolve(key, tier);
          if (drawn.includes(key)) expect(today, `${key}/${tier} has no fallback sprite`).toBeDefined();
          else expect(today, `${key}/${tier} draws nothing today`).toBeUndefined();
        }
  });
});

/**
 * A 4×4 box (outline 'h', light 'j' inside) with a 2-px soft shadow (SHADOW_SOFT_KEY) offset by (dx, dy), on a 7×7 canvas.
 * The shadow is drawn only where the box is not.
 */
function scene(bx: number, by: number, dx: number, dy: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 7; y++) {
    let r = '';
    for (let x = 0; x < 7; x++) {
      const inBox = x >= bx && x <= bx + 3 && y >= by && y <= by + 3;
      const inShadow = x >= bx + dx && x <= bx + dx + 3 && y >= by + dy && y <= by + dy + 3;
      if (inBox) r += x === bx || x === bx + 3 || y === by || y === by + 3 ? 'h' : 'j';
      else r += inShadow ? SHADOW_SOFT_KEY : '.';
    }
    rows.push(r);
  }
  return rows;
}

/** Renders a canvas: body cells outlined ('h') on their edge and light ('j') inside, shadow cells as SHADOW_SOFT_KEY. */
function renderScene(w: number, h: number, body: (x: number, y: number) => boolean, shadow: (x: number, y: number) => boolean): string[] {
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let r = '';
    for (let x = 0; x < w; x++) {
      if (body(x, y)) r += body(x - 1, y) && body(x + 1, y) && body(x, y - 1) && body(x, y + 1) ? 'j' : 'h';
      else r += shadow(x, y) ? SHADOW_SOFT_KEY : '.';
    }
    rows.push(r);
  }
  return rows;
}

/** The true 2 px cast down-right of a body: shadow where the body shifted by (2, 2) is not body. */
function castFrom(body: (x: number, y: number) => boolean, w: number, h: number): string[] {
  return renderScene(w, h, body, (x, y) => !body(x, y) && body(x - 2, y - 2));
}

/** A plinth: rows 0-2 span x 0-3 and row 3 spans x 0-5, so the bottom row protrudes 2 px past the rows above. */
const plinthBody = (x: number, y: number) => x >= 0 && y >= 0 && ((y <= 2 && x <= 3) || (y === 3 && x <= 5));
/** A notched silhouette: a 6×6 block with an inset porch missing from its top right. */
const notchBody = (x: number, y: number) => x >= 0 && y >= 0 && x <= 5 && y <= 5 && !(x >= 3 && y <= 1);

describe('lintCloseSprite', () => {
  const shade = outlineKeys();
  const lint = (def: SpriteDef, limits = LIMITS) => lintCloseSprite('bld32.TEST.0.front', def, limits);
  const shadowed = S(scene(0, 0, 2, 2)); // the shadow down-right: passes
  const noShadow = S(['hhhh', 'hjjh', 'hjjh', 'hhhh']);

  it('passes a sprite with palette keys, outlines, a 2 px shadow down-right and a bottom-centre anchor', () => {
    expect(shade.size).toBeGreaterThan(0);
    expect(lint(shadowed)).toEqual([]);
  });
  it('flags a key that is not in the palette', () => {
    expect(lint(S(['hhhh', 'h?hh', 'hhhh']))).toEqual(expect.arrayContaining([expect.stringMatching(/palette/i)]));
  });
  it('flags an edge pixel that is not an outline or shadow key', () => {
    // 'j' (light green) on the edge of a 3×3 block
    expect(lint(S(['jjj', 'jhj', 'jjj']))).toEqual(expect.arrayContaining([expect.stringMatching(/edge|outline/i)]));
  });
  it('accepts a shadow pixel on the edge (the edge rule takes outline or shadow keys)', () => {
    expect(lint(shadowed).filter((p) => /edge/.test(p))).toEqual([]);
  });
  it('flags a sprite with no shadow', () => {
    expect(lint(noShadow)).toEqual(expect.arrayContaining([expect.stringMatching(/no soft cast/)]));
  });
  it('flags a bare frame: every frame with a body must carry its cast, even when another frame is shadowed', () => {
    // frame 0 has the 2 px cast; frame 1 is the same body with no shadow (scene with zero offset draws no cast)
    expect(lint(S([scene(0, 0, 2, 2), scene(0, 0, 0, 0)]))).toEqual(expect.arrayContaining([expect.stringMatching(/soft cast|castShadowLen/)]));
    expect(lint(S([scene(0, 0, 2, 2), scene(0, 0, 2, 2)]))).toEqual([]);
  });
  it('flags a shadow up or left of the body', () => {
    // the same box with its shadow offset up and left
    expect(lint(S(scene(2, 2, -2, -2)))).toEqual(expect.arrayContaining([expect.stringMatching(/soft cast|castShadowLen/)]));
  });
  it('flags a shadow that is not on the right and bottom silhouette', () => {
    expect(lint(S(scene(0, 0, 2, 0)))).toEqual(expect.arrayContaining([expect.stringMatching(/soft cast|castShadowLen/)]));
  });
  it('flags a detached shadow: pieces at the body\'s corners, not along its right and bottom sides', () => {
    // a 4×4 body at (0..3, 0..3) with a 2×2 shadow beside its top-right and another beside its bottom-left
    const rows = [
      'hhhhSS.',
      'hjjhSS.',
      'hjjh...',
      'hhhh...',
      'SS.....',
      'SS.....',
      '.......',
    ].map((r) => r.replace(/S/g, SHADOW_SOFT_KEY));
    expect(lint(S(rows))).toEqual(expect.arrayContaining([expect.stringMatching(/soft cast|castShadowLen/)]));
  });
  it('passes a plinth: a bottom row that protrudes 2 px past the rows above, with its true 2 px cast', () => {
    expect(lint(S(castFrom(plinthBody, 8, 8)))).toEqual([]);
  });
  it('passes a notched silhouette (an inset porch) with its true 2 px cast', () => {
    expect(lint(S(castFrom(notchBody, 9, 9)))).toEqual([]);
  });
  it('flags a 1-px-thin shadow along a long edge (coverage under 75 %)', () => {
    const body = (x: number, y: number) => x >= 0 && y >= 0 && x <= 7 && y <= 7;
    const rows = renderScene(10, 10, body, (x, y) => x === 8 && y >= 2 && y <= 7);
    expect(lint(S(rows))).toEqual(expect.arrayContaining([expect.stringMatching(/soft cast|castShadowLen/)]));
  });
  it('flags a 4 px cast on a 4-row body: the +-1 tolerance allows 1 to 3 px only', () => {
    expect(lint(S(scene(0, 0, 4, 4)))).toEqual(expect.arrayContaining([expect.stringMatching(/soft cast|castShadowLen/)]));
  });
  it('flags a sprite over the size limit', () => {
    expect(lint(S(['h'.repeat(17), 'h'.repeat(17)]))).toEqual(expect.arrayContaining([expect.stringMatching(/size/i)]));
    expect(lint(S(Array(27).fill('hhhh')))).toEqual(expect.arrayContaining([expect.stringMatching(/size/i)]));
  });
  it('flags an anchor that is not bottom centre', () => {
    expect(lint({ ...shadowed, ax: 0 })).toEqual(expect.arrayContaining([expect.stringMatching(/anchor/i)]));
    expect(lint({ ...shadowed, ay: 0 })).toEqual(expect.arrayContaining([expect.stringMatching(/anchor/i)]));
  });
  it('flags team keys over 15 % of opaque pixels', () => {
    const team = S(['hhhh', 'hTTh', 'hhhh']); // 2 of 12 opaque = 16.7 %
    expect(lint(team)).toEqual(expect.arrayContaining([expect.stringMatching(/team/i)]));
    expect(lint(S(['hhhh', 'hThh', 'hhhh'])).filter((p) => /team/.test(p))).toEqual([]); // 1 of 12 = 8.3 %
  });
  it('flags a back facing that is the front mirrored', () => {
    const front = S(['hhhh', 'hjjh', 'hhhh']);
    const mirrored = S(['hhhh', 'hjjh', 'hhhh']); // symmetric: its mirror is itself
    const asym = S(['hhh.', 'hjj.', 'hhh.']);
    const flipped = S(['.hhh', '.jjh', '.hhh']);
    expect(lintMirror(front, flipped)).toEqual([]);
    expect(lintMirror(asym, asym)).toEqual([]);
    expect(lintMirror(asym, flipped)).toEqual(expect.arrayContaining([expect.stringMatching(/mirror/i)]));
    expect(lintMirror(front, mirrored)).toEqual(expect.arrayContaining([expect.stringMatching(/mirror/i)]));
  });
  it('the palette is the source of the outline keys, and the shadow key is not an outline key', () => {
    for (const k of shade) expect(PALETTE[k]).toBeDefined();
    expect(PALETTE[SHADOW_SOFT_KEY]).toBeDefined();
    expect(shade.has(SHADOW_SOFT_KEY)).toBe(false);
    expect(PALETTE['Ω']).toBeUndefined(); // the removed hard key is no palette key
  });
});

/**
 * The largest sizes the composer gives each home kind and each main lot (district building), measured over the same
 * grid the cityBlocks tests use, so the registry lint's limits come from the real layout, not from a guess.
 */
/**
 * The site a sprite may fill. Source of truth: cityBlocks composeBlock (a main lot, the sprite the district draws, cityLayer)
 * and closeLayer/cityLayer (a lone 32 px tile for a footprint-1 type outside a settlement, a 2x2 landmark for footprint 2).
 * A footprint-1 sprite must pass every place it is drawn, so the limit is the smallest main lot over the bands, heights and
 * tiers that draw its tier (a sprite tier serves every tier up to the next sprite tier, as closeBuildingId picks it).
 */
function measureLimits(has: (id: string) => boolean): { lot: Record<string, { w: number; h: number }>; mainBy: Record<string, { w: number; h: number }> } {
  const lot: Record<string, { w: number; h: number }> = {};
  const mainBy: Record<string, { w: number; h: number }> = {};
  for (const key of BUILDING_KEYS) {
    const b = B[key];
    if (!BUILDINGS[b]) continue;
    for (let tier = 0; tier <= 7; tier++) {
      let t = -1;
      for (let u = Math.min(7, tier); u >= 0 && t < 0; u--) if (has(`bld32.${key}.${u}.front`) || has(`bld32.${key}.${u}.back`)) t = u;
      for (const band of ['village', 'town', 'city', 'metropolis'] as const)
        for (const h of [1, 77, 4242, 99999]) {
          const p = composeBlock(ctx({ b, tier, band, h }));
          for (const l of p.lots) {
            if (l.mapSprite) {
              if (t < 0) continue;
              const k = `${key}.${t}`;
              const cur = mainBy[k] ?? { w: Infinity, h: Infinity };
              mainBy[k] = { w: Math.min(cur.w, l.w), h: Math.min(cur.h, l.h) };
            } else if (HOME_KINDS.has(l.kind)) {
              const cur = lot[l.kind] ?? { w: 0, h: 0 };
              lot[l.kind] = { w: Math.max(cur.w, l.w), h: Math.max(cur.h, l.h) };
            }
          }
        }
    }
  }
  return { lot, mainBy };
}

/** The site limits for a close-art id, by where its type is drawn (see measureLimits). */
function limitsFor(id: string, lot: Record<string, { w: number; h: number }>, mainBy: Record<string, { w: number; h: number }>): { maxW: number; maxH: number } {
  const home = /^lot\.([a-z]+)\./.exec(id);
  if (home) {
    const l = lot[home[1]] ?? { w: 0, h: 0 };
    return { maxW: l.w, maxH: l.h + 16 };
  }
  const m = /^bld32\.([A-Z_]+)\.(\d)\./.exec(id)!;
  const def = BUILDINGS[B[m[1] as BuildingKey]];
  if (def.footprint === 2) return { maxW: 64, maxH: 64 + 16 };
  // a footprint-1 type drawn as a district main lot keeps the lot limit (the strictest place it is drawn); otherwise a lone tile.
  // Ruins, building sites and craters are never a district block (cityBlocks NEVER), in town or out
  const main = ['RUINS', 'CONSTRUCTION', 'CRATER'].includes(m[1]) ? undefined : mainBy[`${m[1]}.${m[2]}`];
  if (main) return { maxW: main.w, maxH: main.h + 16 };
  return { maxW: 32, maxH: 32 + 16 };
}

describe('registry: close art passes the style lint and the facing rules', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  const { lot, mainBy } = measureLimits((id) => id in sprites);
  const ids = closeArtIds(sprites);

  it('holds the art ids the slice needs (the hook: Task 2 raises CLOSE_ART_MIN_IDS)', () => {
    expect(ids.length).toBeGreaterThanOrEqual(CLOSE_ART_MIN_IDS);
  });
  it('measures the real layout: homes and district main lots have room to draw', () => {
    expect(Object.keys(mainBy).length).toBeGreaterThan(0);
    expect(lot.house?.w ?? 0).toBeGreaterThan(0);
  });
  it('every close-art sprite passes the lint with its site limits', () => {
    const problems: string[] = [];
    for (const id of ids) problems.push(...lintCloseSprite(id, sprites[id], limitsFor(id, lot, mainBy)));
    expect(problems).toEqual([]);
  });
  it('no front and back pair is a mirror of the other', () => {
    const problems: string[] = [];
    for (const id of ids) {
      if (!id.endsWith('.front')) continue;
      const back = id.replace(/\.front$/, '.back');
      if (sprites[back]) problems.push(...lintMirror(sprites[id], sprites[back]).map((p) => `${id}: ${p}`));
    }
    expect(problems).toEqual([]);
  });
});

/** Art part 1, slice 1 (housing): every lot city_lots generates, and the arcology, have both facings. */
describe('housing art: every home city_lots generates has a front and a back, and the arcology has both facings', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  // 34 lots: hut a (2), house a-d (3 each), rowhouse a-d (2), apartment a-d (2), tower a-d (1)
  const lotIds = Object.keys(CITY_LOT_SPRITES).filter((id) => /^lot\.(hut|house|rowhouse|apartment|tower)\.[abcd]\.\d+$/.test(id));
  it('city_lots generates the 34 home lots this slice draws', () => {
    expect(lotIds.length).toBe(34);
  });
  it.each(lotIds)('%s has a front and a back', (id) => {
    expect(sprites[`${id}.front`], `${id}.front`).toBeDefined();
    expect(sprites[`${id}.back`], `${id}.back`).toBeDefined();
  });
  // the faces must read apart: a dark door (front) or posts (back) and a lit transom differ from the other facing by cells
  const differ = (a: SpriteDef, b: SpriteDef) => a.frames[0].reduce((n, row, y) => n + [...row].filter((ch, x) => ch !== b.frames[0][y][x]).length, 0);
  it.each([...lotIds, 'bld32.ARCOLOGY.7'])('%s: front and back differ in at least 4 cells', (id) => {
    expect(differ(sprites[`${id}.front`], sprites[`${id}.back`]), id).toBeGreaterThanOrEqual(4);
  });
  // sprites.test.ts skips faced ids in its 30 x 30 rule (their heights run past 30), so their width bands live here
  it.each(lotIds.filter((id) => id.startsWith('lot.house.')))('%s is 8 to 12 px wide, both facings', (id) => {
    for (const facing of ['front', 'back'] as const) expect(sprites[`${id}.${facing}`].w, `${id}.${facing}`).toBeGreaterThanOrEqual(8);
    for (const facing of ['front', 'back'] as const) expect(sprites[`${id}.${facing}`].w, `${id}.${facing}`).toBeLessThanOrEqual(12);
  });
  it.each(lotIds.filter((id) => id.startsWith('lot.tower.')))('%s is at most 28 px wide, both facings', (id) => {
    for (const facing of ['front', 'back'] as const) expect(sprites[`${id}.${facing}`].w, `${id}.${facing}`).toBeLessThanOrEqual(28);
  });
  it('the arcology has a front and a back, within 64 x 64 + 16', () => {
    for (const facing of ['front', 'back'] as const) {
      const d = sprites[`bld32.ARCOLOGY.7.${facing}`];
      expect(d, facing).toBeDefined();
      expect(d.w, facing).toBeLessThanOrEqual(64);
      expect(d.h, facing).toBeLessThanOrEqual(80);
    }
  });
});

// fix round 3: rowhouses read as a terrace. The eave spans the body edge to edge, every rowhouse of a band shares one eave
// height, the door sits off-centre, and a chimney stands on the party wall (the body's right-hand column).
describe('rowhouse terrace: full-width eave, one eave line per band, off-centre door, chimney on the party wall', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  const rowIds = Object.keys(sprites).filter((id) => /^lot\.rowhouse\.[abcd]\.\d\.front$/.test(id));
  it('finds the 8 rowhouse front lots (four bands, two variants)', () => {
    expect(rowIds.length).toBe(8);
  });
  it.each(rowIds)('%s: the eave row spans the whole body width', (id) => {
    const d = sprites[id];
    expect(d.frames[0][2].slice(0, d.w - 2)).not.toMatch(/\./);
  });
  it.each(['a', 'b', 'c', 'd'])('band %s: every rowhouse has the same height, so one eave line', (band) => {
    const hs = rowIds.filter((id) => id.startsWith(`lot.rowhouse.${band}.`)).map((id) => sprites[id].h);
    expect(new Set(hs).size).toBe(1);
  });
  it.each(rowIds)('%s: the door is off-centre', (id) => {
    const d = sprites[id];
    const W = d.w - 2;
    // the door's cells sit in the second-to-last body row (sprite row h-4), inside the outline columns
    const cols = [...d.frames[0][d.h - 4].slice(1, W - 1)].map((c, i) => (c === 'a' ? i + 1 : -1)).filter((x) => x >= 0);
    expect(cols.length).toBeGreaterThan(0);
    const mean = cols.reduce((s, x) => s + x, 0) / cols.length;
    expect(mean).toBeLessThan((W - 1) / 2);
  });
  // the design: bands b and c have a chimney on every variant's ridge, on the party wall; bands a and d have none
  it.each(rowIds.filter((id) => /^lot\.rowhouse\.[bc]\./.test(id)))('%s (band b or c) has a chimney on the party wall', (id) => {
    const d = sprites[id];
    expect(d.frames[0][0].slice(0, d.w - 2).indexOf('Γ'), id).toBe(d.w - 3);
  });
  it.each(rowIds.filter((id) => /^lot\.rowhouse\.[ad]\./.test(id)))('%s (band a or d) has no chimney', (id) => {
    const d = sprites[id];
    expect(d.frames[0][0].slice(0, d.w - 2).indexOf('Γ'), id).toBe(-1);
  });
});

/**
 * Art sub-project 2, Task 10 (civic and commerce): the sixteen types below have a front and a back for every tier their
 * definition lists, pass the lint at their site limits, and keep the entrance and rule checks of the new buildings.
 */
describe('civic and commerce: close art has a front and a back for every tier, and each passes the lint', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  const CIVIC = ['PALACE', 'TEMPLE', 'SCHOOL', 'LIBRARY', 'UNIVERSITY', 'HOSPITAL', 'MARKET', 'BANK', 'OFFICE', 'HARBOR', 'WAREHOUSE', 'PARK', 'GRANARY', 'ARENA', 'MONUMENT', 'LAB'] as const;
  const tiersOfC = (key: (typeof CIVIC)[number]) => BUILDINGS[B[key]].tiers;

  it('the sixteen list 48 tiers between them (96 close sprites: two facings each)', () => {
    expect(CIVIC.reduce((n, k) => n + tiersOfC(k).length, 0)).toBe(48);
  });
  for (const key of CIVIC) {
    it(`${key} has bld32 front and back for every tier in its definition`, () => {
      const missing: string[] = [];
      for (const t of tiersOfC(key)) for (const f of ['front', 'back']) if (!sprites[`bld32.${key}.${t}.${f}`]) missing.push(`${t}.${f}`);
      expect(missing).toEqual([]);
    });
  }
  it('every face has rows of one width (no ragged body)', () => {
    for (const key of CIVIC) for (const t of tiersOfC(key)) for (const f of ['front', 'back']) {
      const d = sprites[`bld32.${key}.${t}.${f}`];
      expect(d.frames.every((fr) => fr.every((row) => row.length === d.w)), `${key}.${t}.${f}`).toBe(true);
    }
  });
  it('each passes lintCloseSprite directly, at its site limits (every tier, both facings)', () => {
    const sprites = ALL_SPRITES as Record<string, SpriteDef>;
    const { lot, mainBy } = measureLimits((id) => id in sprites);
    for (const key of CIVIC) {
      const problems: string[] = [];
      for (const t of tiersOfC(key)) for (const f of ['front', 'back']) {
        const id = `bld32.${key}.${t}.${f}`;
        problems.push(...lintCloseSprite(id, sprites[id], limitsFor(id, lot, mainBy)));
      }
      expect(problems, key).toEqual([]);
    }
  });
  it('the front has its entrance and the back has none, for every civic type', () => {
    const foot = (def: SpriteDef) => { const nb = def.h - 2; const rows: string[] = []; for (let y = nb - 6; y <= nb - 2; y++) rows.push(def.frames[0][y] ?? ''); return rows.join(''); };
    const problems: string[] = [];
    for (const key of CIVIC) {
      const entrance = CIVIC_ENTRANCE[key];
      for (const t of tiersOfC(key)) {
        const f = sprites[`bld32.${key}.${t}.front`], b = sprites[`bld32.${key}.${t}.back`];
        if (!f || !b) continue;
        if (!foot(f).includes(entrance)) problems.push(`${key}.${t}: the front has no '${entrance}' entrance cells`);
        if (foot(b).includes(entrance)) problems.push(`${key}.${t}: the back has '${entrance}' entrance cells`);
        if (f.frames[0].join('') === b.frames[0].join('')) problems.push(`${key}.${t}: back is a copy of the front`);
      }
    }
    expect(problems).toEqual([]);
  });
  it('blue glass only on the office and on the tier-7 lab (no glass key in any other civic face)', () => {
    const GLASS_KEYS = new Set(['Ψ', '(', ')', ',', ';']);
    const problems: string[] = [];
    for (const key of CIVIC) for (const t of tiersOfC(key)) for (const f of ['front', 'back']) {
      if (key === 'OFFICE' || (key === 'LAB' && t === 7)) continue;
      const id = `bld32.${key}.${t}.${f}`;
      if ([...sprites[id].frames.flat().join('')].some((c) => GLASS_KEYS.has(c))) problems.push(id);
    }
    expect(problems).toEqual([]);
  });
  it('the sixteen have distinct entrance keys (no two civic buildings share a door key)', () => {
    const keys = CIVIC.map((k) => CIVIC_ENTRANCE[k]);
    expect(keys.every((k) => typeof k === 'string')).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

/** Art sub-project 2 (new buildings, Task 8): each of the seven has a front and a back for every tier its definition lists. */
describe('new buildings: close art has a front and a back for every tier, and the faces differ', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  const NEW = ['FIRE_STATION', 'POLICE_STATION', 'LIGHTHOUSE', 'GUILD_HALL', 'STOCK_EXCHANGE', 'MINT', 'PLAZA'] as const;
  const tiersOf = (key: (typeof NEW)[number]) => BUILDINGS[B[key]].tiers;

  it('the seven lists 25 tiers between them (50 close sprites: two facings each)', () => {
    expect(NEW.reduce((n, k) => n + tiersOf(k).length, 0)).toBe(25);
  });
  for (const key of NEW) {
    it(`${key} has bld32 front and back for every tier in its definition`, () => {
      const missing: string[] = [];
      for (const t of tiersOf(key)) for (const f of ['front', 'back']) if (!sprites[`bld32.${key}.${t}.${f}`]) missing.push(`${t}.${f}`);
      expect(missing).toEqual([]);
    });
  }
  it('the front has its entrance and the back has none (the foot: the transom and the rows to the plinth)', () => {
    const problems: string[] = [];
    // the foot is the body's bottom six rows (the entrance is up to four rows tall, with its transom above)
    const foot = (def: SpriteDef) => { const nb = def.h - 2; const rows: string[] = []; for (let y = nb - 6; y <= nb - 2; y++) rows.push(def.frames[0][y] ?? ''); return rows.join(''); };
    for (const key of NEW) {
      if (key === 'PLAZA') continue; // the plaza has steps on its front and planters on its back, not an entrance
      const entrance = CIVIC_ENTRANCE[key];
      for (const t of tiersOf(key)) {
        const f = sprites[`bld32.${key}.${t}.front`], b = sprites[`bld32.${key}.${t}.back`];
        if (!f || !b) continue;
        if (!foot(f).includes(entrance)) problems.push(`${key}.${t}: the front has no '${entrance}' entrance cells`);
        if (foot(b).includes(entrance)) problems.push(`${key}.${t}: the back has '${entrance}' entrance cells`);
      }
    }
    expect(problems).toEqual([]);
  });
  it('police 7 is masonry with a flag and no window columns; exchange 6 and 7 have no blue or cyan', () => {
    const BLUE = new Set(['y', 'z', 'K', 'Q', 'x', 'w', 'Δ', 'Λ', 'ω', 'ψ', 'Ψ', '(', ')', ',', ';', 'G', 'H', 'σ', 'ε', 'ζ', 'q']);
    const p7 = sprites['bld32.POLICE_STATION.7.front'].frames[0];
    const glass = new Set(['Ψ', '(', ')', ',', ';', 'G', 'H']);
    expect(p7.join('').split('').some((c) => glass.has(c))).toBe(false);
    expect(p7.slice(0, 5).join('')).toContain('y'); // the flag rests above the lamp
    for (const t of [6, 7]) {
      const cells = sprites[`bld32.STOCK_EXCHANGE.${t}.front`].frames[0].join('');
      const bad = [...cells].filter((c) => BLUE.has(c));
      expect(bad, `STOCK_EXCHANGE.${t} has blue or cyan cells`).toEqual([]);
    }
  });
  it('the fire entrance key is not the red trim key', () => {
    expect(CIVIC_ENTRANCE.FIRE_STATION).not.toBe('m');
  });
  it('the plaza front has a shaded foot and the back has planters (and no entrance)', () => {
    for (const t of tiersOf('PLAZA')) {
      const f = sprites[`bld32.PLAZA.${t}.front`], b = sprites[`bld32.PLAZA.${t}.back`];
      // the front's foot is one shade step across the paving (the contact band), not the lit 'u' of the stone paver
      const foot = f.frames[0][f.frames[0].length - 2];
      expect(/(.)\1{9,}/.test(foot), `${t} front foot`).toBe(true);
      expect(b.frames[0].join('')).toContain('i');
    }
  });
  it('a back facing differs from its front by at least one cell per tier (not a copy)', () => {
    for (const key of NEW) for (const t of tiersOf(key)) {
      const f = sprites[`bld32.${key}.${t}.front`], b = sprites[`bld32.${key}.${t}.back`];
      expect(f.frames[0].join('') !== b.frames[0].join(''), `${key}.${t}`).toBe(true);
    }
  });
  it('each building passes lintCloseSprite directly, at its site limits (every tier, both facings)', () => {
    const sprites = ALL_SPRITES as Record<string, SpriteDef>;
    const { lot, mainBy } = measureLimits((id) => id in sprites);
    for (const key of NEW) {
      const problems: string[] = [];
      for (const t of tiersOf(key)) for (const f of ['front', 'back']) {
        const id = `bld32.${key}.${t}.${f}`;
        problems.push(...lintCloseSprite(id, sprites[id], limitsFor(id, lot, mainBy)));
      }
      expect(problems, key).toEqual([]);
    }
  });
  it('the layout kinds: six are civic main lots, and the plaza is a civic paved square', () => {
    const main = (b: BuildingKey, tier: number) => composeBlock(ctx({ b: B[b], tier, band: 'city' })).lots.find((l) => l.mapSprite);
    for (const key of ['FIRE_STATION', 'POLICE_STATION', 'LIGHTHOUSE', 'GUILD_HALL', 'STOCK_EXCHANGE', 'MINT'] as const)
      for (const t of tiersOf(key)) expect(main(key, t)?.kind, `${key}.${t}`).toBe('civic');
    for (const t of tiersOf('PLAZA')) {
      const lot = main('PLAZA', t);
      expect(lot?.kind, `PLAZA.${t}`).toBe('civic');
      expect(lot?.yard, `PLAZA.${t}`).toBe('paved');
    }
  });
  it('no lit pixel on the bottom edge: the lowest body row holds only outline keys', () => {
    const outline = outlineKeys();
    const problems: string[] = [];
    for (const key of NEW) for (const t of tiersOf(key)) for (const f of ['front', 'back'] as const) {
      const def = sprites[`bld32.${key}.${t}.${f}`];
      if (!def) continue;
      for (const frame of def.frames) {
        // the lowest row with body (not cast) cells; cast cells (hard or soft) are shadow keys and are not body
        let bottom = -1;
        frame.forEach((row, y) => { if ([...row].some((c) => c !== '.' && c !== SHADOW_SOFT_KEY)) bottom = y; });
        [...frame[bottom]].forEach((c) => { if (c !== '.' && c !== SHADOW_SOFT_KEY && !outline.has(c)) problems.push(`${key}.${t}.${f}: '${c}' on the bottom edge`); });
      }
    }
    expect(problems).toEqual([]);
  });
});

/** Art sub-project 2, slice 4 (Task 11): every food, extraction, industry, energy, military, transport and special type not yet drawn. */
/** The body's bottom row: the last row with a body cell (the soft cast's shadow rows are not body). */
function bodyBottom(def: SpriteDef): number {
  for (let y = def.h - 1; y >= 0; y--) if ([...(def.frames[0][y] ?? '')].some((c) => c !== '.' && c !== SHADOW_SOFT_KEY)) return y;
  return -1;
}
describe('industry, energy, military, transport and special: close art has a front and a back for every tier, and each passes the lint', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  const SLICE = [
    'FARM', 'PASTURE', 'FISHERY', 'PLANTATION', 'GREENHOUSE', 'LUMBER', 'QUARRY', 'MINE', 'OIL_WELL',
    'WORKSHOP', 'SMITHY', 'MILL', 'FACTORY', 'STEEL_MILL', 'REFINERY', 'CHIP_FAB', 'ROBOT_FACTORY',
    'POWER_FOSSIL', 'POWER_NUCLEAR', 'SOLAR', 'WIND', 'FUSION', 'HYDRO',
    'BARRACKS', 'WALL', 'FORT', 'MILITARY_BASE', 'AIRBASE', 'NAVAL_BASE', 'SILO',
    'STATION', 'AIRPORT', 'SPACEPORT', 'MEGASTRUCTURE', 'DATA_CENTER', 'AQUEDUCT',
  ] as const;
  const tiersOfI = (key: (typeof SLICE)[number]) => BUILDINGS[B[key]].tiers;
  const EXCLUDED = new Set(['NONE', 'RUINS', 'CONSTRUCTION', 'CRATER']);
  const drawnByEarlierSlices = (k: string) => Object.keys(sprites).some((id) => id.startsWith(`bld32.${k}.`));

  it('the slice lists 68 tiers between them (136 close sprites: two facings each)', () => {
    expect(SLICE.reduce((n, k) => n + tiersOfI(k).length, 0)).toBe(68);
  });
  it('every building key is drawn by a slice, is residential (drawn as lots), or is one of NONE, RUINS, CONSTRUCTION, CRATER', () => {
    const uncovered = (BUILDING_KEYS as BuildingKey[]).filter((k) =>
      !EXCLUDED.has(k) && BUILDINGS[B[k]].category !== 'residential' && !SLICE.includes(k as (typeof SLICE)[number]) && !drawnByEarlierSlices(k));
    expect(uncovered).toEqual([]);
  });
  for (const key of SLICE) {
    it(`${key} has bld32 front and back for every tier in its definition`, () => {
      const missing: string[] = [];
      for (const t of tiersOfI(key)) for (const f of ['front', 'back']) if (!sprites[`bld32.${key}.${t}.${f}`]) missing.push(`${t}.${f}`);
      expect(missing).toEqual([]);
    });
  }
  it('every face has rows of one width (no ragged body)', () => {
    for (const key of SLICE) for (const t of tiersOfI(key)) for (const f of ['front', 'back']) {
      const d = sprites[`bld32.${key}.${t}.${f}`];
      if (d) expect(d.frames.every((fr) => fr.every((row) => row.length === d.w)), `${key}.${t}.${f}`).toBe(true);
    }
  });
  it('each passes lintCloseSprite directly, at its site limits (every tier, both facings)', () => {
    const sprites = ALL_SPRITES as Record<string, SpriteDef>;
    const { lot, mainBy } = measureLimits((id) => id in sprites);
    for (const key of SLICE) {
      const problems: string[] = [];
      for (const t of tiersOfI(key)) for (const f of ['front', 'back']) {
        const id = `bld32.${key}.${t}.${f}`;
        if (sprites[id]) problems.push(...lintCloseSprite(id, sprites[id], limitsFor(id, lot, mainBy)));
      }
      expect(problems, key).toEqual([]);
    }
  });
  it('for a footprint-1 type drawn as a lone tile (closeLayer.ts:305, the 32 x 48 limit), the district main-lot limit is never looser', () => {
    // limitsFor uses the main-lot minimum for every draw of the tier; that is conservative for a lone tile only if main <= lone
    const { mainBy } = measureLimits((id) => id in sprites);
    const looser: string[] = [];
    let checked = 0;
    for (const key of SLICE) {
      if (BUILDINGS[B[key]].footprint !== 1) continue;
      for (const t of tiersOfI(key)) {
        const main = mainBy[`${key}.${t}`];
        if (!main) continue;
        checked++;
        if (main.w > 32 || main.h + 16 > 48) looser.push(`${key}.${t}: ${main.w} x ${main.h}`);
      }
    }
    expect(checked).toBeGreaterThan(0); // a vacuous pass (no main-lot tier measured) is a failure
    expect(looser).toEqual([]);
  });
  it('the front has its entrance in the foot and the back has none; the back is not a copy of the front', () => {
    // The soft cast (layer 1b) adds shadow rows below the body, so the foot is measured from the body's own bottom row.
    const foot = (def: SpriteDef) => { const nb = bodyBottom(def); const rows: string[] = []; for (let y = nb - 5; y <= nb - 1; y++) rows.push(def.frames[0][y] ?? ''); return rows.join(''); };
    const problems: string[] = [];
    for (const key of SLICE) {
      const entrance = INDUSTRY_ENTRANCE[key];
      for (const t of tiersOfI(key)) {
        const f = sprites[`bld32.${key}.${t}.front`], b = sprites[`bld32.${key}.${t}.back`];
        if (!f || !b) continue;
        if (!foot(f).includes(entrance)) problems.push(`${key}.${t}: the front has no '${entrance}' entrance cells`);
        if (foot(b).includes(entrance)) problems.push(`${key}.${t}: the back has '${entrance}' entrance cells`);
        if (f.frames[0].join('') === b.frames[0].join('')) problems.push(`${key}.${t}: back is a copy of the front`);
      }
    }
    expect(problems).toEqual([]);
  });
  it('no glass key anywhere on these faces (blue glass stays with the office and the tier-7 lab); steel is grey, not blue', () => {
    const GLASS_KEYS = new Set(['Ψ', '(', ')', ',', ';']);
    const problems: string[] = [];
    for (const key of SLICE) for (const t of tiersOfI(key)) for (const f of ['front', 'back']) {
      const id = `bld32.${key}.${t}.${f}`;
      if (sprites[id] && [...sprites[id].frames.flat().join('')].some((c) => GLASS_KEYS.has(c))) problems.push(id);
    }
    expect(problems).toEqual([]);
  });
  it('the 36 slice types have distinct entrance keys (no two share a door key)', () => {
    const keys = SLICE.map((k) => INDUSTRY_ENTRANCE[k]);
    expect(keys.every((k) => typeof k === 'string')).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('the 2-tile entrances sit on a building wall row: the cells either side of the door on its bottom row are wall keys', () => {
    // The door's bottom row, measured from the sprite (the soft cast moves the foot). The flanks are a building material's face
    // keys (wall, lit or deep: layer 1b shades the wall cells beside an opening): IRON 3/4/ɡ and CONCRETE ]/{/[ (SHADED_MATS).
    const WALL_KEYS = new Set(['3', '4', 'ɡ', ']', '{', '[']);
    const problems: string[] = [];
    for (const key of ['AIRBASE', 'AIRPORT', 'SPACEPORT'] as const) {
      for (const t of tiersOfI(key)) {
        const f = sprites[`bld32.${key}.${t}.front`];
        if (!f) continue;
        const doorRows = f.frames[0].map((r, y) => (r.includes(INDUSTRY_ENTRANCE[key]) ? y : -1)).filter((y) => y >= 0);
        const row = f.frames[0][doorRows[doorRows.length - 1]] ?? '';
        const xs = [...row].map((c, x) => (c === INDUSTRY_ENTRANCE[key] ? x : -1)).filter((x) => x >= 0);
        if (xs.length === 0) { problems.push(`${key}.${t}: no door cells on the door's bottom row`); continue; }
        const left = row[xs[0] - 1] ?? '.', right = row[xs[xs.length - 1] + 1] ?? '.';
        if (!WALL_KEYS.has(left) || !WALL_KEYS.has(right)) problems.push(`${key}.${t}: door bottom row sits beside '${left}' and '${right}', not on a wall row`);
      }
    }
    expect(problems).toEqual([]);
  });
  it('no lit pixel on the bottom edge: the lowest body row holds only outline keys', () => {
    const outline = outlineKeys();
    const problems: string[] = [];
    for (const key of SLICE) for (const t of tiersOfI(key)) for (const f of ['front', 'back'] as const) {
      const def = sprites[`bld32.${key}.${t}.${f}`];
      if (!def) continue;
      for (const frame of def.frames) {
        let bottom = -1;
        frame.forEach((row, y) => { if ([...row].some((c) => c !== '.' && c !== SHADOW_SOFT_KEY)) bottom = y; });
        [...frame[bottom]].forEach((c) => { if (c !== '.' && c !== SHADOW_SOFT_KEY && !outline.has(c)) problems.push(`${key}.${t}.${f}: '${c}' on the bottom edge`); });
      }
    }
    expect(problems).toEqual([]);
  });
});

// ---- varied city blocks, task 2: the outdoor types' sprites use the full width of their main lot (render-only)
describe('outdoor sprites fill their full-width main lot', () => {
  const OUTDOOR = /^bld32\.(FARM|PASTURE|PLANTATION|FISHERY|NAVAL_BASE)\.\d\.(front|back)$/;
  // the narrowest outdoor main lot over every tier and six neighbour sets (built, open,
  // east-only, south-only, farm, water); the widest street gives the narrowest lot. Memoised: each type is swept once.
  const NB: NeighbourKind[][] = [Array(8).fill('built'), Array(8).fill('open'),
    ['built', 'open', 'open', 'open', 'open', 'open', 'open', 'open'], ['open', 'open', 'built', 'open', 'open', 'open', 'open', 'open'],
    Array(8).fill('farm'), Array(8).fill('water')];
  const lotMin = new Map<string, number>();
  const narrowest = (name: string): number => {
    if (lotMin.has(name)) return lotMin.get(name)!;
    let min = Infinity;
    for (let tier = 0; tier <= 7; tier++) for (const nb of NB) for (let x = 0; x < 3; x++) for (let y = 0; y < 2; y++) for (let h = 0; h < 16; h++) {
      const main = composeBlock({ b: B[name as keyof typeof B], tier, band: 'city', nb, h, x, y }).lots.find((l) => l.mapSprite);
      if (main) min = Math.min(min, main.w);
    }
    lotMin.set(name, min);
    return min;
  };
  it('each front and back sprite of the five types has a body no wider than the narrowest lot, and no narrower than that lot less 2 px', () => {
    const ids = Object.keys(ALL_SPRITES).filter((id) => OUTDOOR.test(id));
    expect(ids.length, 'outdoor sprite count').toBe(26);
    for (const id of ids) {
      const name = /^bld32\.([A-Z_]+)\./.exec(id)![1];
      const lot = narrowest(name);
      // the sprite is its body plus a 2 px ground cast on the right (14 -> 16 px, 22 -> 24 px), so the body is the width less 2
      const body = (ALL_SPRITES as Record<string, SpriteDef>)[id].w - 2;
      // near-full: 2 px may be lost to the lot's own outline at the narrow tiers, no more
      expect(body, id).toBeLessThanOrEqual(lot);
      expect(body, id).toBeGreaterThanOrEqual(lot - 2);
    }
  });
});

// ---- Style pass layer 1b, slices 1 to 4: the see-through soft cast replaces the hard 2 px cast
import { SHADOW_SOFT_KEY as SOFT } from '../../src/rendering/art/palette';
import { castShadowLen } from '../../src/rendering/art/palette';

/** A body (outline 'h', light 'j' inside) with a soft cast of `len` px down-right, on a canvas of (w, h). */
function softCastFrom(body: (x: number, y: number) => boolean, w: number, h: number, len: number): string[] {
  return renderScene(w, h, body, (x, y) => !body(x, y) && body(x - len, y - len));
}
/** A box of `bh` rows (4 wide) and its soft cast of `len` px. */
const softBox = (bh: number, len: number) => {
  const body = (x: number, y: number) => x >= 0 && x <= 3 && y >= 0 && y <= bh - 1;
  return softCastFrom(body, 4 + len + 1, bh + len + 1, len);
};

describe('lintCloseSprite: the soft cast (layer 1b): down-right, castShadowLen(bodyHeight) px long, +-1', () => {
  const lint = (rows: string[]) => lintCloseSprite('lot.house.a.0.front', S(rows), { maxW: 99, maxH: 99 });
  it('passes a 4-row body with its 2 px soft cast', () => {
    expect(castShadowLen(4)).toBe(2);
    expect(lint(softBox(4, 2))).toEqual([]);
  });
  it('passes a cast one px shorter or one px longer than castShadowLen (the +-1 tolerance)', () => {
    expect(lint(softBox(4, 1)), 'one short').toEqual([]);
    expect(lint(softBox(4, 3)), 'one long').toEqual([]);
  });
  it('fails a cast two px short of the 4 px a 26-row body needs', () => {
    expect(castShadowLen(26)).toBe(4);
    expect(lint(softBox(26, 2))).toEqual(expect.arrayContaining([expect.stringMatching(/soft|cast/)]));
  });
  it('fails a cast two px longer than the 2 px a 4-row body needs', () => {
    expect(lint(softBox(4, 4))).toEqual(expect.arrayContaining([expect.stringMatching(/soft|cast/)]));
  });
  it('fails a sprite that still uses the removed hard key (it is not a palette key)', () => {
    // one soft cell becomes the old hard key 'Ω': the sprite no longer validates
    let done = false;
    const rows = softBox(4, 2).map((r) => (!done && r.includes(SOFT) ? ((done = true), r.replace(SOFT, 'Ω')) : r));
    expect(lint(rows)).toEqual(expect.arrayContaining([expect.stringMatching(/unknown palette key 'Ω'/)]));
  });
  it('a sprite with no cast fails: the hard 2 px rule is gone, every close sprite carries the soft cast', () => {
    expect(lint(scene(0, 0, 0, 0))).toEqual(expect.arrayContaining([expect.stringMatching(/no soft cast/)]));
  });
});

describe('housing: every hand-drawn housing sprite uses the soft cast and none uses the hard key', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  const HOUSING = /^(lot\.(hut|house|rowhouse|apartment|tower)\.[abcd]\.\d+\.(front|back)|bld32\.ARCOLOGY\.7\.(front|back))$/;
  const ids = Object.keys(sprites).filter((id) => HOUSING.test(id));
  it('finds the 70 housing sprites (34 home lots, both facings, and the arcology)', () => {
    expect(ids.length).toBe(70);
  });
  it.each(ids)('%s uses SHADOW_SOFT_KEY and not the removed hard key', (id) => {
    const cells = sprites[id].frames.flat().join('');
    expect(cells.includes(SOFT), `${id} has no soft cast`).toBe(true);
    expect(cells.includes('Ω'), `${id} uses the hard key`).toBe(false);
  });
  it('every housing sprite passes the soft-cast lint at its site limits', () => {
    const { lot, mainBy } = measureLimits((id) => id in sprites);
    const problems: string[] = [];
    for (const id of ids) problems.push(...lintCloseSprite(id, sprites[id], limitsFor(id, lot, mainBy)));
    expect(problems).toEqual([]);
  });
});

// Layer 1b ruling (housing): the generated lot.<kind> home sprites are only a fallback. Every home lot id the city layer
// can produce must have both hand-drawn facings in the registry, so the fallback is never drawn at close zoom.
describe('housing: every composer home id has hand-drawn front and back', () => {
  const sprites = ALL_SPRITES as Record<string, SpriteDef>;
  it('every home lot sprite the composer can request has a .front and a .back', () => {
    const ids = new Set<string>();
    for (const b of Object.values(B) as number[])
      for (let tier = 0; tier <= 7; tier++)
        for (const band of ['village', 'town', 'city', 'metropolis'] as const)
          for (const h of [1, 77, 4242, 99999]) {
            for (const l of composeBlock(ctx({ b, tier, band, h })).lots) if (HOME_KINDS.has(l.kind)) ids.add(l.sprite);
          }
    expect(ids.size).toBeGreaterThan(0);
    const missing = [...ids].flatMap((id) => [`${id}.front`, `${id}.back`].filter((f) => !sprites[f]));
    expect(missing).toEqual([]);
  });
});

// Style pass layer 3b: the box types that still read as plain boxes under their group swap get a rounder roof (corners cut).
describe('rounder roofs (style pass layer 3b)', () => {
  const ROOF_IDS = ['bld32.MINT.3.front', 'bld32.MINT.4.front', 'bld32.MINT.5.front', 'bld32.MINT.6.front',
    'bld32.MARKET.1.front', 'bld32.MARKET.3.front', 'bld32.MARKET.6.front'];
  it('every listed box roof has its corners cut: the roof edge (the first row of outline keys, 7+ cells) has background at both ends (soft cast counts as background)', () => {
    const bad: string[] = [];
    const outline = outlineKeys();
    for (const id of ROOF_IDS) {
      const rows = (ALL_SPRITES as Record<string, { frames: string[][] }>)[id]?.frames[0];
      if (!rows) { bad.push(`${id}: missing`); continue; }
      const roof = rows.map((r) => r.replace(/¤/g, '.')).find((r) => { const c = r.replace(/\./g, ''); return c.length >= 7 && [...c].every((k) => outline.has(k)); });
      if (!roof) { bad.push(`${id}: no roof edge row`); continue; }
      const lead = roof.search(/[^.]/), trail = roof.length - 1 - [...roof].reverse().join('').search(/[^.]/);
      if (lead < 2 || trail > roof.length - 3) bad.push(`${id}: roof ${roof}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('god hand sprites (owner request 2026-12-18): the close-art lint and shading', () => {
  it('every fx.hand sprite passes lintCloseSprite, is about 20 x 20 px, and keeps one size across its frames', () => {
    const problems: string[] = [];
    for (const [id, def] of Object.entries(HAND_SPRITES)) {
      problems.push(...lintCloseSprite(id, def, { maxW: 20, maxH: 20 }));
      const sizes = new Set(def.frames.map((f) => `${f.length}x${f[0].length}`));
      if (sizes.size !== 1) problems.push(`${id}: frames differ in size ${[...sizes].join(' ')}`);
      if (def.w !== 20 || def.h !== 20) problems.push(`${id}: size ${def.w}x${def.h}, want 20x20`);
    }
    expect(Object.keys(HAND_SPRITES).length).toBe(5);
    expect(problems).toEqual([]);
  });

  it('every hand frame has its lit and dark steps, a sleeve and a soft cast', () => {
    const bad: string[] = [];
    for (const [id, def] of Object.entries(HAND_SPRITES)) {
      def.frames.forEach((f, i) => {
        const cells = f.join('');
        for (const k of ['Ŝ', 'D', 'ɯ']) if (!cells.includes(k)) bad.push(`${id}[${i}] has no '${k}'`);
        if (!cells.includes(SHADOW_SOFT_KEY)) bad.push(`${id}[${i}] has no cast`);
      });
    }
    expect(bad).toEqual([]);
  });
});
