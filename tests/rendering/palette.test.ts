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
import { RAMPS, ERA_ACCENTS, TINTS, shade, PALETTE, TERRAIN_MATERIAL_KEYS, type Material } from '../../src/rendering/art/palette';
import { ERA_NAMES } from '../../src/technology/techData';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { rasterizeSprite } from '../../src/rendering/art/raster';
import { createHash } from 'crypto';

const MATERIALS: Material[] = ['grass', 'dryGrass', 'sand', 'stone', 'rock', 'snow', 'timber', 'thatch', 'terracotta', 'slate', 'brick', 'concrete', 'glass', 'waterDeep', 'waterShallow', 'foam', 'ice', 'soil', 'ash', 'alien', 'crystal', 'corrupt', 'tundra', 'jungle', 'forest', 'taiga', 'volcanic', 'savanna', 'alienMeadow', 'beach', 'ocean', 'lake'];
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
    const want = [...terrain].filter((k) => !'01234567'.includes(k)).sort();
    expect([...TERRAIN_MATERIAL_KEYS].sort()).toEqual(want);
  });
  it('every fx.* sprite rasterizes byte-identical to base (sha256 of rasterizeSprite data)', () => {
    // hashes taken at HEAD 9cc43c2, which equals base b3d3d2f for every fx sprite (no fx pixel changed)
    const base: Record<string, string> = {
      'fx.airburst': '3142f877091507613390274e9492bcaec548861c377daa708ad003418256ec27',
      'fx.alien_beam': '5c93e89c7ac0096620d649b7ea4afa7da018102e5c292173454e5cabc93a6c9d',
      'fx.anomaly': '39ab59f422956e401ed32843c165a5869954280c14ec437d4dfd26660b4db0ea',
      'fx.aurora': 'a1ec8d483a4d526b2ce1c42a225a25377d5f075cd937579e4e964f046578628a',
      'fx.banner': '9589d0c50d12a06193cd1255f41c5e93c17581d106ffdc43ba7c3855febd5182',
      'fx.blizzard': 'bd6f87421ba54dbd3ba2669ca2d822de872357e649fb2e6844bbd45eddfb64af',
      'fx.book': '9deefe5f249900941737ebb8041079ddde7a9f3057b055a03658e547cf424b1d',
      'fx.clash': '3b46c6bb91b7975c41eee492d3c743e564fc9eeabdc54e2936bbc9fc1730818c',
      'fx.coin': '3888dd09d1e2002e8b0dd03a487aaab55032bc62dc0cbf54d5941256c80e349e',
      'fx.dust': 'bc5e1b454fd84d068d0418931e94aa0125e8afec27e6b8de184098a89fa2ecfd',
      'fx.emp': '7e9473f2467194e864c1244604486fa7e5d22992753a0e626bf5c643a7449d1a',
      'fx.eruption': '3eb06d5718528b4cc1b2fdcd568d8060b9f54a4dbb897098cb01b8a4f384dc16',
      'fx.explosion': '8d315961c9aa1054aa951214890d998ff2410560355b1ddf60a1717171e05b67',
      'fx.fire': 'b378c469bd6a92ba603823f28c3739938fc741fd8f20129b7792408a56aeffa8',
      'fx.fire_big': 'ad039d43a5431da9895b0031056748d6eca6892ed509a15817633b214355aece',
      'fx.firework': '7682c0a111d39719222014e161c6e96bb55f68f7b2dec9f6985b8e3ac4af1e8e',
      'fx.flag': '468a387a0b7e761851ce2460345b5ad7b417fcce6b83dfb33b72f1cef54dc96c',
      'fx.flood': '084db58b69034a72971ce1ccbde24005402f54c18906fa5ca2067d71492b39fa',
      'fx.foam': '18b99ab92401278eb414b0536faef1d6dce371470402308b8874e90580d7f8d6',
      'fx.hand': '5667ab19a67ac1a45e82a55f15ab2382179dd1c98c88a90bba965a756fd6e7bf',
      'fx.heal': '136b140f48994ecdaf97e59cebd036a283ded2e8433f5cc6410e548b770329ed',
      'fx.heat': '724254bf6950198637b2c0dba50839d21009ef95d964e3e4fae0c69517aa2263',
      'fx.hurricane': '1adcc362326538a7a5ac87de0a5b914d88c3bef7b196b3b31324ccb6064b70c4',
      'fx.lightning': '64e7cd9058b527fde67bd3f7df82baffa7e81da87a34cabc61200339e7ac7666',
      'fx.meteor': '6be6a78b06760f2f3e62ca323c27c4739843c86cb44c914cf96cfc88ac2d5ad7',
      'fx.nuke': '8d3ac836ffb1c8aa938ea29455d341b2d775dcd920c6cc002c9738d7578da034',
      'fx.pall': 'a07e4b6cf090e85ce527dad9a9d1ee7a55958a685879f91623d9b4f24c8e1eb1',
      'fx.plague': '0689f9e81dba763e9119b40e56e79fa3d9473dbabedff795eba1d9f4bd22db9b',
      'fx.quake': '2ab66411352fca9ee6e0fc7b2a81fd75e9b9528732c69ccac1a019fc1f696777',
      'fx.radiation': '3c8249685482fa230e978bfa08faf72d25247e07774e77d9a43b28157714aa28',
      'fx.rain': 'aaf1a4f9d24bd7e31dd458c2e6319d297bb90b1903dd4ffb74c6c4bda2ec26d2',
      'fx.ring': 'fa4e5b9ca4f1cd1539c2d8c74a947756a40cb991118dc485147ea4ba2e91d456',
      'fx.sick': '56a276326a28cbc429ab4f039254eb4403cdf304d8609937fd6f80d41fa5294a',
      'fx.skull': 'd5dfdc514ea907c92ab02c56a9a2d3b8cc1a766d830ff2ce981f33a0e6e1d676',
      'fx.smoke': '3a5af58aba7dbed3db868753be0026482d41d19651dfb0b27dbb3267bba6baf7',
      'fx.smoke_dark': 'a7a81a6904785ab30768ae52b4bfae187a04b955abaf03a8e5fc5119a3764925',
      'fx.snow': 'ba572898e2f64699c94fe94ecfb50caa6884665ae1f66a9e006138b5503c1abb',
      'fx.sparkle': '91671432f043e503db85154cab85b7385728a31eab5024c8b39b41e06d05aeaa',
      'fx.splash': 'b081d75fec8f26b5a3addce06a53cedc060b1372b57e8de516531533b1c196eb',
      'fx.squall': 'ffbbe88347246e880ec7a14a8bb93db5e64f7afb89f2c7b68ac173219045acc7',
      'fx.star': '47aa13e05afb9f066b9b27aee75cd3aadc735a1493ebf52a086a3acc88864171',
      'fx.steam': 'b3392f41830d6a21dd06019d037559c9de26b9a754570f7e1e5e3ec26c166e22',
      'fx.tornado': '7506af7f874d4f399b89a04369a59786d5e96e7d390c82e6d29f417201bd38d3',
      'fx.ufo': '3a519026a604bd6d12c7aed68c7fc0016d3fc920f5c0d87ea2274caad127847e',
      'fx.wave': 'fd886b27320bf8f1d0c007f0697dfbc71b0ec274cbbec711f30f99a9548f959a',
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
