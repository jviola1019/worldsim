/**
 * Style pass 1b-T (water bands, spec addendum §3): past the foam, water beside land takes a lighter shallow band on
 * every coast side, 2 px wide. Where the land lies to the north (light from the top left casts that shadow) the band is
 * darker instead, 2 px, and takes the place of the lighter band on that side. No land, no band.
 */
import { describe, it, expect } from 'vitest';
import { T } from '../../src/world/terrain';
import { RAMPS, hexToRgb } from '../../src/rendering/art/palette';
import type { RgbaImage } from '../../src/rendering/art/raster';
import { CLOSE_PX, edgeTo, materialOf, midBorder, N, E, S, W, NO_EDGE } from '../../src/rendering/painters/index';
import { paintWater } from '../../src/rendering/painters/water';
import { neighbourMask } from '../../src/rendering/painters/edges';

const LAST = CLOSE_PX - 1;
const rgb = (img: RgbaImage, x: number, y: number) => {
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2]].join();
};
const hex = (h: string) => hexToRgb(h).join();

/** Every pixel of a row (or column) holds the given colour. */
const rowAll = (img: RgbaImage, y: number, colour: string) => {
  for (let x = 0; x < CLOSE_PX; x++) if (rgb(img, x, y) !== colour) return false;
  return true;
};
const colAll = (img: RgbaImage, x: number, colour: string) => {
  for (let y = 0; y < CLOSE_PX; y++) if (rgb(img, x, y) !== colour) return false;
  return true;
};

describe('water bands: lighter band on every coast side, darker band only where land lies north', () => {
  for (const t of [T.SHALLOW, T.DEEP]) {
    const ramp = RAMPS[materialOf(t)];
    const light = hex(ramp[2]), dark = hex(ramp[0]);

    for (const variant of [0, 1]) {
      it(`${t} v${variant}: land north gives a dark band at rows 3-4, not a light band`, () => {
        const img = paintWater(t, edgeTo(N, T.GRASS), variant);
        expect(rowAll(img, 3, dark), 'row 3 dark').toBe(true);
        expect(rowAll(img, 4, dark), 'row 4 dark').toBe(true);
        expect(rowAll(img, 3, light), 'row 3 is not the light band').toBe(false);
      });

      it(`${t} v${variant}: land south gives a light band at rows ${LAST - 4}-${LAST - 3}, never dark`, () => {
        const img = paintWater(t, edgeTo(S, T.GRASS), variant);
        expect(rowAll(img, LAST - 3, light), 'row d=3 light').toBe(true);
        expect(rowAll(img, LAST - 4, light), 'row d=4 light').toBe(true);
        expect(rowAll(img, LAST - 3, dark)).toBe(false);
        expect(rowAll(img, LAST - 4, dark)).toBe(false);
      });

      it(`${t} v${variant}: land east gives a light band at columns ${LAST - 4}-${LAST - 3}`, () => {
        const img = paintWater(t, edgeTo(E, T.GRASS), variant);
        expect(colAll(img, LAST - 3, light)).toBe(true);
        expect(colAll(img, LAST - 4, light)).toBe(true);
        expect(colAll(img, LAST - 3, dark)).toBe(false);
      });

      it(`${t} v${variant}: land west gives a light band at columns 3-4, never dark`, () => {
        const img = paintWater(t, edgeTo(W, T.GRASS), variant);
        expect(colAll(img, 3, light)).toBe(true);
        expect(colAll(img, 4, light)).toBe(true);
        expect(colAll(img, 3, dark)).toBe(false);
      });
    }

    it(`${t}: the bands sit past the foam (foam on row 0, bands start at row 3)`, () => {
      const img = paintWater(t, edgeTo(N, T.GRASS), 0);
      const foam = RAMPS.foam.map((h) => hex(h));
      let foamPx = 0;
      for (let x = 0; x < CLOSE_PX; x++) if (foam.includes(rgb(img, x, 0))) foamPx++;
      expect(foamPx, 'foam on the land edge').toBeGreaterThan(0);
      expect(rowAll(img, 3, dark), 'dark band starts after foam').toBe(true);
    });
  }

  // mid tier (8 px): the band is distances 1 and 2 past the foam row at distance 0
  it('mid: land north gives the dark band at rows 1-2, land south the light band at rows 5-6', () => {
    const ramp = RAMPS[materialOf(T.SHALLOW)];
    const at = (px: ReturnType<typeof midBorder>, x: number, y: number) => px.find((p) => p.x === x && p.y === y)?.c.join();
    const north = midBorder(T.SHALLOW, edgeTo(N, T.GRASS), 0);
    expect(at(north, 3, 1)).toBe(hexToRgb(ramp[0]).join());
    expect(at(north, 3, 2)).toBe(hexToRgb(ramp[0]).join());
    const south = midBorder(T.SHALLOW, edgeTo(S, T.GRASS), 0);
    expect(at(south, 3, 6)).toBe(hexToRgb(ramp[2]).join());
    expect(at(south, 3, 5)).toBe(hexToRgb(ramp[2]).join());
  });

  it('no land across: no band (not every row 3 pixel is the dark band)', () => {
    const img = paintWater(T.SHALLOW, NO_EDGE, 0);
    const dark = hex(RAMPS.waterShallow[0]);
    expect(rowAll(img, 3, dark)).toBe(false);
    expect(colAll(img, 3, hex(RAMPS.waterShallow[2]))).toBe(false);
  });
});

