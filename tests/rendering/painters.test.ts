/**
 * Round 11 Foundations, Task 6: the 32-px terrain and water painters, the edge masks and the LRU tile cache.
 */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { T, TERRAIN_COUNT, isWaterTerrain, type TerrainId } from '../../src/world/terrain';
import { RAMPS, hexToRgb } from '../../src/rendering/art/palette';
import type { RgbaImage } from '../../src/rendering/art/raster';
import {
  CLOSE_PX,
  PainterCache,
  NO_EDGE,
  edgeTo,
  neighbourMask,
  groupOf,
  materialOf,
  paintTile,
  riverLevel,
} from '../../src/rendering/painters/index';

const N = 1;
const E = 4;
const S = 16;
const W = 64;

const key = (r: number, g: number, b: number) => `${r},${g},${b}`;
const rampKeys = (...mats: (keyof typeof RAMPS)[]) =>
  new Set(mats.flatMap((m) => RAMPS[m].map((h) => key(...hexToRgb(h)))));
const pixelKey = (img: RgbaImage, x: number, y: number) => {
  const o = (y * img.width + x) * 4;
  return key(img.data[o], img.data[o + 1], img.data[o + 2]);
};
const colours = (img: RgbaImage) => {
  const s = new Set<string>();
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) s.add(pixelKey(img, x, y));
  return s;
};
const countIn = (img: RgbaImage, set: Set<string>, xFrom = 0, xTo = CLOSE_PX) => {
  let n = 0;
  for (let y = 0; y < img.height; y++) for (let x = xFrom; x < xTo; x++) if (set.has(pixelKey(img, x, y))) n++;
  return n;
};
const FOAM = rampKeys('foam');

describe('painter coverage and determinism', () => {
  it('every terrain id has a painter: 32x32, more than 3 colours', () => {
    for (let t = 0; t < TERRAIN_COUNT; t++) {
      const img = paintTile(t as TerrainId, NO_EDGE, 0, 0);
      expect(img.width).toBe(CLOSE_PX);
      expect(img.height).toBe(CLOSE_PX);
      expect(colours(img).size).toBeGreaterThan(3);
    }
  });

  it('every terrain maps to a main material that exists in RAMPS, and water matches isWaterTerrain', () => {
    for (let t = 0; t < TERRAIN_COUNT; t++) {
      expect(Object.keys(RAMPS)).toContain(materialOf(t as TerrainId));
      expect(groupOf(t as TerrainId) === 'water').toBe(isWaterTerrain(t));
    }
  });

  it('pure and deterministic', () => {
    const a = paintTile(T.HILLS, edgeTo(E | S, T.GRASS), 2, 1);
    const b = paintTile(T.HILLS, edgeTo(E | S, T.GRASS), 2, 1);
    expect(a.data).toEqual(b.data);
  });

  it('variant changes pixels, terrain colours stay in ramp', () => {
    const ramp = rampKeys('meadow', 'soil', 'dryGrass');
    const first = paintTile(T.GRASS, NO_EDGE, 0, 0);
    for (let v = 0; v < 4; v++) {
      const img = paintTile(T.GRASS, NO_EDGE, v, 0);
      for (let y = 0; y < CLOSE_PX; y++)
        for (let x = 0; x < CLOSE_PX; x++) {
          const o = (y * CLOSE_PX + x) * 4;
          expect(img.data[o + 3]).toBe(255);
          expect(ramp.has(pixelKey(img, x, y))).toBe(true);
        }
    }
    expect(paintTile(T.GRASS, NO_EDGE, 1, 0).data).not.toEqual(first.data);
  });
});

