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
import { RAMPS, ERA_ACCENTS, TINTS, shade, PALETTE, TERRAIN_MATERIAL_KEYS, rgbToHex, type Material } from '../../src/rendering/art/palette';
import { ERA_NAMES } from '../../src/technology/techData';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { rasterizeSprite } from '../../src/rendering/art/raster';
import { createHash } from 'crypto';

const MATERIALS: Material[] = ['grass', 'meadow', 'dryGrass', 'sand', 'stone', 'iron', 'rock', 'snow', 'timber', 'thatch', 'terracotta', 'slate', 'brick', 'concrete', 'glass', 'waterDeep', 'waterShallow', 'foam', 'ice', 'soil', 'ash', 'alien', 'crystal', 'corrupt', 'darkTimber', 'leaf', 'barn', 'tundra', 'jungle', 'forest', 'taiga', 'volcanic', 'savanna', 'alienMeadow', 'beach', 'ocean', 'lake'];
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
  // Round 11 controller ruling: no fx.* sprite may use a terrain material key (the Task 8 recolour set).
  it('no fx.* sprite uses a TERRAIN_MATERIAL_KEYS letter', () => {
    for (const [id, def] of Object.entries(ALL_SPRITES)) {
      if (!id.startsWith('fx.')) continue;
      const keys = new Set<string>();
      for (const f of def.frames) for (const r of f) for (const ch of r) if (ch !== '.') keys.add(ch);
      expect([...keys].filter((k) => TERRAIN_MATERIAL_KEYS.includes(k)), id).toEqual([]);
    }
  });
  it('TERRAIN_MATERIAL_KEYS is exactly the ter/mtn/veg letters minus 0-7', () => {
    const terrain = new Set<string>();
    for (const [id, def] of Object.entries(ALL_SPRITES)) {
      if (!/^(ter|mtn|veg)\./.test(id)) continue;
      for (const f of def.frames) for (const r of f) for (const ch of r) if (ch !== '.') terrain.add(ch);
    }
    // the neutral shadow key (skirt, style pass 1b-T) is see-through, not a material letter
    const want = [...terrain].filter((k) => !'01234567'.includes(k) && k !== SHADOW_SOFT_KEY).sort();
    expect([...TERRAIN_MATERIAL_KEYS].sort()).toEqual(want);
  });
  it('every fx.* sprite rasterizes byte-identical to base (sha256 of rasterizeSprite data)', () => {
    // re-baseline fx sha256 (style pass layer 1, spec call 2): the palette retune recoloured the fx keys with the world.
    // Each hash is of rasterizeSprite(sprite).data at the layer-1 palette; the before/after sheet is docs/images/art/style/palette/.
    const base: Record<string, string> = {
      'fx.airburst': '3142f877091507613390274e9492bcaec548861c377daa708ad003418256ec27',
      'fx.alien_beam': '5c93e89c7ac0096620d649b7ea4afa7da018102e5c292173454e5cabc93a6c9d',
      'fx.anomaly': '39ab59f422956e401ed32843c165a5869954280c14ec437d4dfd26660b4db0ea',
      'fx.aurora': '583f8bbf422dc3c172b52dcef919b0e24289112282921753a9d712a53fc42722',
      'fx.banner': '9589d0c50d12a06193cd1255f41c5e93c17581d106ffdc43ba7c3855febd5182',
      'fx.blizzard': 'bd6f87421ba54dbd3ba2669ca2d822de872357e649fb2e6844bbd45eddfb64af',
      'fx.book': '9deefe5f249900941737ebb8041079ddde7a9f3057b055a03658e547cf424b1d',
      'fx.clash': '3b46c6bb91b7975c41eee492d3c743e564fc9eeabdc54e2936bbc9fc1730818c',
      'fx.coin': '3888dd09d1e2002e8b0dd03a487aaab55032bc62dc0cbf54d5941256c80e349e',
      'fx.dust': '75e5088adb16f7800511fa892c1f99d07d59d44414c3d402b5abf72101f60b37',
      'fx.emp': '7e9473f2467194e864c1244604486fa7e5d22992753a0e626bf5c643a7449d1a',
      'fx.eruption': '3eb06d5718528b4cc1b2fdcd568d8060b9f54a4dbb897098cb01b8a4f384dc16',
      'fx.explosion': '8d315961c9aa1054aa951214890d998ff2410560355b1ddf60a1717171e05b67',
      'fx.fire': 'b378c469bd6a92ba603823f28c3739938fc741fd8f20129b7792408a56aeffa8',
      'fx.fire_big': 'ad039d43a5431da9895b0031056748d6eca6892ed509a15817633b214355aece',
      'fx.firework': '7682c0a111d39719222014e161c6e96bb55f68f7b2dec9f6985b8e3ac4af1e8e',
      'fx.flag': '468a387a0b7e761851ce2460345b5ad7b417fcce6b83dfb33b72f1cef54dc96c',
      'fx.flood': 'f8da51746e12e9be8f74ee22c36957f6b7b768de21a1dacdcab4278bb9759f6e',
      'fx.foam': 'e2817ccbf7e1fba7b5c7dd59a0d01816428b7a43194956f9b68d0e55b5b1d0de',
      'fx.hand': 'a0ce4e1bb6b1db4ec9ce83c2b572fdb9a7d05d8c206ac7a716f0fa53e7ea277e', // alias of fx.hand.open (god hand, 2026-12-18; re-baselined fix round 1: linen sleeve)
      'fx.hand.carry': '036ba657578c39e80f337bf3aa2e6fd807263a8be90af2312ab831bf56704814', // re-baselined 2026-12-23: the fist redrawn (owner)
      'fx.hand.open': 'a0ce4e1bb6b1db4ec9ce83c2b572fdb9a7d05d8c206ac7a716f0fa53e7ea277e',
      'fx.hand.opening': '7515a7b175c0764a8255ba2e151eab8721379c771b53954d43030900e337fdb4', // re-baselined 2026-12-23: the fist redrawn (owner)
      'fx.hand.palm': '2c3fdb767364f4ae7c9e738da09f0a377e8736afa799f262337eb88152846eec',
      'fx.hand.point': '2dcb6baec57ac105394fadead19974f30f4efb16aa47cf05ea2245425d63b830',
      'fx.heal': '63031e96eb3e369419d314a39d37192a62ea87e53b8bde49fd79f0f282406e60',
      'fx.heat': 'ac19f33909138c9587c4879f76bf1f3debea1b993ff05428603ff087c3df4dbd',
      'fx.hurricane': '1adcc362326538a7a5ac87de0a5b914d88c3bef7b196b3b31324ccb6064b70c4',
      'fx.lightning': '7dedb8000aa12926cde6898074e65d9978cf2a007b2b94dd769c342b21cd69f4',
      'fx.meteor': 'a422001c7b29db3bf5279cf1606f100ef5d36772ff37583822e7f9c60eb0e6bf',
      'fx.nuke': '8d3ac836ffb1c8aa938ea29455d341b2d775dcd920c6cc002c9738d7578da034',
      'fx.pall': 'fd258a13efe7ffabd5c6a6ace8adc85f8d4cd81dfdb4227789e30e57dd72f467',
      'fx.plague': 'c9328fd4c331d70339a66e470a27800f38fe2e89fe4be68e5195f74b08dbd539',
      'fx.quake': 'e5bca850a882dda9dd3122a286e0e5fbbe1b5828563c514eff19af2a57f5f3d6',
      'fx.radiation': 'ead66791de825221078aa617b056fa39d2c086ab47f437246452c918c60b3fb0',
      'fx.rain': 'd1b000b3caaf50bed31988b63dd17ce4e9638887735d36269114f1c59ca63003',
      'fx.ring': 'fa4e5b9ca4f1cd1539c2d8c74a947756a40cb991118dc485147ea4ba2e91d456',
      'fx.sick': '56a276326a28cbc429ab4f039254eb4403cdf304d8609937fd6f80d41fa5294a',
      'fx.skull': 'd5dfdc514ea907c92ab02c56a9a2d3b8cc1a766d830ff2ce981f33a0e6e1d676',
      'fx.smoke': '3a5af58aba7dbed3db868753be0026482d41d19651dfb0b27dbb3267bba6baf7',
      'fx.smoke_dark': 'a7a81a6904785ab30768ae52b4bfae187a04b955abaf03a8e5fc5119a3764925',
      'fx.snow': 'ba572898e2f64699c94fe94ecfb50caa6884665ae1f66a9e006138b5503c1abb',
      'fx.sparkle': '91671432f043e503db85154cab85b7385728a31eab5024c8b39b41e06d05aeaa',
      'fx.splash': '64550a0c5832fa6edf36f1358eb0b48eed3bc4974e2d116ff0ba25371a09fc7e',
      'fx.squall': '92715e7069e585239e0018f85b86f103025599c1eb015518d02d0c0ff7c453b6',
      'fx.star': '47aa13e05afb9f066b9b27aee75cd3aadc735a1493ebf52a086a3acc88864171',
      'fx.steam': 'b3392f41830d6a21dd06019d037559c9de26b9a754570f7e1e5e3ec26c166e22',
      'fx.tornado': '6e0c02950fd5e3bffed0e4b273f20c6c0c472573c09527f9d9f335cf0c560a94',
      'fx.ufo': '3a519026a604bd6d12c7aed68c7fc0016d3fc920f5c0d87ea2274caad127847e',
      'fx.wave': '05b485a953f58117316fb8d2149a2b5360602406f33c665dc855902c2d4478ec',
    };
    const ids = Object.keys(ALL_SPRITES).filter((id) => id.startsWith('fx.'));
    expect(ids.sort()).toEqual(Object.keys(base).sort());
    for (const id of ids) {
      const img = rasterizeSprite(ALL_SPRITES[id]);
      expect(createHash('sha256').update(Buffer.from(img.data)).digest('hex'), id).toBe(base[id]);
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

// ---- Style pass layer 1 (2026-12-16): a brighter, cheerful palette (spec goals 1 and 4; calls 1, 2)
import { CIV_COLORS } from '../../src/civilizations/civ';

/** The ramps as they stood at HEAD ad2e514, before the layer-1 retune: the fixture for the "brighter" test. */
const OLD_RAMPS: Partial<Record<Material, readonly string[]>> = {
  grass: ['#23592f', '#3a8238', '#6aac47', '#a6d264', '#d9ec96'],
  waterShallow: ['#2b6cb0', '#4fa3dc', '#7cc3ea', '#9fdcf0'],
  sand: ['#7d6536', '#a88a4b', '#d7bd78', '#efdfa8', '#faf3d6'],
  terracotta: ['#5a2a1a', '#8a3f25', '#b8593a', '#d98055', '#eaa77e'],
  stone: ['#4a443c', '#6e655a', '#978c7c', '#c3b8a3', '#dcd3c2'],
};

/** HSL [h, s, l] of a hex colour, each 0-1 (h in degrees / 360). */
const hslOf = (hex: string): [number, number, number] => {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [((h * 60 + 360) % 360) / 360, s, l];
};
const meanOf = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** CIEDE2000 colour difference (Sharma, Wu and Dalal 2005) between two CIELAB colours. */
function deltaE2000(l1: readonly number[], l2: readonly number[]): number {
  const [L1, a1, b1] = l1, [L2, a2, b2] = l2;
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = (Math.atan2(b1, a1p) / rad + 360) % 360, h2p = (Math.atan2(b2, a2p) / rad + 360) % 360;
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((rad * dhp) / 2);
  const Lbp = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2;
  let hbp = h1p + h2p;
  if (C1p * C2p !== 0) hbp = Math.abs(h1p - h2p) > 180 ? (h1p + h2p + (h1p + h2p < 360 ? 360 : -360)) / 2 : (h1p + h2p) / 2;
  const T = 1 - 0.17 * Math.cos(rad * (hbp - 30)) + 0.24 * Math.cos(rad * 2 * hbp) + 0.32 * Math.cos(rad * (3 * hbp + 6)) - 0.2 * Math.cos(rad * (4 * hbp - 63));
  const dTheta = 30 * Math.exp(-(((hbp - 275) / 25) ** 2));
  const RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const SL = 1 + (0.015 * (Lbp - 50) ** 2) / Math.sqrt(20 + (Lbp - 50) ** 2);
  const SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(rad * 2 * dTheta) * RC;
  return Math.sqrt((dLp / SL) ** 2 + (dCp / SC) ** 2 + (dHp / SH) ** 2 + RT * (dCp / SC) * (dHp / SH));
}
/** CIELAB (D65) of a hex colour. */
function labOf(hex: string): [number, number, number] {
  const [R, G, B] = hexToRgb(hex).map((c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const midOf = (m: Material) => RAMPS[m][Math.floor(RAMPS[m].length / 2)];

describe('style pass layer 1: a brighter palette', () => {
  it('labOf matches the standard sRGB to CIELAB (D65) values for white and red', () => {
    const w = labOf('#ffffff'), r = labOf('#ff0000');
    expect(w[0]).toBeCloseTo(100, 1);
    expect(w[1]).toBeCloseTo(0, 1);
    expect(w[2]).toBeCloseTo(0, 1);
    expect(r[0]).toBeCloseTo(53.24, 1);
    expect(r[1]).toBeCloseTo(80.09, 1);
    expect(r[2]).toBeCloseTo(67.2, 1);
  });
  it('the deltaE helper matches the Sharma 2005 reference pair (2.0425)', () => {
    expect(deltaE2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
  });
  it('brighter: mean HSL lightness of waterShallow, sand, terracotta and stone rises by at least 0.04 (grass: see calm grass)', () => {
    for (const m of ['waterShallow', 'sand', 'terracotta', 'stone'] as const) {
      const rise = meanOf(RAMPS[m].map((h) => hslOf(h)[2])) - meanOf((OLD_RAMPS[m] as string[]).map((h) => hslOf(h)[2]));
      expect(rise, m).toBeGreaterThanOrEqual(0.04);
    }
  });
  it('brighter: waterShallow saturates by at least 0.05 (grass: see calm grass)', () => {
    for (const m of ['waterShallow'] as const) {
      const rise = meanOf(RAMPS[m].map((h) => hslOf(h)[1])) - meanOf((OLD_RAMPS[m] as string[]).map((h) => hslOf(h)[1]));
      expect(rise, m).toBeGreaterThanOrEqual(0.05);
    }
  });
  it('outline contrast: every ramp has at least 3:1 between its darkest and lightest shade', () => {
    for (const m of MATERIALS) {
      const r = RAMPS[m];
      const [x, y] = [lum(r[0]), lum(r[r.length - 1])].sort((p, q) => q - p);
      expect((x + 0.05) / (y + 0.05), m).toBeGreaterThanOrEqual(3);
    }
  });
  it('calm grass (owner 2026-12-23): softer than the lime it replaces, and the shades next to the mid stay close to it', () => {
    expect(hslOf(midOf('meadow'))[2]).toBeLessThan(hslOf('#b4f05c')[2]);
    expect(hslOf(midOf('meadow'))[1]).toBeLessThan(hslOf('#b4f05c')[1] - 0.2);
    expect(midOf('meadow')).toBe(midOf('grass')); // the ground and the plants share the mid shade
    // the ground speckle uses these two: neighbours by eye, not light on dark
    expect(deltaE2000(labOf(RAMPS.meadow[1]), labOf(midOf('meadow')))).toBeLessThan(10);
    expect(deltaE2000(labOf(RAMPS.meadow[3]), labOf(midOf('meadow')))).toBeLessThan(10);
  });
  it('nation distance to grass: the owner chose the calm green over the 15 rule; one leaf-green nation sits close, all others stay 13.5 away', () => {
    for (const c of CIV_COLORS) expect(deltaE2000(labOf(c), labOf(midOf('grass'))), c).toBeGreaterThanOrEqual(c === '#6bb84f' ? 8 : 13.5);
  });
  it('nation distance: every CIV_COLORS colour is at least 15 CIEDE2000 from the mid shade of sand, snow and ocean', () => {
    for (const c of CIV_COLORS) for (const m of ['sand', 'snow', 'ocean'] as const) {
      expect(deltaE2000(labOf(c), labOf(midOf(m))), `${c} vs ${m} mid ${midOf(m)}`).toBeGreaterThanOrEqual(15);
    }
  });
  it('dormant TINTS.night constant: over grass mid it would lower luminance by at least 35 % (a constant check; no renderer reads TINTS.night, so this is not rendered output)', () => {
    const [tr, tg, tb, a] = TINTS.night;
    const [r, g, b] = hexToRgb(midOf('grass'));
    const hex = rgbToHex(r * (1 - a) + tr * a, g * (1 - a) + tg * a, b * (1 - a) + tb * a);
    expect(1 - lum(hex) / lum(midOf('grass'))).toBeGreaterThanOrEqual(0.35);
  });
  it('dormant TINTS.night constant: alpha is lighter than the old 0.45 and in 0.35 to 0.45 (a constant check, not rendered output)', () => {
    expect(TINTS.night[3]).toBeLessThan(0.45);
    expect(TINTS.night[3]).toBeGreaterThanOrEqual(0.35);
  });
});

// ---- Style pass layer 1b, slice 1 (housing): the see-through soft cast, its length by height, and its alpha
import { castShadowLen, SHADOW_SOFT_KEY, KEY_ALPHA, outlineKeys } from '../../src/rendering/art/palette';
import { S as spriteOf } from '../../src/rendering/art/types';

describe('castShadowLen: the cast grows with the body height (style bible §2, layer 1b)', () => {
  it('is 2 px at 8 and 12 px, 4 px at 26 px, 6 px at 40 and 60 px', () => {
    expect([8, 12, 26, 40, 60].map(castShadowLen)).toEqual([2, 2, 4, 6, 6]);
  });
  it('is linear and rounded between 12 and 40 px, and never shorter than 2 or longer than 6', () => {
    for (let h = 0; h <= 120; h++) {
      const n = castShadowLen(h);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(6);
    }
    expect(castShadowLen(20)).toBe(Math.round(2 + (8 * 4) / 28));
  });
});

describe('SHADOW_SOFT_KEY: a see-through cast (0 < alpha < 1); the hard 2 px key is removed', () => {
  it('is a palette key that is not an outline key, and the removed hard key is not a palette key', () => {
    expect(PALETTE['Ω']).toBeUndefined();
    expect(PALETTE[SHADOW_SOFT_KEY]).toBeDefined();
    expect(outlineKeys().has(SHADOW_SOFT_KEY)).toBe(false);
  });
  it('has an alpha strictly between 0 and 1', () => {
    expect(KEY_ALPHA[SHADOW_SOFT_KEY]).toBeGreaterThan(0);
    expect(KEY_ALPHA[SHADOW_SOFT_KEY]).toBeLessThan(1);
  });
  it('rasterises with 0 < alpha < 255 and the colour of its palette entry, while other keys stay opaque', () => {
    const img = rasterizeSprite(spriteOf([`${SHADOW_SOFT_KEY}h`]));
    expect(img.data[3]).toBeGreaterThan(0);
    expect(img.data[3]).toBeLessThan(255);
    expect(img.data[7]).toBe(255);
    const [r, g, b] = hexToRgb(PALETTE[SHADOW_SOFT_KEY]);
    expect([img.data[0], img.data[1], img.data[2]]).toEqual([r, g, b]);
  });
});
