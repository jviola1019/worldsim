/**
 * Town plan, task 4: farmland is crop fields that run across farm tiles, with a farmstead on about one tile in four. Render-only.
 */
import { describe, it, expect } from 'vitest';
import { buildingShown, fieldAt, fieldSig, paintField, LAND } from '../../src/rendering/fields';
import { RAMPS } from '../../src/rendering/art/palette';
import { CloseLayer, planChunk, planSignature } from '../../src/rendering/closeLayer';
import type { Atlas } from '../../src/rendering/atlas';
import { B } from '../../src/civilizations/buildingTypes';
import { T } from '../../src/world/terrain';
import type { TileMap } from '../../src/world/tilemap';
import type { Sim } from '../../src/sim/context';
import { makeSim } from '../helpers';

/** Flat grass with farms of one tier on x0..x1, y0..y1. */
function farms(tier: number, x0 = 8, y0 = 8, x1 = 23, y1 = 23): Sim {
  const sim = makeSim('fields', 64), m = sim.w.map;
  m.terrain.fill(T.GRASS);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { m.bld[m.idx(x, y)] = B.FARM; m.bldFlags[m.idx(x, y)] = tier; }
  return sim;
}
const pixels = (m: TileMap, x: number, y: number): number[] => { const f = fieldAt(m, m.idx(x, y)); return Array.from({ length: 1024 }, (_, n) => f(n % 32, n >> 5)); };
const GROUNDS = [RAMPS.thatch[3], RAMPS.meadow[1], RAMPS.soil[3], RAMPS.dryGrass[3]].map((c) => parseInt(c.slice(1), 16));
/** The crop grounds that cover at least a tenth of a tile. */
const crops = (px: number[]): number[] => GROUNDS.filter((g) => px.filter((p) => p === g).length > 102);

describe('fields', () => {
  it('before the machines a tile holds narrow strips of several crops; from tier 5 whole parcels of one crop, two tiles across', () => {
    for (const tier of [0, 2, 4]) {
      const m = farms(tier).w.map;
      let several = 0;
      for (let y = 9; y < 23; y++) for (let x = 9; x < 23; x++) if (crops(pixels(m, x, y)).length > 1) several++;
      expect(several / 196, `tier ${tier}`).toBeGreaterThan(0.6);
    }
    for (const tier of [5, 6, 7]) {
      const m = farms(tier).w.map;
      let pairs = 0;
      for (let y = 9; y < 23; y++) for (let x = 9; x < 22; x++) {
        const here = crops(pixels(m, x, y));
        expect(here.length, `tier ${tier}`).toBe(1);
        if (here[0] === crops(pixels(m, x + 1, y))[0]) pairs++;
      }
      expect(pairs / 182, `tier ${tier}: neighbours with the same crop`).toBeGreaterThan(0.5);
    }
  });

  it('15 to 35 % of farm tiles have a farmstead; other farm buildings always stand', () => {
    const m = farms(3, 0, 0, 63, 63).w.map;
    let n = 0;
    for (let i = 0; i < m.bld.length; i++) if (buildingShown(m, i, false)) n++;
    expect(n / m.bld.length).toBeGreaterThan(0.15);
    expect(n / m.bld.length).toBeLessThan(0.35);
    for (const b of [B.PASTURE, B.PLANTATION, B.GREENHOUSE]) { m.bld.fill(b); expect(Array.from({ length: 200 }, (_, i) => buildingShown(m, i, false)).every(Boolean)).toBe(true); }
  });

  it('a field fades into wild land and closes up against another field', () => {
    for (const tier of [2, 6]) {
      const m = farms(tier).w.map;
      const land = (px: number[], col: number) => px.filter((p, n) => p === LAND && n % 32 === col).length;
      expect(land(pixels(m, 8, 15), 0), 'west edge of the farmland').toBeGreaterThan(16);
      expect(pixels(m, 15, 15).filter((p) => p === LAND).length, 'inside the farmland').toBe(0);
    }
  });

  it('every colour is in the palette', () => {
    const known = new Set(Object.values(RAMPS).flat().map((c) => parseInt(c.slice(1), 16)));
    for (const tier of [1, 6]) { const m = farms(tier).w.map; for (let x = 8; x < 24; x++) for (const p of pixels(m, x, 8 + (x % 16))) if (p !== LAND) expect(known.has(p), p.toString(16)).toBe(true); }
  });

  it('the medium layer shows the same field: every fourth pixel of the close one', () => {
    const m = farms(3).w.map, i = m.idx(12, 12), f = fieldAt(m, i), data = new Uint8ClampedArray(8 * 8 * 4);
    paintField(data, 8, 0, 0, m, i, 4);
    for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) {
      const o = (b * 8 + a) * 4;
      expect((data[o] << 16) | (data[o + 1] << 8) | data[o + 2]).toBe(f(a * 4 + 1, b * 4 + 1));
      expect(data[o + 3]).toBe(255);
    }
  });

  it('a changed neighbour or tier changes the signature, so the chunk is drawn again', () => {
    const sim = farms(3), m = sim.w.map, i = m.idx(15, 12), before = fieldSig(m, i), chunk = planSignature(planChunk(sim, 9));
    expect(fieldSig(m, m.idx(30, 30)), 'no field').toBe(0);
    m.bld[m.idx(16, 12)] = 0; // the next tile, in the next chunk
    expect(fieldSig(m, i)).not.toBe(before);
    expect(planSignature(planChunk(sim, 9))).not.toBe(chunk);
    m.bld[m.idx(16, 12)] = B.FARM; m.bldFlags[i] = 5;
    expect(fieldSig(m, i)).not.toBe(before);
  });

  it('the close layer draws a barn on the farmsteads only', () => {
    const sim = farms(3), m = sim.w.map;
    let buildings = 0;
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (t, p) => (p === 'createImageData' ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : p in t ? t[p as string] : () => undefined),
      set: (t, p, v) => { t[p as string] = v; return true; },
    });
    const atlas = { get: () => undefined, has: () => true, draw: (_c: unknown, id: string) => { if (/farm/i.test(id) && !id.startsWith('nat.')) buildings++; } } as unknown as Atlas;
    const layer = new CloseLayer(sim, atlas, () => 'bld.farm.3', () => ({ width: 0, height: 0, getContext: () => ctx }) as unknown as HTMLCanvasElement);
    layer.refresh([9], 1);
    let want = 0;
    for (let y = 8; y < 16; y++) for (let x = 8; x < 16; x++) if (buildingShown(m, m.idx(x, y), false)) want++;
    expect(want).toBeGreaterThan(0);
    expect(buildings).toBe(want);
  });
});
