/** Each late era has buildings of its own (owner 2026-12-25: "New colours and buildings"). Drawing only. */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { FUTURE_LOT_SPRITES, FUTURE_MAP_SPRITES, LATE_LOTS, LATE_LOOKS } from '../../src/rendering/art/future';
import { lintCloseSprite, lintMirror } from '../../src/rendering/art/closeArt';
import { LATE_GREYS, LATE_RAMP_TARGETS, LOOK_SWAPS, MATERIAL_STEP_KEYS, OLD_HOMES, eraLook, lateBand, lookOf, renewed, tileLook, type SwapMaterial } from '../../src/rendering/art/eraTheme';
import { RAMPS, hexToRgb } from '../../src/rendering/art/palette';
import { rasterizeSprite } from '../../src/rendering/art/raster';
import { blockContext, blockSignature, composeBlock, isDetailTile, type BlockContext } from '../../src/rendering/cityBlocks';
import { TerrainLayer } from '../../src/rendering/terrainLayer';
import { hash3 } from '../../src/core/rng';

const BANDS = ['e', 'f', 'g', 'h', 'i'] as const, KINDS = [...LATE_LOTS];
const LATE = /^lot\.\w+\.([e-i])\.\d$/;
const picture = (id: string, era: number) => rasterizeSprite(ALL_SPRITES[id], undefined, LOOK_SWAPS[lookOf(era)]);
const mean = (id: string, era: number): number[] => {
  const { data } = picture(id, era), sum = [0, 0, 0, 0];
  for (let k = 0; k < data.length; k += 4) if (data[k + 3] === 255) { for (let c = 0; c < 3; c++) sum[c] += data[k + c]; sum[3]++; }
  return sum.slice(0, 3).map((v) => v / sum[3]);
};

describe('the late eras: which homes are redrawn', () => {
  it('eras 11 to 15 have a style each, and no earlier era has one', () => {
    expect(Array.from({ length: 16 }, (_, e) => lateBand(e) ?? '-').join('')).toBe('-----------efghi');
    expect(new Set([11, 12, 13, 14, 15].map(eraLook)).size).toBe(5);
    expect(eraLook(9)).toBe(eraLook(10));
  });
  it('the agreed share of homes keeps its old look, down to none in the last era', () => {
    for (let era = 11; era <= 15; era++) {
      let old = 0;
      for (let k = 0; k < 20000; k++) if (!renewed(era, hash3(k, era, 9))) old++;
      expect(old / 20000, `era ${era}`).toBeCloseTo(OLD_HOMES[era - 11], 1);
    }
    expect(OLD_HOMES[4]).toBe(0);
    expect(renewed(10, 0xffffffff)).toBe(false);
  });
});

describe('the late eras: the drawings', () => {
  it('hold every kind in two looks and both sides, up close and on the map, and pass the close-art rules', () => {
    expect(Object.keys(FUTURE_LOT_SPRITES)).toHaveLength(5 * KINDS.length * LATE_LOOKS * 2);
    expect(Object.entries(FUTURE_LOT_SPRITES).flatMap(([id, def]) => lintCloseSprite(id, def, { maxW: 32, maxH: 48 }))).toEqual([]);
    for (const id of Object.keys(FUTURE_LOT_SPRITES).filter((k) => k.endsWith('.front'))) expect(lintMirror(FUTURE_LOT_SPRITES[id], FUTURE_LOT_SPRITES[id.replace('.front', '.back')]), id).toEqual([]);
    for (const b of BANDS) for (const key of ['HOUSE', 'SUBURB', 'TOWNHOUSE', 'TENEMENT', 'APARTMENT', 'TOWER', 'MARKET', 'OFFICE', 'BANK']) for (let v = 0; v < LATE_LOOKS; v++) {
      const def = FUTURE_MAP_SPRITES[`bld.${key}.late${b}${v}`];
      expect(def.w, key).toBeLessThanOrEqual(10);
      expect(def.h, key).toBeLessThanOrEqual(28);
    }
  });
  it('two eras never look alike: other shapes and other colours, for every kind', () => {
    for (const kind of KINDS) for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
      const one = `lot.${kind}.${BANDS[a]}.0.front`, two = `lot.${kind}.${BANDS[b]}.0.front`;
      const p = picture(one, 11 + a).data, q = picture(two, 11 + b).data, m = mean(one, 11 + a), n = mean(two, 11 + b);
      let differ = 0, all = 0;
      for (let k = 0; k < p.length; k += 4) { if (p[k + 3] < 255 && q[k + 3] < 255) continue; all++; if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) + Math.abs(p[k + 3] - q[k + 3]) > 30) differ++; }
      expect(differ / all, `${one} and ${two}`).toBeGreaterThan(0.2);
      expect(Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]), `${one} and ${two}: mean colour`).toBeGreaterThan(12);
    }
  });
  it('no red brick, tile or thatch in a renewed building, and every ramp steps up from a dark outline', () => {
    const old = new Set([...'=<>#%^&*+Γ', 'Ξ', 'Φ']);
    for (const [id, def] of Object.entries({ ...FUTURE_LOT_SPRITES, ...FUTURE_MAP_SPRITES })) expect(def.frames.flat().join('').split('').filter((k) => old.has(k)), id).toEqual([]);
    const lum = (hex: string) => { const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    for (const m of ['porcelain', 'silver', 'amethyst', 'solar'] as const) {
      const l = RAMPS[m].map(lum);
      expect([...l].sort((a, b) => a - b)).toEqual(l);
      expect((l[l.length - 1] + 0.05) / (l[0] + 0.05), m).toBeGreaterThan(3);
    }
  });
});

