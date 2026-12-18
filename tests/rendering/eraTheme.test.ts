// Style pass layer 2: the era group of a tile (the owning nation's era, eight groups; unowned land is wild).
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { ERA_GROUPS, eraGroupOf, tileEraGroup } from '../../src/rendering/art/eraTheme';

describe('eraGroupOf maps the 16 eras to 8 groups', () => {
  const want: Record<number, string> = {
    0: 'wild', 1: 'wild', 2: 'farmland', 3: 'farmland', 4: 'classical', 5: 'medieval', 6: 'medieval',
    7: 'industrial', 8: 'industrial', 9: 'modern', 10: 'modern', 11: 'digital', 12: 'digital',
    13: 'future', 14: 'future', 15: 'future',
  };
  it('gives the brief mapping for every era from 0 to 15', () => {
    for (let e = 0; e <= 15; e++) expect(eraGroupOf(e), `era ${e}`).toBe(want[e]);
  });
  it('lists the eight groups in order', () => {
    expect([...ERA_GROUPS]).toEqual(['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future']);
  });
});

describe('tileEraGroup', () => {
  it('is wild for an unowned tile, whatever the era of any nation', () => {
    const sim = makeSim('era-theme', 64);
    const i = 5 * sim.w.map.w + 5;
    expect(sim.w.map.owner[i]).toBe(0);
    expect(tileEraGroup(sim, i)).toBe('wild');
  });
  it("gives the owner's group for an owned tile", () => {
    const sim = makeSim('era-theme-owned', 64);
    const civ = [...sim.w.civs.values()][0];
    const i = 5 * sim.w.map.w + 5;
    sim.w.map.owner[i] = civ.id;
    civ.era = 7;
    expect(tileEraGroup(sim, i)).toBe('industrial');
    civ.era = 13;
    expect(tileEraGroup(sim, i)).toBe('future');
  });
});

// Style pass layer 3a: per-era material swaps for building sprites. The swap unit is a material ramp (steps 1 to n-1; the
// outline step 0 is never swapped). The tables are read through `import *` so a missing export is an assertion failure.
import * as ET from '../../src/rendering/art/eraTheme';
import { RAMPS, TEAM_KEYS, outlineKeys } from '../../src/rendering/art/palette';
import { ALL_SPRITES } from '../../src/rendering/art/index';

const SWAPS = ((ET as any).ERA_SWAPS ?? {}) as Record<string, Record<string, string>>;
const TARGETS = ((ET as any).ERA_RAMP_TARGETS ?? {}) as Record<string, Record<string, Record<number, string>>>;
const STEP_KEYS = ((ET as any).MATERIAL_STEP_KEYS ?? {}) as Record<string, Record<number, string[]>>;
const isBuilding = (id: string): unknown => ((ET as any).isBuildingSprite ? (ET as any).isBuildingSprite(id) : 'missing');

/** WCAG relative luminance of a #rrggbb colour. */
function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The material each non-wild group swaps, and the materials its theme names in the spec table (era groups). */
const THEME_NAMED: Record<string, string[]> = {
  farmland: ['stone', 'thatch', 'terracotta'], // mud brick walls, straw roofs, terracotta
  classical: ['stone', 'terracotta', 'timber'], // white stone, red tile, bronze trim
  medieval: ['thatch'], // slate roofs; the timber frame is the base timber (ruling 3, not swapped)
  industrial: ['brick', 'concrete'], // brick, soot (the concrete step)
  modern: ['concrete', 'iron'], // concrete, steel
  digital: ['glass', 'thatch'], // glass trim, green roofs
  future: ['stone', 'glass', 'thatch', 'timber'], // white, crystal, glow
};
const NON_WILD = ['farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future'];

