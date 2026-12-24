/**
 * Owner 2026-12-16 and 2026-12-24: "should not all be square and exactly the same size/spacing for each building". Quarries side by
 * side are one open pit with an uneven rim, and works outside the town do not all stand on the same spot of their tile. Render-only.
 */
import { describe, it, expect } from 'vitest';
import { LAND, buildingShown, fieldSig, groundAt, paintField, workShift } from '../../src/rendering/fields';
import { RAMPS } from '../../src/rendering/art/palette';
import { B } from '../../src/civilizations/buildingTypes';
import { T } from '../../src/world/terrain';
import type { TileMap } from '../../src/world/tilemap';
import { makeSim } from '../helpers';

/** Flat grass with one kind of work on x0..x1, y0..y1. */
function works(b: number, x0 = 8, y0 = 8, x1 = 23, y1 = 23): TileMap {
  const m = makeSim('pits', 64).w.map;
  m.terrain.fill(T.GRASS); m.infra.fill(0);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { m.bld[m.idx(x, y)] = b; m.bldFlags[m.idx(x, y)] = 1; }
  return m;
}
const pixels = (m: TileMap, x: number, y: number): number[] => { const f = groundAt(m, m.idx(x, y)); return Array.from({ length: 1024 }, (_, n) => f(n % 32, n >> 5)); };
const luma = (c: number): number => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255);

describe('quarries', () => {
  it('the rim of a pit is uneven, and inside a block of quarries there is no land left', () => {
    const m = works(B.QUARRY), rim: number[] = [];
    for (let y = 9; y < 23; y++) { const px = pixels(m, 8, y); for (let r = 0; r < 32; r++) rim.push(px.slice(r * 32, r * 32 + 32).findIndex((p) => p !== LAND)); }
    expect(new Set(rim).size, 'different distances from the tile edge').toBeGreaterThan(4);
    expect(Math.max(...rim), 'never wider than a third of the tile').toBeLessThan(12);
    for (let y = 9; y < 23; y++) for (let x = 9; x < 23; x++) expect(pixels(m, x, y)).not.toContain(LAND);
  });

  it('no two tiles of a quarry district look the same, and most show a wall between two levels', () => {
    const m = works(B.QUARRY), seen = new Set<string>(), wall = parseInt(RAMPS.stone[1].slice(1), 16);
    let walls = 0;
    for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) { const px = pixels(m, x, y); seen.add(px.join()); if (px.filter((p) => p === wall).length > 20) walls++; }
    expect(seen.size).toBe(256);
    expect(walls / 256).toBeGreaterThan(0.5);
  });

  it('the light comes from the top left: the north wall of a pit is dark, the south wall is lit', () => {
    const m = works(B.QUARRY);
    const rimLuma = (y: number, up: boolean): number => { // the first three pixels of pit, seen from outside
      let sum = 0, n = 0;
      for (let x = 9; x < 23; x++) { const px = pixels(m, x, y); for (let a = 0; a < 32; a++) for (let b = 0, got = 0; b < 32 && got < 2; b++) { const p = px[(up ? 31 - b : b) * 32 + a]; if (p !== LAND) { sum += luma(p); n++; got++; } } }
      return sum / n;
    };
    expect(rimLuma(23, true) - rimLuma(8, false)).toBeGreaterThan(40);
  });

  it('every colour is in the palette, and the medium layer shows every fourth pixel of the close one', () => {
    const known = new Set(Object.values(RAMPS).flat().map((c) => parseInt(c.slice(1), 16))), m = works(B.QUARRY);
    for (let x = 8; x < 24; x++) for (const p of pixels(m, x, 8 + (x % 16))) if (p !== LAND) expect(known.has(p), p.toString(16)).toBe(true);
    const i = m.idx(12, 12), f = groundAt(m, i), data = new Uint8ClampedArray(8 * 8 * 4);
    paintField(data, 8, 0, 0, m, i, 4);
    for (let b = 0; b < 8; b++) for (let a = 0; a < 8; a++) { const o = (b * 8 + a) * 4; expect((data[o] << 16) | (data[o + 1] << 8) | data[o + 2]).toBe(f(a * 4 + 1, b * 4 + 1)); }
  });

  it('a lone quarry always has its building; in a district one in three to seven; none stands on a road or a street', () => {
    const m = works(B.QUARRY, 0, 0, 63, 63);
    let n = 0;
    for (let i = 0; i < m.n; i++) if (buildingShown(m, i, false)) n++;
    expect(n / m.n).toBeGreaterThan(0.15);
    expect(n / m.n).toBeLessThan(0.35);
    for (let x = 0; x < 40; x++) {
      const lone = works(B.QUARRY, x, 20, x, 20), i = lone.idx(x, 20);
      expect(buildingShown(lone, i, false)).toBe(true);
      expect(buildingShown(lone, i, true)).toBe(false);
      lone.infra[i] = 1;
      expect(buildingShown(lone, i, false)).toBe(false);
    }
  });

  it('a changed neighbour changes the signature, so the chunk is drawn again', () => {
    const m = works(B.QUARRY), i = m.idx(15, 12), before = fieldSig(m, i);
    m.bld[m.idx(16, 12)] = 0;
    expect(fieldSig(m, i)).not.toBe(before);
  });
});

describe('works outside the town', () => {
  it('stand on different spots of their tile, inside it, clear of a street', () => {
    for (const [b, w, h] of [[B.LUMBER, 14, 12], [B.MINE, 14, 16], [B.OIL_WELL, 14, 13], [B.PASTURE, 24, 13], [B.PLANTATION, 24, 14], [B.FARM, 24, 20], [B.QUARRY, 14, 12]]) {
      const m = works(b), spots = new Set<string>();
      for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) {
        const s = workShift(m, m.idx(x, y), false);
        spots.add(`${s.x},${s.y}`);
        expect(Math.abs(s.x) + w / 2).toBeLessThanOrEqual(16);
        expect(s.y).toBeLessThanOrEqual(0);
        expect(h - s.y).toBeLessThanOrEqual(32);
        const on = workShift(m, m.idx(x, y), true); // streets run along the east and south edges
        expect(on.x).toBeLessThan(0);
        expect(on.y).toBeLessThan(-8);
      }
      expect(spots.size, `building ${b}`).toBeGreaterThan(12);
    }
  });

  it('on a road they stand in a corner, not on the middle of the tile', () => {
    const m = works(B.LUMBER);
    for (let x = 8; x < 24; x++) { const i = m.idx(x, 12); m.infra[i] = 2; const s = workShift(m, i, false); expect(Math.abs(s.x)).toBeGreaterThan(5); }
  });

  it('a building that is not a work in the open keeps its place', () => {
    for (const b of [B.FISHERY, B.LIGHTHOUSE, B.FORT, B.STATION]) { const m = works(b); expect(workShift(m, m.idx(12, 12), false)).toEqual({ x: 0, y: 0 }); }
  });
});