describe('edge masks', () => {
  // 3x3 map, all grass except the centre (coast) and its east neighbour (ocean)
  const map = new Uint8Array(9).fill(T.GRASS);
  map[4] = T.GRASS;
  map[5] = T.OCEAN;

  it('a coast tile with water to the east has bit E set', () => {
    const m = neighbourMask(map, 3, 3, 1, 1).mask;
    expect(m & E).toBe(E);
    expect(m & W).toBe(0);
    expect(m & N).toBe(0);
  });

  it('off-map neighbours count as the same group', () => {
    const solo = new Uint8Array([T.GRASS]);
    expect(neighbourMask(solo, 1, 1, 0, 0).mask).toBe(0);
  });

  it('a masked edge draws the neighbour transition', () => {
    const base = paintTile(T.GRASS, NO_EDGE, 0, 0);
    const edged = paintTile(T.GRASS, edgeTo(E, T.MOUNTAIN), 0, 0);
    let differs = false;
    for (let y = 0; y < CLOSE_PX; y++)
      for (let x = CLOSE_PX - 4; x < CLOSE_PX; x++) if (pixelKey(edged, x, y) !== pixelKey(base, x, y)) differs = true;
    expect(differs).toBe(true);
  });

  it('a masked edge keeps every pixel inside the ramps', () => {
    const img = paintTile(T.HILLS, edgeTo(S, T.GRASS), 1, 0);
    // the hill blends toward the grass across its south edge (edges.ts), so grass joins its stone
    const ramp = rampKeys('stone', 'meadow');
    for (let y = 0; y < CLOSE_PX; y++) for (let x = 0; x < CLOSE_PX; x++) expect(ramp.has(pixelKey(img, x, y))).toBe(true);
  });
});

describe('woods', () => {
  it('the floor of a wood carries no painted trees: nothing repeats every 16 px, so a forest shows no grid', () => {
    for (const t of [T.FOREST, T.TAIGA, T.JUNGLE, T.SWAMP]) {
      // mean brightness by column and by row, folded at 16 px (the old crowns' grid) and smoothed over 4 px
      const cols = new Float64Array(16), rows = new Float64Array(16);
      for (let v = 0; v < 4; v++) {
        const img = paintTile(t, NO_EDGE, v, 0);
        for (let y = 0; y < CLOSE_PX; y++) for (let x = 0; x < CLOSE_PX; x++) {
          const o = (y * CLOSE_PX + x) * 4, share = (img.data[o] + img.data[o + 1] + img.data[o + 2]) / 3 / 256;
          cols[x % 16] += share; rows[y % 16] += share;
        }
      }
      for (const line of [cols, rows]) {
        const smooth = Array.from({ length: 16 }, (_, k) => [0, 1, 2, 3].reduce((n, d) => n + line[(k + d) % 16] / 4, 0));
        expect(Math.max(...smooth) - Math.min(...smooth), `terrain ${t}`).toBeLessThan(8); // the painted crowns gave 9 to 36
      }
    }
  });
});

describe('water and rivers', () => {
  it('water tiles carry foam only where land touches', () => {
    expect(countIn(paintTile(T.OCEAN, NO_EDGE, 0, 0), FOAM)).toBe(0);
    const edged = paintTile(T.OCEAN, edgeTo(E, T.GRASS), 0, 0);
    expect(countIn(edged, FOAM, CLOSE_PX - 4)).toBeGreaterThan(0);
    expect(countIn(edged, FOAM, 0, CLOSE_PX - 4)).toBe(0);
  });

  it('river > 0 draws water through land tiles, and the band grows with the level', () => {
    const water = rampKeys('waterShallow');
    const counts = [0, 1, 2, 3].map((q) => countIn(paintTile(T.GRASS, NO_EDGE, 0, q), water));
    expect(counts[0]).toBe(0);
    expect(counts[1]).toBeGreaterThan(0);
    expect(counts[2]).toBeGreaterThan(counts[1]);
    expect(counts[3]).toBeGreaterThan(counts[2]);
  });

  it('riverLevel bands match terrainLayer.ts at every boundary', () => {
    expect(riverLevel(0)).toBe(0);
    expect(riverLevel(1)).toBe(1);
    expect(riverLevel(20)).toBe(1);
    expect(riverLevel(21)).toBe(2);
    expect(riverLevel(60)).toBe(2);
    expect(riverLevel(61)).toBe(3);
    expect(riverLevel(65535)).toBe(3);
  });
});

describe('PainterCache', () => {
  it('cap 1024 evicts least recently used', () => {
    const c = new PainterCache(2);
    const a = c.get(T.GRASS, NO_EDGE, 0, 0);
    const b = c.get(T.BEACH, NO_EDGE, 0, 0);
    expect(c.get(T.GRASS, NO_EDGE, 0, 0)).toBe(a); // touch A, so B is now the oldest
    c.get(T.HILLS, NO_EDGE, 0, 0); // evicts B
    expect(c.size()).toBe(2);
    expect(c.get(T.GRASS, NO_EDGE, 0, 0)).toBe(a);
    expect(c.get(T.BEACH, NO_EDGE, 0, 0)).not.toBe(b);
    expect(new PainterCache().size()).toBe(0);
  });
});

