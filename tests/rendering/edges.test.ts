/**
 * Style pass 1b-T: neighbour-aware terrain blending at close (32 px) and mid (8 px) zoom. Every blended pixel is a
 * colour from a ramp: the tile's own, the terrain across it, the beach band (wet sand) or the foam ramp on water.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { T, isWaterTerrain, type TerrainId } from '../../src/world/terrain';
import { RAMPS, hexToRgb, type Material } from '../../src/rendering/art/palette';
import type { RgbaImage } from '../../src/rendering/art/raster';
import { CLOSE_PX, groupOf, materialOf, paintTile } from '../../src/rendering/painters/index';
import { neighbourMask, edgeTo, midBorder, NO_EDGE, N, NE, E, S, W, type Edge } from '../../src/rendering/painters/index';

const key = (r: number, g: number, b: number) => `${r},${g},${b}`;
const rampKeys = (...mats: Material[]) => new Set(mats.flatMap((m) => RAMPS[m].map((h) => key(...hexToRgb(h)))));
const pixelKey = (img: RgbaImage, x: number, y: number) => {
  const o = (y * img.width + x) * 4;
  return key(img.data[o], img.data[o + 1], img.data[o + 2]);
};
/** Pixels of an image inside [x0, x1) x [y0, y1) whose colour is in the set. */
const count = (img: RgbaImage, set: Set<string>, x0 = 0, x1 = CLOSE_PX, y0 = 0, y1 = CLOSE_PX) => {
  let n = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (set.has(pixelKey(img, x, y))) n++;
  return n;
};
const EAST = 4;

