// Style pass layer 2: the nature scatter is pure, hash-driven and era-aware (round nature kit).
import { describe, it, expect } from 'vitest';
import { natureScatter, isMidDecor, NATURE_VARIANTS, type Decor } from '../../src/rendering/natureScatter';
import { T } from '../../src/world/terrain';

const none = () => false;
const kindOf = (d: Decor) => d.id.split('.')[1];
const open = (fn: (h: number) => Decor[]) => Array.from({ length: 64 }, (_, h) => fn(h * 7919 + 3));

describe('natureScatter', () => {
  it('is deterministic for the same inputs', () => {
    const a = natureScatter(T.GRASS, 200, 'wild', false, 12345, none);
    const b = natureScatter(T.GRASS, 200, 'wild', false, 12345, none);
    expect(b).toEqual(a);
  });

  it('returns no Decor where blocked is true', () => {
    expect(natureScatter(T.GRASS, 200, 'wild', false, 12345, () => true)).toEqual([]);
  });

  it('returns no Decor on water or mountains', () => {
    expect(natureScatter(T.DEEP, 0, 'wild', false, 1, none)).toEqual([]);
    expect(natureScatter(T.LAKE, 0, 'wild', false, 1, none)).toEqual([]);
    expect(natureScatter(T.MOUNTAIN, 20, 'wild', false, 1, none)).toEqual([]);
  });

  it('returns at least 3 Decor on a fertile grassland tile for every hash', () => {
    for (const d of open((h) => natureScatter(T.GRASS, 205, 'wild', false, h, none))) expect(d.length).toBeGreaterThanOrEqual(3);
  });

  it('keeps every offset inside the 32 px tile', () => {
    for (const d of open((h) => natureScatter(T.GRASS, 205, 'modern', true, h, none, true)))
      for (const p of d) expect(p.x >= 0 && p.x < 32 && p.y >= 0 && p.y < 32).toBe(true);
  });

  it('near a town, farmland gives orchard, hedgerow or field, modern gives avenue_tree or planter, future gives crystal', () => {
    const farm = open((h) => natureScatter(T.GRASS, 205, 'farmland', true, h, none)).flat().map(kindOf);
    expect(farm.some((k) => ['orchard', 'hedgerow', 'field'].includes(k))).toBe(true);
    const modern = open((h) => natureScatter(T.GRASS, 205, 'modern', true, h, none)).flat().map(kindOf);
    expect(modern.some((k) => k === 'avenue_tree' || k === 'planter')).toBe(true);
    const future = open((h) => natureScatter(T.GRASS, 205, 'future', true, h, none)).flat().map(kindOf);
    expect(future.some((k) => k === 'crystal')).toBe(true);
  });

  it('wild land near a town gives none of the era kinds', () => {
    const era = ['orchard', 'hedgerow', 'field', 'avenue_tree', 'planter', 'crystal'];
    const kinds = open((h) => natureScatter(T.GRASS, 205, 'wild', true, h, none, true)).flat().map(kindOf);
    for (const k of kinds) expect(era).not.toContain(k);
  });

  it('only emits tree kinds when trees is true (the sim shows trees there)', () => {
    const without = open((h) => natureScatter(T.FOREST, 175, 'wild', false, h, none)).flat().map(kindOf);
    expect(without.some((k) => k.startsWith('tree_'))).toBe(false);
    const withTrees = open((h) => natureScatter(T.FOREST, 175, 'wild', false, h, none, true)).flat().map(kindOf);
    expect(withTrees.some((k) => k.startsWith('tree_'))).toBe(true);
  });

  it('every id it can return is a nat sprite id within the kind variant count', () => {
    const ids = open((h) => natureScatter(T.FOREST, 200, 'modern', true, h, none, true)).flat().map((d) => d.id);
    for (const id of ids) {
      const [, kind, v] = id.split('.');
      expect(NATURE_VARIANTS[kind], id).toBeGreaterThan(Number(v));
    }
  });
});

// Review focus 4: decor stays on its own tile. The sprite's footprint (body plus cast) is inside the 32 px tile, so it can
// never be drawn onto a neighbouring lot, street or quay.
import { NAT_DIMS } from '../../src/rendering/art/nature';
import { decorAnchor } from '../../src/rendering/natureScatter';

describe('decor footprint stays inside its own 32 px tile (review focus 4)', () => {
  it('every decor sprite with its cast lies inside the tile, for every biome, era group and hash', () => {
    const bad: string[] = [];
    const biomes = [T.GRASS, T.FOREST, T.JUNGLE, T.TAIGA, T.SNOW, T.BEACH, T.SWAMP, T.DESERT, T.HILLS, T.SAVANNA];
    for (const biome of biomes)
      for (const group of ['wild', 'farmland', 'modern', 'future'] as const)
        for (const near of [false, true])
          for (let h = 0; h < 200; h++)
            for (const d of natureScatter(biome, 255, group, near, h * 7919 + 3, none, true)) {
              const dim = NAT_DIMS[d.id];
              const a = decorAnchor(d);
              const left = a.x - dim.ax, right = left + dim.w - 1, top = a.y - (dim.h - 1), bottom = a.y;
              if (left < 0 || top < 0 || right > 31 || bottom > 31) bad.push(`${d.id} at ${d.x},${d.y}: ${left},${top}..${right},${bottom}`);
            }
    expect(bad.slice(0, 5)).toEqual([]);
  });
});

describe('mid zoom keeps only the larger kinds (layer 2, ruling 4 as amended: rocks are close-only)', () => {
  it('keeps trees, ponds and the orchard, field and hedgerow rows at mid zoom', () => {
    for (const id of ['nat.tree_broad.0', 'nat.tree_jungle.0', 'nat.tree_conifer.1', 'nat.pond.0', 'nat.orchard.0', 'nat.field.0', 'nat.hedgerow.0']) expect(isMidDecor(id)).toBe(true);
  });

  it('drops rocks and the speckle kinds at mid zoom', () => {
    for (const id of ['nat.rock.0', 'nat.rock.1', 'nat.bush.0', 'nat.flowers.0', 'nat.tallgrass.1', 'nat.avenue_tree.0', 'nat.crystal.0']) expect(isMidDecor(id)).toBe(false);
  });
});
