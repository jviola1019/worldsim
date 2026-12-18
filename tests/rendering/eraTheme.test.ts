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
import { PALETTE, RAMPS, TEAM_KEYS, outlineKeys } from '../../src/rendering/art/palette';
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
  modern: ['concrete'], // concrete (iron stays base: a swap is one material, fix round 1)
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

// Fix round 1 (I1): a swapped key serves one material only. Palette neutrals (0-7) and the effect aliases (palette.ts
// "effect keys") are shared by design, so a swap of one of them would recolour pixels that are not that material.
const NEUTRAL_KEYS = ['0', '1', '2', '3', '4', '5', '6', '7'];
const EFFECT_ALIAS_KEYS = new Set(['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'η', 'θ', 'ι', 'κ', 'λ', 'μ', 'ν', 'ξ', 'π', 'ρ', 'σ', 'τ', 'υ', 'φ', 'χ', 'ψ', 'ω', 'Δ', 'Λ', 'I', 'J', 'R', 'W', 'Z', 'v', '9']);

describe('era material swaps (fix round 1): one material per swapped key', () => {
  it('no swapped key is a palette neutral (0 to 7) or an effect alias', () => {
    for (const g of ET.ERA_GROUPS)
      for (const k of Object.keys(SWAPS[g] ?? {})) {
        expect(NEUTRAL_KEYS.includes(k), `${g} swaps neutral ${k}`).toBe(false);
        expect(EFFECT_ALIAS_KEYS.has(k), `${g} swaps effect alias ${k}`).toBe(false);
      }
  });

  it('every key in MATERIAL_STEP_KEYS belongs to one material and carries that material ramp colour at its step', () => {
    const seen = new Map<string, string>();
    for (const [m, steps] of Object.entries(STEP_KEYS))
      for (const [s, keys] of Object.entries(steps))
        for (const k of keys as string[]) {
          expect(seen.has(k), `key ${k} in ${seen.get(k)} and ${m}`).toBe(false);
          seen.set(k, m);
          expect(PALETTE[k]?.toLowerCase(), `${m} key ${k} colour`).toBe(RAMPS[m as keyof typeof RAMPS][Number(s)].toLowerCase());
        }
  });

  it('no building sprite draws a swappable material step with an effect alias of the same colour (no mixed ramp)', () => {
    const swappable = new Set<string>();
    for (const [m, steps] of Object.entries(STEP_KEYS)) for (const s of Object.keys(steps as object)) swappable.add(RAMPS[m as keyof typeof RAMPS][Number(s)].toLowerCase());
    const bad: string[] = [];
    for (const [id, def] of Object.entries(ALL_SPRITES)) {
      if (!isBuilding(id)) continue;
      const used = new Set(def.frames.flat().join(''));
      for (const ch of used) if (EFFECT_ALIAS_KEYS.has(ch) && swappable.has(PALETTE[ch]?.toLowerCase() ?? '')) bad.push(`${id}:${ch}`);
    }
    // Known exception (open, fix round 1): the entrance doors are alias keys (κ μ υ φ χ λ) with the material colour. A re-key to a
    // material letter collides with the shading pass and the back of the same sprite (closeArt entrance checks), so the doors stay
    // base colour in every group until the owner picks a door-key scheme. Any other sprite that mixes an alias is a failure.
    const KNOWN_DOOR_ALIASES = new Set([
      "bld32.ARENA.2.front:λ", "bld32.ARENA.6.front:λ", "bld32.AIRPORT.6.front:λ", "bld32.FARM.0.front:κ", "bld32.FARM.1.front:κ",
      "bld32.FARM.3.front:κ", "bld32.FARM.5.front:κ", "bld32.FARM.6.front:κ", "bld32.PASTURE.1.front:μ", "bld32.PASTURE.5.front:μ",
      "bld32.LUMBER.1.front:υ", "bld32.LUMBER.5.front:υ", "bld32.QUARRY.1.front:φ", "bld32.POWER_FOSSIL.5.front:χ", "bld32.POWER_FOSSIL.6.front:χ",
    ]);
    expect(bad.filter((x) => !KNOWN_DOOR_ALIASES.has(x)).slice(0, 20)).toEqual([]);
    expect(bad.length).toBe(KNOWN_DOOR_ALIASES.size); // the exception list is exact: a fixed door must leave it
  });
});