describe('the late eras: every other building takes its era\'s colours', () => {
  const lum = (hex: string) => { const [r, g, b] = hexToRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  it('whole ramps, rising from the outline, 3:1 against it', () => {
    for (const b of BANDS) for (const [m, steps] of Object.entries(LATE_RAMP_TARGETS[b]) as [SwapMaterial, Record<number, string>][]) {
      expect(Object.keys(steps), `${b} ${m}`).toEqual(Object.keys(MATERIAL_STEP_KEYS[m]));
      const l = [RAMPS[m][0], ...Object.values(steps)].map(lum);
      for (let k = 1; k < l.length; k++) expect(l[k], `${b} ${m} step ${k}`).toBeGreaterThan(l[k - 1]);
      expect((l[l.length - 1] + 0.05) / (l[0] + 0.05), `${b} ${m}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('the plain greys of the older drawings are tinted as one ramp, which keeps rising', () => {
    for (const b of BANDS) { const l = (['0', '1', '2', '3', '4', '5', '6', '7'] as const).map((k) => lum(LATE_GREYS[b][k])); expect([...new Set(l)].sort((x, y) => x - y), b).toEqual(l); expect((l[7] + 0.05) / (l[0] + 0.05), b).toBeGreaterThan(7); }
  });
  // Homes, shops and offices are 1 to 3 % of the buildings of a late world (measured 2026-12-26): these are the others.
  it.each(['FACTORY', 'SCHOOL', 'HOSPITAL', 'ARENA', 'WORKSHOP', 'POWER_FOSSIL', 'LIBRARY', 'TEMPLE'])('%s differs between any two late eras, on the map and up close', (key) => {
    for (const id of Object.keys(ALL_SPRITES).filter((k) => new RegExp(`^bld(32)?\\.${key}\\.[67](\\.front)?$`).test(k)))
      for (let a = 11; a <= 15; a++) for (let b = a + 1; b <= 15; b++) {
        const m = mean(id, a), n = mean(id, b);
        expect(Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]), `${id}: eras ${a} and ${b}`).toBeGreaterThan(8);
      }
  });
});

describe('the late eras: in a town', () => {
  const sim = makeSim('late-look', 64, (c) => { c.settings.startEra = 10; });
  const m = sim.w.map, blocks = [...Array(m.n).keys()].filter((i) => isDetailTile(m, i));
  const at = (era: number): { c: BlockContext; lots: ReturnType<typeof composeBlock>['lots'] }[] => { for (const c of sim.w.civs.values()) c.era = era; return blocks.map((i) => { const c = blockContext(sim, i)!; return { c, lots: composeBlock(c).lots }; }); };

  it('up to era 10 no lot is late; from era 11 on homes, shops and offices are, in their own era\'s style', () => {
    expect(blocks.length).toBeGreaterThan(20);
    expect(at(10).flatMap((b) => b.lots).filter((l) => LATE.test(l.sprite))).toEqual([]);
    for (let era = 11; era <= 15; era++) {
      const lots = at(era).flatMap((b) => b.lots).filter((l) => LATE_LOTS.has(l.kind) || l.kind === 'hut'), late = lots.filter((l) => LATE.test(l.sprite));
      expect(new Set(late.map((l) => LATE.exec(l.sprite)![1]))).toEqual(new Set([BANDS[era - 11]]));
      expect(1 - late.length / lots.length, `era ${era}`).toBeLessThan(OLD_HOMES[era - 11] + 0.12);
      expect(lots.filter((l) => !LATE.test(l.sprite)).every((l) => l.old), 'an old home keeps its old colours').toBe(true);
      for (const l of late) expect(ALL_SPRITES[`${l.sprite}.front`], l.sprite).toBeDefined();
    }
  });
  it('a tile is drawn in its nation\'s look: the era group up to era 10, then the era itself', () => {
    const i = blocks[0], seen = [9, 10, 11, 12, 13, 14, 15].map((era) => { for (const c of sim.w.civs.values()) c.era = era; return tileLook(sim, i); });
    expect(seen).toEqual(['modern', 'modern', 'e', 'f', 'g', 'h', 'i']);
  });
  it('a new era redraws the town (its signature changes) and leaves the simulation alone', () => {
    const flags = m.bldFlags.slice(), signs = [10, 11, 12, 13, 14, 15].map((era) => blockSignature(at(era)[0].c));
    expect(new Set(signs).size).toBe(6);
    expect(m.bldFlags).toEqual(flags);
  });
  it('on the map too: homes take the drawing of their nation\'s era', () => {
    const ids: string[] = [];
    const atlas = { buildingId: (key: string, tier: number) => `bld.${key}.${tier}` };
    const layer = Object.assign(Object.create(TerrainLayer.prototype), { sim, atlas }) as TerrainLayer;
    for (let era = 10; era <= 15; era++) {
      for (const c of sim.w.civs.values()) c.era = era;
      const got = blocks.map((i) => layer.spriteIdFor(i)!).filter((id) => /late/.test(id));
      if (era === 10) expect(got).toEqual([]);
      else { expect(got.length).toBeGreaterThan(5); for (const id of got) { expect(ALL_SPRITES[id], id).toBeDefined(); expect(id).toContain(`late${BANDS[era - 11]}`); } }
      ids.push(...got);
    }
    expect(new Set(ids).size).toBeGreaterThan(10);
  });
});