describe('era material swaps (layer 3a): tables', () => {
  it('has a swap record for every group, and the wild group is the identity (no swaps)', () => {
    expect(Object.keys(SWAPS).sort()).toEqual([...ET.ERA_GROUPS].sort());
    expect(SWAPS.wild).toEqual({});
  });

  it('every non-wild group swaps every key of the materials its theme names', () => {
    for (const g of NON_WILD) {
      for (const m of THEME_NAMED[g]) {
        const keys = Object.values(STEP_KEYS[m] ?? {}).flat();
        expect(keys.length, `${g} names ${m} but it has no step keys`).toBeGreaterThan(0);
        for (const k of keys) expect(SWAPS[g]?.[k], `${g} swaps ${m} key ${k}`).toBeDefined();
      }
    }
  });

  it('no group swaps an outline key (ramp step 0) or a team key (T, U, V)', () => {
    const outline = outlineKeys();
    for (const g of ET.ERA_GROUPS)
      for (const k of Object.keys(SWAPS[g] ?? {})) {
        expect(outline.has(k), `${g} swaps outline key ${k}`).toBe(false);
        expect((TEAM_KEYS as readonly string[]).includes(k), `${g} swaps team key ${k}`).toBe(false);
      }
  });

  it('swaps only whole material ramps: a material is swapped at every key step or not at all', () => {
    for (const g of NON_WILD) {
      const t = TARGETS[g] ?? {};
      for (const m of Object.keys(t)) {
        const steps = Object.keys(t[m]).map(Number);
        const want = Object.keys(STEP_KEYS[m] ?? {}).map(Number).sort((a, b) => a - b);
        expect(steps.sort((a, b) => a - b), `${g} ${m} steps`).toEqual(want);
      }
    }
  });

  it('a face swaps with its dark and lit steps: if m-1, m or m+1 is swapped, all three are (outline excluded)', () => {
    for (const g of NON_WILD)
      for (const m of Object.keys(TARGETS[g] ?? {})) {
        const S = new Set(Object.keys(TARGETS[g][m]).map(Number));
        const keyed = (s: number) => STEP_KEYS[m]?.[s] !== undefined; // a shading step only counts if it has keys (stone has none at step 4)
        const L = RAMPS[m as keyof typeof RAMPS].length;
        for (let c = 2; c <= L - 2; c++) {
          if (!(S.has(c - 1) || S.has(c) || S.has(c + 1))) continue;
          const face = [c - 1, c, c + 1].filter(keyed);
          expect(face.every((s) => S.has(s)), `${g} ${m} face ${c}`).toBe(true);
        }
      }
  });

  it('keeps the luminance order (outline darkest, steps rising) and 3:1 outline contrast on every swapped ramp', () => {
    for (const g of NON_WILD)
      for (const m of Object.keys(TARGETS[g] ?? {})) {
        const outline = RAMPS[m as keyof typeof RAMPS][0];
        const steps = Object.keys(TARGETS[g][m]).map(Number).sort((a, b) => a - b);
        let prev = lum(outline);
        for (const s of steps) {
          const hex = TARGETS[g][m][s];
          expect(lum(hex), `${g} ${m} step ${s} above the step before`).toBeGreaterThan(prev);
          prev = lum(hex);
        }
        const lightest = TARGETS[g][m][steps[steps.length - 1]];
        expect(contrast(outline, lightest), `${g} ${m} outline contrast`).toBeGreaterThanOrEqual(3);
      }
  });
});

describe('era material swaps (layer 3a): scope', () => {
  it('swaps building sprites only (bld.*, bld32.*, the building lots), never terrain, nature, units or fx', () => {
    expect(isBuilding('bld.HOUSE.1')).toBe(true);
    expect(isBuilding('bld32.FIRE_STATION.5.front')).toBe(true);
    expect(isBuilding('lot.house.a.0')).toBe(true);
    expect(isBuilding('lot.house.a.0.front')).toBe(true);
    expect(isBuilding('lot.tree.0')).toBe(false);
    expect(isBuilding('lot.car.h.0')).toBe(false);
    expect(isBuilding('ter.grass.0')).toBe(false);
    expect(isBuilding('nat.rock.0')).toBe(false);
    expect(isBuilding('unit.person.0')).toBe(false);
    expect(isBuilding('fx.fire')).toBe(false);
    expect(isBuilding('ico.house')).toBe(false);
  });

  it('gives a nation that changes era group a new stamp, and keeps the stamp within a group', () => {
    const sim = { w: { civs: new Map([[1, { id: 1, era: 3 }]]) } } as any;
    const farmland = ET.civEraStamp(sim);
    sim.w.civs.get(1).era = 5; // medieval
    const medieval = ET.civEraStamp(sim);
    expect(medieval).not.toBe(farmland);
    sim.w.civs.get(1).era = 6; // still medieval: no re-plan
    expect(ET.civEraStamp(sim)).toBe(medieval);
  });
});
