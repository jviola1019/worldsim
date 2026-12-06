/**
 * Round 6: nation colour on buildings becomes an accent (muted), so cities are not one flat hue.
 */
import { describe, it, expect } from 'vitest';
import { mutedTeamShades, hexToRgb } from '../../src/rendering/art/palette';
import { composeBlock, streetPoint, type BlockContext } from '../../src/rendering/cityBlocks';
import { B } from '../../src/civilizations/buildingTypes';

const dist = (a: string, b: string) => {
  const [r1, g1, b1] = hexToRgb(a), [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
};

describe('muted nation colour', () => {
  it('sits closer to the neutral material than to the nation colour', () => {
    const t = mutedTeamShades('#c9463d').T;
    expect(dist(t, '#9a8f86')).toBeLessThan(dist(t, '#c9463d'));
  });
  it('is deterministic and still tells nations apart', () => {
    expect(mutedTeamShades('#3a7bd5')).toEqual(mutedTeamShades('#3a7bd5'));
    expect(mutedTeamShades('#3a7bd5').T).not.toBe(mutedTeamShades('#c9463d').T);
  });
});

describe('street-scale walkers and traffic', () => {
  const ctx: BlockContext = { b: B.HOUSE, tier: 6, band: 'city', nb: Array(8).fill('built'), road: 0, h: 99 };
  const plan = composeBlock(ctx);
  it('people walk on sidewalks and vehicles drive in the lane, always inside a street', () => {
    for (let k = 0; k < 50; k++)
      for (const t of [0, 0.37, 0.99]) {
        for (const lane of [false, true]) {
          const p = streetPoint(plan, k * 7919, t, lane)!;
          expect(p).toBeTruthy();
          const inside = plan.streets.some((s) => p.x >= s.x && p.x < s.x + s.w && p.y >= s.y && p.y < s.y + s.h);
          expect(inside).toBe(true);
          const s = plan.streets[p.seg];
          const across = s.w < s.h ? p.x - s.x : p.y - s.y;
          const width = Math.min(s.w, s.h);
          if (lane) expect(across).toBeGreaterThan(0), expect(across).toBeLessThan(width - 1);
          else expect(across === 0 || across === width - 1).toBe(true);
        }
      }
  });
  it('a block with no street has no street point', () => {
    const lone = composeBlock({ ...ctx, nb: Array(8).fill('open') });
    expect(streetPoint(lone, 1, 0.5, false)).toBeNull();
  });
});

// ---- Round 11 Foundations, Task 5: material ramps, era accents, tints (spec §6)
import { RAMPS, ERA_ACCENTS, TINTS, shade, PALETTE, type Material } from '../../src/rendering/art/palette';
import { ERA_NAMES } from '../../src/technology/techData';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { rasterizeSprite } from '../../src/rendering/art/raster';
import { createHash } from 'crypto';

const MATERIALS: Material[] = ['grass', 'dryGrass', 'sand', 'stone', 'rock', 'snow', 'timber', 'thatch', 'terracotta', 'slate', 'brick', 'concrete', 'glass', 'waterDeep', 'waterShallow', 'foam', 'ice', 'soil', 'ash', 'alien', 'crystal', 'corrupt'];
const lin = (c: number) => (c /= 255) <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
const lum = (hex: string) => { const [r, g, b] = hexToRgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };

describe('material ramps (style bible)', () => {
  it('every ramp has 4–6 shades, darkest first', () => {
    expect(Object.keys(RAMPS).sort()).toEqual([...MATERIALS].sort());
    for (const m of MATERIALS) {
      const r = RAMPS[m];
      expect(r.length).toBeGreaterThanOrEqual(4);
      expect(r.length).toBeLessThanOrEqual(6);
      for (let i = 1; i < r.length; i++) expect(lum(r[i])).toBeGreaterThan(lum(r[i - 1]));
    }
  });
  it('ramp outline shade is never pure black', () => {
    for (const m of MATERIALS) expect(RAMPS[m][0]).not.toBe('#000000');
  });
  it('existing palette materials keep their palette hex values in the ramp', () => {
    expect(RAMPS.grass).toEqual(expect.arrayContaining([PALETTE.h, PALETTE.i, PALETTE.j, PALETTE.k]));
    expect(RAMPS.sand).toEqual(expect.arrayContaining([PALETTE.C, PALETTE.B, PALETTE.A]));
    expect(RAMPS.stone).toEqual(expect.arrayContaining([PALETTE.s, PALETTE.t, PALETTE.u]));
    expect(RAMPS.timber).toEqual(expect.arrayContaining([PALETTE.a, PALETTE.b, PALETTE.c, PALETTE.d, PALETTE.e]));
    expect(RAMPS.snow).toEqual(expect.arrayContaining([PALETTE['5'], PALETTE['6'], PALETTE['7']]));
  });
  it('shade(m, i) returns the RGB triple of the ramp entry', () => {
    expect(shade('grass', 0)).toEqual(hexToRgb(RAMPS.grass[0]));
    expect(shade('waterDeep', 3)).toEqual(hexToRgb(RAMPS.waterDeep[3]));
  });
  // Round 11 Task 5 (controller ruling): the four effects that once drew with grass keys now use their own keys.
  // Terrain recolours (Task 8) can then never touch these effects. The hex check is dropped: the new keys keep the
  // same hex on purpose (pixel identity), so a hex comparison would fail by design.
  it('fx.heal, fx.plague, fx.radiation and fx.pall use no letter that a ter./mtn./veg. sprite uses', () => {
    const terrainKeys = new Set<string>();
    for (const [id, def] of Object.entries(ALL_SPRITES)) {
      if (!/^(ter|mtn|veg)\./.test(id)) continue;
      for (const f of def.frames) for (const r of f) for (const ch of r) if (ch !== '.') terrainKeys.add(ch);
    }
    for (const id of ['fx.heal', 'fx.plague', 'fx.radiation', 'fx.pall']) {
      const keys = new Set<string>();
      for (const f of ALL_SPRITES[id].frames) for (const r of f) for (const ch of r) if (ch !== '.') keys.add(ch);
      expect([...keys].filter((k) => terrainKeys.has(k))).toEqual([]);
    }
  });
  it('fx.heal, fx.plague, fx.radiation and fx.pall rasterize byte-identical to base b3d3d2f', () => {
    // sha256 of rasterizeSprite(...).data at the base commit, before the key remap
    const base: Record<string, string> = {
      'fx.heal': '136b140f48994ecdaf97e59cebd036a283ded2e8433f5cc6410e548b770329ed',
      'fx.plague': '0689f9e81dba763e9119b40e56e79fa3d9473dbabedff795eba1d9f4bd22db9b',
      'fx.radiation': '3c8249685482fa230e978bfa08faf72d25247e07774e77d9a43b28157714aa28',
      'fx.pall': 'a07e4b6cf090e85ce527dad9a9d1ee7a55958a685879f91623d9b4f24c8e1eb1',
    };
    for (const [id, want] of Object.entries(base)) {
      const img = rasterizeSprite(ALL_SPRITES[id]);
      expect(createHash('sha256').update(Buffer.from(img.data)).digest('hex'), id).toBe(want);
    }
  });
});

describe('era accents and tints', () => {
  it('ERA_ACCENTS covers every era index the game names (0 to ERA_NAMES.length - 1)', () => {
    expect(ERA_ACCENTS.length).toBe(ERA_NAMES.length);
    for (const set of ERA_ACCENTS) {
      expect(set.length).toBeGreaterThanOrEqual(1);
      for (const hex of set) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('TINTS holds rgb 0–255 and alpha 0–1 for night, dawn, dusk, winter and autumn', () => {
    for (const k of ['night', 'dawn', 'dusk', 'winter', 'autumn'] as const) {
      const [r, g, b, a] = TINTS[k];
      for (const c of [r, g, b]) expect(c >= 0 && c <= 255).toBe(true);
      expect(a >= 0 && a <= 1).toBe(true);
    }
  });
});