describe('neighbour-aware blend (close tier)', () => {
  // grass with a neighbour to the east: the band of the last 4 columns takes the neighbour's ramp
  const east = (u: TerrainId) => paintTile(T.GRASS, edgeTo(E, u), 0);
  const plain = paintTile(T.GRASS, NO_EDGE, 0);

  it('blends toward the neighbour: rock east gives stone pixels, never soil', () => {
    const img = east(T.MOUNTAIN);
    const stone = rampKeys('stone');
    expect(count(img, stone, CLOSE_PX - 4)).toBeGreaterThanOrEqual(20); // count guard: the pair is exercised
    expect(count(img, rampKeys('soil'), CLOSE_PX - 4)).toBe(0);
  });

  it('blends toward sand: beach east gives beach pixels, desert east gives sand pixels', () => {
    expect(count(east(T.BEACH), rampKeys('beach'), CLOSE_PX - 4)).toBeGreaterThanOrEqual(8);
    expect(count(east(T.DESERT), rampKeys('sand'), CLOSE_PX - 4)).toBeGreaterThanOrEqual(8);
  });

  it('a tile with no different neighbour keeps its base painting', () => {
    expect(paintTile(T.GRASS, NO_EDGE, 0).data).toEqual(plain.data);
  });

  it('foothills: grass beside a hill carries scree (stone ramp) in its south border band', () => {
    const img = paintTile(T.GRASS, edgeTo(S, T.HILLS), 0);
    expect(count(img, rampKeys('stone'), 0, CLOSE_PX, CLOSE_PX - 4)).toBeGreaterThanOrEqual(20);
  });

  it('ramp only: every pixel of every blended tile is an own, neighbour, beach or foam colour', () => {
    const cases: [TerrainId, TerrainId][] = [
      [T.GRASS, T.MOUNTAIN], [T.GRASS, T.BEACH], [T.GRASS, T.DESERT], [T.GRASS, T.FOREST], [T.GRASS, T.SNOW],
      [T.GRASS, T.OCEAN], [T.BEACH, T.OCEAN], [T.DEEP, T.SHALLOW], [T.OCEAN, T.SHALLOW], [T.SHALLOW, T.GRASS],
    ];
    const exercised = new Set<string>();
    for (const [t, u] of cases) {
      // rock edges blend toward the stone ramp (scree); every other terrain toward its own material
      const target = groupOf(u) === 'rock' ? 'stone' : materialOf(u);
      const allowed = rampKeys(materialOf(t), target, 'beach', 'foam');
      const img = paintTile(t, edgeTo(E | S, u), 1);
      for (let y = 0; y < CLOSE_PX; y++)
        for (let x = 0; x < CLOSE_PX; x++) expect(allowed.has(pixelKey(img, x, y)), `${t}/${u} at ${x},${y}`).toBe(true);
      if (count(img, rampKeys(target), CLOSE_PX - 4) > 0 || count(img, rampKeys('beach'), CLOSE_PX - 4) > 0) exercised.add(`${t}/${u}`);
    }
    expect(exercised.size).toBeGreaterThanOrEqual(6); // count guard: most pairs really blend
  });

  it('rounded corner: a convex coast corner (water at N, NE and E) is cut on a radius, not a square', () => {
    // 3x3 map: grass centre, water on N, NE and E
    const map = new Uint8Array(9).fill(T.GRASS);
    map[0] = T.OCEAN; map[1] = T.OCEAN; map[2] = T.OCEAN; map[5] = T.OCEAN;
    const e = neighbourMask(map, 3, 3, 1, 1);
    expect(e.mask & (N | NE | E)).toBe(N | NE | E);
    const img = paintTile(T.GRASS, e, 0);
    let blended = 0;
    for (let y = 0; y < CLOSE_PX; y++)
      for (let x = 0; x < CLOSE_PX; x++) {
        const dN = y, dE = CLOSE_PX - 1 - x;
        // Chebyshev 2 from the corner but Euclidean > 2.5: must stay the base colour
        if (dN <= 3 && dE <= 3 && Math.max(dN, dE) === 2 && Math.hypot(dN, dE) > 2.5) expect(pixelKey(img, x, y), `${x},${y}`).toBe(pixelKey(plain, x, y));
        if (Math.hypot(dN, dE) <= 1.5 && pixelKey(img, x, y) !== pixelKey(plain, x, y)) blended++;
      }
    expect(blended).toBeGreaterThan(0); // count guard: the corner really blends
  });

  it('coast band: a shallow tile beside land has a foam pixel within 1 px of the edge', () => {
    const img = paintTile(T.SHALLOW, edgeTo(E, T.GRASS), 0);
    expect(count(img, rampKeys('foam'), CLOSE_PX - 1)).toBeGreaterThan(0);
    expect(count(paintTile(T.SHALLOW, NO_EDGE, 0), rampKeys('foam'))).toBe(0);
  });

  it('coast band: sand or open land beside water has a wet-sand band (one step darker than the beach mid)', () => {
    const wet = RAMPS.beach[1];
    const [r, g, b] = hexToRgb(wet);
    for (const t of [T.GRASS, T.BEACH]) {
      const img = paintTile(t, edgeTo(E, T.OCEAN), 0);
      let n = 0;
      for (let y = 0; y < CLOSE_PX; y++) for (let x = CLOSE_PX - 2; x < CLOSE_PX; x++) if (pixelKey(img, x, y) === key(r, g, b)) n++;
      expect(n, `${t}`).toBeGreaterThan(0);
    }
  });

  it('coast band: deep sea beside shallows dithers toward the shallow ramp', () => {
    const img = paintTile(T.DEEP, edgeTo(E, T.SHALLOW), 0);
    const base = paintTile(T.DEEP, NO_EDGE, 0);
    // shallow-only colours: waterDeep's lightest shade is waterShallow's darkest, so that one is not counted
    const shallow = new Set([...rampKeys('waterShallow')].filter((k) => !rampKeys('waterDeep').has(k)));
    expect(count(img, shallow, CLOSE_PX - 4)).toBeGreaterThan(count(base, shallow, CLOSE_PX - 4));
    expect(count(img, shallow, 0, CLOSE_PX - 12)).toBe(0); // between two waters the blend reaches 12 px
  });

  // owner 2026-12-17: "fix the oceans ... to blend each other more gracefully"; the step from open to deep sea had no blend
  const WATERS = [[T.DEEP, T.OCEAN], [T.OCEAN, T.SHALLOW], [T.DEEP, T.SHALLOW], [T.LAKE, T.SHALLOW]] as const;
  it('two waters: the darker one fades into the lighter one, thinning out over 12 px, and the lighter one stays as it is', () => {
    for (const [dark, light] of WATERS) {
      const lighter = rampKeys(materialOf(light));
      let near = 0, mid = 0, far = 0;
      for (let v = 0; v < 3; v++) {
        const img = paintTile(dark, edgeTo(E, light), v), plain = paintTile(dark, NO_EDGE, v);
        for (let y = 0; y < CLOSE_PX; y++) for (let x = 0; x < CLOSE_PX; x++) {
          if (pixelKey(img, x, y) === pixelKey(plain, x, y)) continue;
          expect(lighter.has(pixelKey(img, x, y))).toBe(true);
          const d = CLOSE_PX - 1 - x;
          expect(d).toBeLessThan(12);
          if (d < 4) near++; else if (d < 8) mid++; else far++;
        }
      }
      expect(near, `${dark} beside ${light}`).toBeGreaterThan(mid);
      expect(mid).toBeGreaterThan(far);
      expect(far).toBeGreaterThan(0);
      expect(neighbourMask(new Uint8Array([dark, light]), 2, 1, 0, 0).mask).toBe(E);
      expect(neighbourMask(new Uint8Array([dark, light]), 2, 1, 1, 0).mask).toBe(0);
    }
  });

  it('two waters: a lighter tile across the corner alone fades in on a radius', () => {
    const img = paintTile(T.OCEAN, edgeTo(NE, T.SHALLOW), 0), shallow = rampKeys('waterShallow');
    expect(count(img, shallow, CLOSE_PX - 6, CLOSE_PX, 0, 6)).toBeGreaterThan(count(img, shallow, CLOSE_PX - 12, CLOSE_PX - 6, 6, 12));
    expect(count(img, shallow, 0, CLOSE_PX - 12)).toBe(0);
  });

  // simple start 2026-12-25: dry grass met green grass in straight squares, because one group never blended with itself
  const KIN = [[T.STEPPE, T.GRASS], [T.SAVANNA, T.GRASS], [T.SAVANNA, T.STEPPE], [T.TUNDRA, T.GRASS], [T.DESERT, T.BEACH], [T.TAIGA, T.FOREST], [T.JUNGLE, T.FOREST], [T.SWAMP, T.FOREST]] as const;
  it('two grounds of one family: one of them thins out into the other, and no border runs straight for more than 12 px', () => {
    for (const [t, u] of KIN) {
      expect(neighbourMask(new Uint8Array([t, u]), 2, 1, 0, 0).mask, `${t} beside ${u}`).toBe(E);
      expect(neighbourMask(new Uint8Array([t, u]), 2, 1, 1, 0).mask).toBe(0);
      const own = rampKeys(materialOf(t)), theirs = new Set([...rampKeys(materialOf(u))].filter((k) => !own.has(k)));
      for (let v = 0; v < 4; v++) {
        const img = paintTile(t, edgeTo(E, u), v);
        expect(count(img, theirs, 0, CLOSE_PX - 14), 'the blend stays near the border').toBe(0);
        let run = 0, longest = 0, before = -1;
        for (let y = 0; y < CLOSE_PX; y++) {
          let d = 0;
          while (d < CLOSE_PX && theirs.has(pixelKey(img, CLOSE_PX - 1 - d, y))) d++;
          run = d === before ? run + 1 : 1;
          before = d;
          longest = Math.max(longest, run);
        }
        expect(longest, `${t} beside ${u}, variant ${v}`).toBeLessThanOrEqual(12);
      }
    }
  });

  it('a land tile beside deep water takes no deep-water colour', () => {
    const landEdge = paintTile(T.GRASS, edgeTo(W, T.DEEP), 0);
    expect(count(landEdge, rampKeys('waterDeep'))).toBe(0);
  });
});

