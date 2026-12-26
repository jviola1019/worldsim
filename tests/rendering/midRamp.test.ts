/**
 * Round 11 Foundations, Task 8: the mid and far tiers on the style-bible ramps. The overview colour of each terrain is
 * the mid shade of its ramp, look-alike terrains are told apart, and every 8-px terrain sprite uses only its own ramp.
 */
import { describe, it, expect } from 'vitest';
import { TERRAIN, TERRAIN_COUNT, T, type TerrainId } from '../../src/world/terrain';
import { RAMPS, PALETTE, TERRAIN_MATERIAL_KEYS, shade, hexToRgb } from '../../src/rendering/art/palette';
import { materialOf } from '../../src/rendering/painters/index';
import { midLetterColours } from '../../src/rendering/painters/terrain';
import { overviewRgb } from '../../src/rendering/pixelCache';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { rasterizeSprite } from '../../src/rendering/art/raster';

const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const key = (c: readonly number[]) => `${c[0]},${c[1]},${c[2]}`;

describe('overview colour is the mid shade of the ramp', () => {
  it('one rule for every land: shade(materialOf(t), floor(length / 2)); the sea has its own (scaleAndPeaks.test.ts)', () => {
    for (let t = 0; t < TERRAIN_COUNT; t++) {
      if (TERRAIN[t].water) continue;
      const m = materialOf(t as TerrainId);
      expect(overviewRgb(t as TerrainId), TERRAIN[t].key).toEqual(shade(m, Math.floor(RAMPS[m].length / 2)));
    }
  });
  it('look-alike pairs are at least 24 RGB units apart at overview', () => {
    const pairs: [TerrainId, TerrainId][] = [
      [T.TUNDRA, T.STEPPE], [T.TUNDRA, T.SAVANNA], [T.STEPPE, T.SAVANNA], // tundra, steppe, savanna
      [T.VOLCANIC, T.ASH], // volcanic, ash
      [T.ALIEN, T.ALIEN_GRASS], // alien soil, alien meadow
      [T.JUNGLE, T.FOREST], [T.TAIGA, T.FOREST], [T.FOREST, T.GRASS], // jungle, forest, taiga, grass
      [T.BEACH, T.DESERT], [T.DEEP, T.OCEAN], [T.SHALLOW, T.LAKE],
    ];
    for (const [a, b] of pairs) expect(dist(overviewRgb(a), overviewRgb(b)), `${TERRAIN[a].key} vs ${TERRAIN[b].key}`).toBeGreaterThanOrEqual(24);
  });
});

describe('8-px terrain sprites use their own ramp', () => {
  const terrainOf = (name: string) => TERRAIN.find((t) => t.sprite === name);
  it('every ter.* sprite belongs to a terrain', () => {
    for (const id of Object.keys(ALL_SPRITES)) {
      if (!id.startsWith('ter.')) continue;
      expect(terrainOf(id.split('.')[1]), id).toBeTruthy();
    }
  });
  it('every pixel is a shade of the terrain ramp or a neutral (keys 0-7)', () => {
    for (const id of Object.keys(ALL_SPRITES)) {
      if (!id.startsWith('ter.')) continue;
      const t = terrainOf(id.split('.')[1])!;
      const ok = new Set([...RAMPS[materialOf(t.id)], ...'01234567'.split('').map((k) => PALETTE[k])].map((h) => key(hexToRgb(h))));
      const img = rasterizeSprite(ALL_SPRITES[id]);
      for (let o = 0; o < img.data.length; o += 4) {
        if (img.data[o + 3] === 0) continue;
        expect(ok.has(key([img.data[o], img.data[o + 1], img.data[o + 2]])), `${id} pixel ${o / 4}`).toBe(true);
      }
    }
  });
});

describe('letter to shade rule (mid tier)', () => {
  it('a single letter takes the centre shade of its ramp', () => {
    const m = materialOf(T.GRASS);
    expect(midLetterColours(T.GRASS, ['i'])).toEqual({ i: RAMPS[m][Math.floor(RAMPS[m].length / 2)] });
  });
  it('letters keep their darkness order: the darker letter takes the darker shade', () => {
    const c = midLetterColours(T.GRASS, ['k', 'h', 'j']);
    expect(hexToRgb(c.h)[0] + hexToRgb(c.h)[1] + hexToRgb(c.h)[2]).toBeLessThan(hexToRgb(c.j)[0] + hexToRgb(c.j)[1] + hexToRgb(c.j)[2]);
    expect(hexToRgb(c.j)[0] + hexToRgb(c.j)[1] + hexToRgb(c.j)[2]).toBeLessThan(hexToRgb(c.k)[0] + hexToRgb(c.k)[1] + hexToRgb(c.k)[2]);
  });
});

describe('the mid palette override is ter.*-only (Task 8 fix round 1)', () => {
  // a copy of a sprite with its palette override removed: its pixels come from PALETTE alone
  const plain = (id: string) => {
    const { palette: _drop, ...def } = ALL_SPRITES[id];
    return def;
  };
  it('every non-ter sprite has no palette override', () => {
    for (const [id, def] of Object.entries(ALL_SPRITES)) if (!id.startsWith('ter.') && !id.startsWith('fx.hand')) expect(def.palette, id).toBeUndefined();
  });
  it('a bld.* sprite and an animal rasterize byte-equal to PALETTE alone', () => {
    for (const id of ['bld.HUT.0', 'ani.wolf']) {
      expect(ALL_SPRITES[id], id).toBeTruthy();
      expect(Buffer.from(rasterizeSprite(ALL_SPRITES[id]).data).equals(Buffer.from(rasterizeSprite(plain(id)).data)), id).toBe(true);
    }
  });
  it('every key a ter.* override changes is a TERRAIN_MATERIAL_KEYS letter', () => {
    for (const [id, def] of Object.entries(ALL_SPRITES)) {
      if (!id.startsWith('ter.') || !def.palette) continue;
      for (const k of Object.keys(def.palette)) expect(TERRAIN_MATERIAL_KEYS, `${id} key ${k}`).toContain(k);
    }
  });
});
