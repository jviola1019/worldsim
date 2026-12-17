/**
 * Style pass 1b-T: slope shading of the mountain and hill sprites. The face is the declared material key (the stone
 * ramp for peaks, the grass ramp for hills); the lit step is one ramp step above it, the dark step one below.
 */
import { describe, it, expect } from 'vitest';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { PALETTE, RAMPS, SHADOW_SOFT_KEY, hexToRgb } from '../../src/rendering/art/palette';

const FAMILIES = [
  { prefix: 'mtn.peak.', face: 't', lit: 'u', dark: 's', material: 'stone' as const },
  { prefix: 'mtn.snowpeak.', face: 't', lit: 'u', dark: 's', material: 'stone' as const },
  { prefix: 'mtn.hill.', face: 'j', lit: 'k', dark: 'i', material: 'grass' as const },
  // volcano rock is the ash ramp (2 outline, 3, 4, 5); the face is its mid shade 4, so the dark step 3 is not the outline 2
  { prefix: 'mtn.volcano', face: '4', lit: '5', dark: '3', material: 'ash' as const },
  // the alien ramp is p (outline), P, Q, and a top shade with its own key; the face is Q, the dark step P (not p)
  { prefix: 'mtn.alien.', face: 'Q', lit: 'Ж', dark: 'P', material: 'alien' as const },
];

const lum = (hex: string) => { const [r, g, b] = hexToRgb(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

describe('mountain and hill slope shading', () => {
  for (const fam of FAMILIES) {
    const ids = Object.keys(ALL_SPRITES).filter((id) => id.startsWith(fam.prefix));

    it(`${fam.prefix}* keys are the declared ${fam.material} ramp, one step apart`, () => {
      const ramp = RAMPS[fam.material];
      const mid = ramp.indexOf(PALETTE[fam.face]);
      expect(mid, 'face colour is on the declared ramp').toBeGreaterThan(0);
      expect(PALETTE[fam.lit]).toBe(ramp[mid + 1]);
      expect(PALETTE[fam.dark]).toBe(ramp[mid - 1]);
      // the outline is the darkest shade of the ramp (index 0); the dark step must not be it
      expect(PALETTE[fam.dark], 'dark step is not the outline').not.toBe(ramp[0]);
    });

    it(`${fam.prefix}* has lit NW cells, dark SE cells and a dark contact row`, () => {
      expect(ids.length, 'family is not empty').toBeGreaterThan(0);
      for (const id of ids) {
        const def = ALL_SPRITES[id];
        let lit = 0, dark = 0;
        for (const frame of def.frames) {
          const opaque = (x: number, y: number) => y >= 0 && x >= 0 && y < frame.length && x < frame[y].length && frame[y][x] !== '.';
          for (let y = 0; y < frame.length; y++)
            for (let x = 0; x < frame[y].length; x++) {
              const c = frame[y][x];
              if (c === '.') continue;
              const nw = !opaque(x, y - 1) || !opaque(x - 1, y);
              const se = !opaque(x, y + 1) || !opaque(x + 1, y);
              // a NW-facing face cell is lit; a SE-facing face cell is shaded (the lit and dark steps themselves count)
              if (nw && (c === fam.face || c === fam.lit)) {
                expect(c, `${id} NW cell ${x},${y}`).toBe(fam.lit);
                lit++;
              } else if (se && (c === fam.face || c === fam.dark)) {
                expect(c, `${id} SE cell ${x},${y}`).toBe(fam.dark);
                dark++;
              }
            }
          // contact row: the lowest opaque row carries a cell darker than the face
          const bottom = frame.length - 1 - [...frame].reverse().findIndex((r) => /[^.]/.test(r));
          const darker = frame[bottom].split('').some((c) => c !== '.' && lum(PALETTE[c] ?? '#000000') < lum(PALETTE[fam.face]));
          expect(darker, `${id} contact row`).toBe(true);
        }
        // count guard: the sprite really has both sides lit and shaded
        expect(lit, `${id} lit cells`).toBeGreaterThanOrEqual(2);
        expect(dark, `${id} dark cells`).toBeGreaterThanOrEqual(2);
      }
    });
  }
});

/**
 * Style pass 1b-T, contact skirt (spec addendum §4): every mountain and hill sprite has a skirt on the ground under its
 * base, dithered see-through shadow (SHADOW_SOFT_KEY, no blur), biased south-east. Each skirt pixel sits directly under
 * an opaque base cell, and no two skirt pixels touch sideways (the dither).
 */
describe('mountain and hill contact skirt', () => {
  const ids = Object.keys(ALL_SPRITES).filter((id) => /^mtn\.(peak|snowpeak|hill|volcano|alien)/.test(id));
  it('every family is present (non-vacuity)', () => {
    for (const prefix of ['mtn.peak.', 'mtn.snowpeak.', 'mtn.hill.', 'mtn.volcano', 'mtn.alien.'])
      expect(ids.some((id) => id.startsWith(prefix)), prefix).toBe(true);
  });
  for (const id of ids) {
    it(`${id}: at least 2 skirt pixels per frame, each under the base outline, dithered`, () => {
      const def = ALL_SPRITES[id];
      let total = 0;
      for (const frame of def.frames) {
        const skirt: [number, number][] = [];
        for (let y = 0; y < frame.length; y++)
          for (let x = 0; x < frame[y].length; x++) if (frame[y][x] === SHADOW_SOFT_KEY) skirt.push([x, y]);
        expect(skirt.length, `${id} skirt pixels in a frame`).toBeGreaterThanOrEqual(2);
        for (const [x, y] of skirt) {
          const above = y > 0 ? frame[y - 1][x] : '.';
          expect(above !== '.' && above !== SHADOW_SOFT_KEY, `${id} skirt ${x},${y} is under the base`).toBe(true);
          const side = [frame[y][x - 1], frame[y][x + 1]];
          expect(side.includes(SHADOW_SOFT_KEY), `${id} skirt ${x},${y} touches another skirt pixel`).toBe(false);
        }
        total += skirt.length;
      }
      // non-vacuity: the skirt is really there in the sprite
      expect(total, `${id} skirt total`).toBeGreaterThanOrEqual(2);
    });
  }
});
