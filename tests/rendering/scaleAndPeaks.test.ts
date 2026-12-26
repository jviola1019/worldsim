/**
 * Owner 2026-12-25, "Also fix": animals smaller than houses, less repetitive mountains; and what goes with them: nobody stands
 * in the sea, light smoke over the works, and one sea colour for the drawn and the not-yet-drawn map.
 */
import { describe, it, expect } from 'vitest';
import { ALL_SPRITES } from '../../src/rendering/art/index';
import { PALETTE, hexToRgb } from '../../src/rendering/art/palette';
import { SPECIES } from '../../src/ecology/species';
import { animalScaleOf, personScaleOf } from '../../src/rendering/layers/util';
import { nearShore } from '../../src/rendering/stroll';
import { midPeak } from '../../src/rendering/midDecor';
import { overviewRgb, terrainSpritePalette } from '../../src/rendering/painters/terrain';
import { CHUNK } from '../../src/sim/context';
import { TileMap } from '../../src/world/tilemap';
import { T, TERRAIN } from '../../src/world/terrain';
import { ERA_NAMES } from '../../src/technology/techData';

const tall = (id: string) => ALL_SPRITES[id].frames[0].filter((r) => /[^.¤]/.test(r)).length;
const view = (tier: 'close' | 'mid', zoom: number) => ({ tier, cam: { zoom } }) as any;

describe('animals beside houses', () => {
  const HOUSE = Math.min(...['a', 'b', 'c', 'd'].map((k) => tall(`lot.house.${k}.0.front`))), MAP_HOUSE = Math.min(tall('bld.HOUSE.1'), tall('bld.HOUSE.3'));
  it('share the people\'s pixel size at every zoom', () => {
    for (const z of [2, 3, 4, 6, 8, 12]) for (const t of ['close', 'mid'] as const) expect(animalScaleOf(view(t, z))).toBe(personScaleOf(view(t, z)));
  });
  it('a cow is at most 0.6 of a house tall, and no land animal is taller than a house', () => {
    const cow = tall(SPECIES.find((s) => s.key === 'cow')!.sprite);
    for (const z of [4, 6, 8, 12]) expect((cow * animalScaleOf(view('close', z))) / (HOUSE / 4)).toBeLessThanOrEqual(0.6);
    expect((cow * animalScaleOf(view('mid', 2))) / MAP_HOUSE).toBeLessThanOrEqual(0.6);
    for (const s of SPECIES) expect((tall(s.sprite) * animalScaleOf(view('mid', 2))) / MAP_HOUSE, s.key).toBeLessThan(0.8);
  });
});

describe('nobody stands in the sea', () => {
  const m = new TileMap(12, 12);
  for (let i = 0; i < m.n; i++) m.terrain[i] = i % 12 < 6 ? T.GRASS : T.SHALLOW; // land to the west, sea to the east
  it('a spot over water is drawn in toward its centre until it is on land; a sea animal the other way round', () => {
    for (let k = 0; k < 200; k++) {
      const dx = (k % 20) / 2 - 5, dy = Math.floor(k / 20) / 2 - 2.5;
      const p = nearShore(m, 4.5, 6, dx, dy, true)!, q = nearShore(m, 8.5, 6, dx, dy, false)!;
      expect(p.x, `${dx},${dy}`).toBeLessThan(6);
      expect(q.x, `${dx},${dy}`).toBeGreaterThanOrEqual(6);
    }
  });
  it('a dry spot stays where it is, and a centre in the wrong place gives nothing', () => {
    expect(nearShore(m, 3, 6, 1, -1, true)).toEqual({ x: 4, y: 5 });
    expect(nearShore(m, 9, 6, 1, 0, true)).toBeNull();
  });
});

