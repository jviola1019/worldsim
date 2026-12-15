/**
 * Art part 1, Task 1: close-art plumbing. Keys, facing, the fallback resolver, the style lint and the draw-site helpers.
 */
import { describe, it, expect } from 'vitest';
import { lotFacing, tileFacing, closeLotId, closeBuildingId, lintCloseSprite, lintMirror } from '../../src/rendering/art/closeArt';
import { S } from '../../src/rendering/art/types';
import type { SpriteDef } from '../../src/rendering/art/types';
import { BuildingSpriteIndex } from '../../src/rendering/art/select';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { BUILDING_KEYS, type BuildingKey } from '../../src/civilizations/buildingTypes';
import { outlineKeys, PALETTE } from '../../src/rendering/art/palette';
import type { BlockPlan, Lot, StreetSeg } from '../../src/rendering/cityBlocks';
import { TileMap } from '../../src/world/tilemap';

const atlasOf = (ids: string[]) => ({ has: (id: string) => ids.includes(id) });
const plan = (streets: Partial<StreetSeg>[], lots: Lot[] = []): BlockPlan => ({
  ground: '#000',
  streets: streets.map((s) => ({ x: 0, y: 0, w: 1, h: 1, surface: 'paved', sidewalk: false, ...s })),
  edges: [],
  lots,
  features: [],
  trees: [],
});
const LOT: Lot = { x: 4, y: 4, w: 10, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'grass' };
const LIMITS = { maxW: 16, maxH: 26 };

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

  it('closeBuildingId returns the grid at or below the tier, and null when none exists', () => {
    const a = atlasOf(['bld32.HOUSE.3.front']);
    expect(closeBuildingId(a, 'HOUSE', 5, 'front')).toBe('bld32.HOUSE.3.front');
    expect(closeBuildingId(a, 'HOUSE', 2, 'front')).toBeNull();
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

describe('lintCloseSprite', () => {
  const shade = outlineKeys();
  // a 4×4 body: dark outline on every edge, light face in the middle; anchor bottom centre
  const good = S(['hhhh', 'hjjh', 'hjjh', 'hhhh']);
  const lint = (def: SpriteDef, limits = LIMITS) => lintCloseSprite('bld32.TEST.0.front', def, limits);

  it('passes a sprite with palette keys, outlines and a bottom-centre anchor', () => {
    expect(shade.size).toBeGreaterThan(0);
    expect(lint(good)).toEqual([]);
  });
  it('flags a key that is not in the palette', () => {
    expect(lint(S(['hhhh', 'h?hh', 'hhhh']))).toEqual(expect.arrayContaining([expect.stringMatching(/palette/i)]));
  });
  it('flags an edge pixel that is not an outline or shadow key', () => {
    // 'j' (light green) on the edge of a 3×3 block
    expect(lint(S(['jjj', 'jhj', 'jjj']))).toEqual(expect.arrayContaining([expect.stringMatching(/edge|outline/i)]));
  });
  it('flags a shadow up or left of the body', () => {
    // dark pixels only on the top-left: the shadow sits up and left of the body
    const bad = S(['hhh.', 'hjj.', 'hjj.', '....']);
    expect(lint(bad)).toEqual(expect.arrayContaining([expect.stringMatching(/shadow/i)]));
  });
  it('flags a sprite over the size limit', () => {
    expect(lint(S(['h'.repeat(17), 'h'.repeat(17)]))).toEqual(expect.arrayContaining([expect.stringMatching(/size/i)]));
    expect(lint(S(Array(27).fill('hhhh')))).toEqual(expect.arrayContaining([expect.stringMatching(/size/i)]));
  });
  it('flags an anchor that is not bottom centre', () => {
    expect(lint({ ...good, ax: 0 })).toEqual(expect.arrayContaining([expect.stringMatching(/anchor/i)]));
    expect(lint({ ...good, ay: 0 })).toEqual(expect.arrayContaining([expect.stringMatching(/anchor/i)]));
  });
  it('flags team keys over 15 % of opaque pixels', () => {
    const team = S(['hhhh', 'hTTh', 'hhhh']); // 2 of 12 opaque = 16.7 %
    expect(lint(team)).toEqual(expect.arrayContaining([expect.stringMatching(/team/i)]));
    expect(lint(S(['hhhh', 'hThh', 'hhhh']))).toEqual([]); // 1 of 12 = 8.3 %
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
  it('the palette is the source of the outline keys', () => {
    for (const k of shade) expect(PALETTE[k]).toBeDefined();
  });
});