describe('pixel regression', () => {
  // Digest of sha256 per tile over every terrain x 8 masks x 4 variants x 4 river levels (3072 tiles), recorded
  // before the Uint32 and cache changes of round 11 Task 6 fix. A painter change must keep it, or update it on purpose.
  // Re-recorded in round 11 Task 8 on purpose: the look-alike terrains (beach, savanna, tundra, forest, taiga, jungle,
  // volcanic, alien meadow, ocean, lake) now paint from their own ramps, and woods take their terrain's ramp for the canopy (swamp keeps grass).
  // Old value (Task 6): bbc6bade5db6c6aa4b13ba1aadb45338d011ae42a7e8ff74ff201822e470a666
  // re-baseline (style pass layer 1, spec call 2): the brighter palette recoloured every tile; the old value was d8076085500ca79d8bf5d5ea386ed511d9ba8f625e57b71984db324236bc0862
  // re-baseline (style pass 1b-T, 2026-12-17): edges now blend toward the terrain across each side, corners are radial,
  // deep sea blends into the shallows and sand or open ground beside water takes a wet-sand band. The old value was
  // 74785a2efaaa6db7d238128f05cda3c5732cdcb9265acc55628df2e85c680281
  // re-baseline (style pass 1b-T, water bands, 2026-12-17): the shore band (2 px past the foam; dark where land lies N, NE or NW)
  // changed only the water tiles (terrain ids 0-3: deep, ocean, shallow, lake) with an edge; 320 of 3072 keys changed,
  // none with a zero mask. The old value was 4395fc8e4b97d47db72fe055810c72c0e0724ce35dcd41c7b0e2efb927f2abe8
  // re-baseline (art review, 2026-12-23): rock ground is irregular stones, and rock and ice dither into other land (the dark
  // seam stays against water). 864 of 3072 keys changed: every rock tile, and snow and glacier tiles with an edge
  // (docs/data/round11/art/review/task4-painter-keys.txt). The old value was 0b94a930d9e0907358b6c8ba1bd5c2679d30286ec4c1862cb64715219fdf4736
  // re-baseline (calm grass and house scale, owner 2026-12-23): the meadow greens, a quieter mottle on all open ground, and
  // undergrowth instead of painted trees in the woods. 1520 of 3072 keys changed: open ground, woods, and corrupt land where it meets grass (docs/data/round11/art/review/task7-painter-keys.txt).
  // The old value was 8c30a389dfaf9d7ed359966f948df21c6667b2b0209d4fd638b0bd034e9d74a3
  const GOLDEN = 'e8b59166f7567a55832bcb7c223ca138fab917aa23c220cc4388660c66cd7a58';
  it('every tile is byte-identical to the recorded baseline', () => {
    const lines: string[] = [];
    for (let t = 0; t < TERRAIN_COUNT; t++)
      for (const m of [0, 1, 2, 4, 8, 16, 64, 255])
        for (let v = 0; v < 4; v++)
          for (let r = 0; r < 4; r++) {
            const sha = createHash('sha256').update(paintTile(t as TerrainId, edgeTo(m, ((t + 7) % TERRAIN_COUNT) as TerrainId), v, r).data).digest('hex');
            lines.push(`${t}:${m}:${v}:${r}=${sha}`);
          }
    expect(createHash('sha256').update(lines.join('\n')).digest('hex')).toBe(GOLDEN);
  });
});

describe('performance smoke', () => {
  it('512 mixed tiles paint in under 600 ms in node (smoke; quiet-machine reference 200 ms)', () => {
    const masks = [0, N, E, S, W, 255];
    const tile = (i: number) => paintTile((i % TERRAIN_COUNT) as TerrainId, edgeTo(masks[i % masks.length], T.GRASS), i % 4, i % 4);
    tile(0); // warm-up: JIT and first-use allocation are not what the bound measures
    // The minimum of three batches removes scheduler noise from a loaded machine.
    const runs: number[] = [];
    for (let r = 0; r < 3; r++) {
      const t0 = performance.now();
      for (let i = 0; i < 512; i++) tile(i);
      runs.push(performance.now() - t0);
    }
    // The binding speed budget is the browser bake p95 measured by benchmarks/tier-bench.mjs (Task 7).
    expect(Math.min(...runs)).toBeLessThan(600);
  });
});