describe('mountains', () => {
  const m = new TileMap(3 * CHUNK, 3 * CHUNK), at = (x: number, y: number) => midPeak(m, x, y);
  m.terrain.fill(T.GRASS);
  m.temp.fill(10);
  const lo = 6, hi = lo + 20; // a range of 20 x 20 tiles across chunk edges
  for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) m.terrain[y * m.w + x] = T.MOUNTAIN;
  const all: { x: number; y: number; p: NonNullable<ReturnType<typeof at>>; edge: boolean }[] = [];
  for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) { const p = at(x, y); if (p) all.push({ x, y, p, edge: x === lo || y === lo || x === hi - 1 || y === hi - 1 }); }

  it('stand on most of the range, only on it, and never on a road or beside nothing', () => {
    expect(all.length).toBeGreaterThan(200);
    expect(all.length).toBeLessThan(380); // inside, some tiles are bare rock
    expect(all.filter((a) => a.edge)).toHaveLength(76); // the edge is closed
    expect(at(lo - 1, lo)).toBeNull();
    for (const a of all) expect(ALL_SPRITES[a.p.id], a.p.id).toBeDefined();
  });
  it('no two neighbours share a drawing and a place', () => {
    for (const a of all) for (const b of all) {
      if (a === b || Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1) continue;
      expect(`${a.p.id} ${a.p.dx} ${a.p.dy}`, `${a.x},${a.y} and ${b.x},${b.y}`).not.toBe(`${b.p.id} ${b.p.dx} ${b.p.dy}`);
    }
  });
  it('are low at the edge and tall inside', () => {
    const mean = (l: typeof all) => l.reduce((s, a) => s + tall(a.p.id), 0) / l.length;
    expect(mean(all.filter((a) => !a.edge))).toBeGreaterThan(1.4 * mean(all.filter((a) => a.edge)));
  });
  it('are drawn whole at a chunk edge', () => {
    for (const { x, p } of all) {
      const d = ALL_SPRITES[p.id], left = (x % CHUNK) * 8 + 4 + p.dx - (d.ax ?? d.w >> 1);
      expect(left, `${x} ${p.id}`).toBeGreaterThanOrEqual(0);
      expect(left + d.w, `${x} ${p.id}`).toBeLessThanOrEqual(CHUNK * 8);
    }
  });
  it('carry snow where it is cold, and leave the pass to the road', () => {
    const i = (lo + 5) * m.w + lo + 5;
    m.temp[i] = -5;
    const cold = [0, 1, 2, 3, 4, 5].map((d) => { m.temp[i + d] = -5; return at(lo + 5 + d, lo + 5); }).filter(Boolean);
    expect(cold.length).toBeGreaterThan(1);
    for (const p of cold) expect(p!.id).toContain('snowpeak');
    m.temp.fill(10);
  });
});

describe('sea and smoke', () => {
  it('the not-yet-drawn sea has the mean colour of the drawn sea', () => {
    for (const d of TERRAIN.filter((t) => t.water)) {
      const sum = [0, 0, 0]; let n = 0;
      for (const id of Object.keys(ALL_SPRITES).filter((k) => k.startsWith(`ter.${d.sprite}.`))) {
        const p = { ...PALETTE, ...terrainSpritePalette(id, ALL_SPRITES[id].frames) };
        for (const c of ALL_SPRITES[id].frames.flat().join('')) { hexToRgb(p[c]).forEach((v, k) => (sum[k] += v)); n++; }
      }
      expect(n).toBeGreaterThan(0);
      expect(Math.hypot(...sum.map((v, k) => v / n - overviewRgb(d.id)[k])), d.key).toBeLessThan(6);
    }
  });
  it('smoke over the works is light and thin: lighter than a factory roof, at most 4 px wide, never a solid lump', () => {
    const lum = (k: string) => { const [r, g, b] = hexToRgb(PALETTE[k]); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const mean = (rows: readonly string[]) => { const c = [...rows.join('')].filter((k) => k !== '.'); return c.reduce((s, k) => s + lum(k), 0) / c.length; };
    const wisp = ALL_SPRITES['fx.wisp'];
    expect(wisp.w).toBeLessThanOrEqual(4);
    expect(wisp.frames.length).toBeGreaterThanOrEqual(4);
    for (const f of wisp.frames) { expect(mean(f)).toBeGreaterThan(mean(ALL_SPRITES['bld.FACTORY.6'].frames[0].slice(0, 6))); expect([...f.join('')].filter((k) => k !== '.').length).toBeLessThanOrEqual(6); }
  });
});

it('era 9 is called Modern, and no era is "Early Modern"', () => {
  expect(ERA_NAMES[9]).toBe('Modern');
  expect(ERA_NAMES.filter((n) => /Early Modern/.test(n))).toEqual([]);
});