describe('mid tier border (8 px)', () => {
  const grassEast = { mask: E, across: [null, null, T.MOUNTAIN, null, null, null, null, null] } as Edge;

  it('a 2 px dithered border toward the neighbour ramp, every colour from a ramp', () => {
    const px = midBorder(T.GRASS, grassEast, 0);
    expect(px.length).toBeGreaterThan(0);
    const stone = rampKeys('stone');
    for (const p of px) {
      expect(p.x).toBeGreaterThanOrEqual(6);
      expect(stone.has(key(...p.c)), `${p.x},${p.y}`).toBe(true);
    }
  });

  it('coast: shallows beside land carry a 1 px foam row; deep beside shallows dither to the shallow ramp', () => {
    const foam = midBorder(T.SHALLOW, { mask: E, across: [null, null, T.GRASS, null, null, null, null, null] } as Edge, 0);
    expect(foam.some((p) => p.x === 7)).toBe(true);
    const deep = midBorder(T.DEEP, { mask: E, across: [null, null, T.SHALLOW, null, null, null, null, null] } as Edge, 0);
    const shallow = rampKeys('waterShallow');
    expect(deep.length).toBeGreaterThan(0);
    for (const p of deep) expect(shallow.has(key(...p.c))).toBe(true);
    const open = midBorder(T.DEEP, edgeTo(E, T.OCEAN), 0), ocean = rampKeys('ocean');
    expect(open.some((p) => p.x === 5)).toBe(true); // 3 of 8 px
    for (const p of open) expect(ocean.has(key(...p.c))).toBe(true);
  });

  it('terrainLayer draws no rgba shore rim or foam any more', () => {
    const src = readFileSync('src/rendering/terrainLayer.ts', 'utf8');
    expect(src).not.toContain('rgba(240,230,190');
    expect(src).not.toContain('rgba(200,240,250');
  });
});