/**
 * Style pass 1b-T, corner-only land (ruling): land that touches a water tile only at a diagonal, with no side, gives
 * no shore band at the mid tier. A 3x3 map with one land tile at the NE or NW corner of a centre shallow tile.
 */
describe('mid: corner-only land gives no shore band', () => {
  const bandColours = [hex(RAMPS.waterShallow[0]), hex(RAMPS.waterShallow[2])];
  for (const [name, landIndex] of [['NE', 2], ['NW', 0]] as const) {
    it(`${name} only: no band pixels`, () => {
      const terrain = new Uint8Array(9).fill(T.SHALLOW);
      terrain[landIndex] = T.GRASS;
      const edge = neighbourMask(terrain, 3, 3, 1, 1);
      // non-vacuity: the edge really is a diagonal-only mask (no N, E, S or W side)
      expect(edge.mask & (N | E | S | W), 'no side bit').toBe(0);
      expect(edge.mask, 'a diagonal bit is set').not.toBe(0);
      const band = midBorder(T.SHALLOW, edge, 0).filter((p) => bandColours.includes(p.c.join()));
      expect(band.length, 'band pixels').toBe(0);
    });
  }
});

/**
 * The same ruling at the close tier: corner-only land gives no shore band (the foam corner dither stays). The band
 * pixels at distance 3 and 4 from the corner match the no-land image; a north land does change them (non-vacuity).
 */
describe('close: corner-only land gives no shore band', () => {
  const base = paintWater(T.SHALLOW, NO_EDGE, 0);
  const same = (img: RgbaImage, pts: readonly (readonly [number, number])[]) => pts.every(([x, y]) => rgb(img, x, y) === rgb(base, x, y));
  const cases = [
    ['NE', 2, [[LAST, 3], [LAST, 4], [LAST - 3, 0], [LAST - 4, 0]]],
    ['NW', 0, [[0, 3], [0, 4], [3, 0], [4, 0]]],
  ] as const;
  for (const [name, landIndex, pts] of cases) {
    it(`${name} only: the band pixels match the no-land image`, () => {
      const terrain = new Uint8Array(9).fill(T.SHALLOW);
      terrain[landIndex] = T.GRASS;
      const edge = neighbourMask(terrain, 3, 3, 1, 1);
      expect(edge.mask & (N | E | S | W), 'no side bit').toBe(0);
      expect(same(paintWater(T.SHALLOW, edge, 0), pts), `${name} corner band`).toBe(true);
    });
  }
  it('non-vacuity: north land changes the band rows', () => {
    const terrain = new Uint8Array(9).fill(T.SHALLOW);
    terrain[1] = T.GRASS;
    const img = paintWater(T.SHALLOW, neighbourMask(terrain, 3, 3, 1, 1), 0);
    let changed = 0;
    for (let x = 0; x < CLOSE_PX; x++) if (rgb(img, x, 3) !== rgb(base, x, 3)) changed++;
    expect(changed).toBeGreaterThan(0);
  });
});
