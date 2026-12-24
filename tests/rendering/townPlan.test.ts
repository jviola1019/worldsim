/**
 * Town plans (owner, 2026-12-23: "each city has a random but realistic layout"): the rules of
 * docs/superpowers/specs/2026-12-23-town-plan-design.md, over 200 towns and every size a town can have.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { buildNet, visibleNet, zoneOf, townSpot, mainAxis, REACH, type Line, type Streets } from '../../src/rendering/townPlan';
import { TileMap } from '../../src/world/tilemap';
import { eraToTier } from '../../src/civilizations/buildingTypes';

const W = 2 * REACH + 1;
const at = (x: number, y: number) => (y + REACH) * W + x + REACH;
const get = (a: Uint8Array, x: number, y: number) => (Math.abs(x) <= REACH && Math.abs(y) <= REACH ? a[at(x, y)] : 0);
const RADII = [2, 3, 4, 5, 6, 8, 10, 11.5, 13];
const TOWNS = Array.from({ length: 200 }, (_, n) => {
  const seed = (n * 2654435761) >>> 0, net = buildNet(seed, (n & 1) as 0 | 1);
  return { seed, net, sizes: RADII.map((r) => visibleNet(net, seed, r)) };
});
/** The four streets at the corner (c, r): up, down, left, right, each with the corner at its far end. */
const arms = (v: Streets, c: number, r: number): [number, number, number][] => [
  [get(v.e, c, r), c, r - 1], [get(v.e, c, r + 1), c, r + 1], [get(v.s, c, r), c - 1, r], [get(v.s, c + 1, r), c + 1, r],
];
const streets = (v: Streets) => v.e.reduce((n, l) => n + (l ? 1 : 0), 0) + v.s.reduce((n, l) => n + (l ? 1 : 0), 0);

describe('street plans', () => {
  it('different: 200 towns have 200 plans, every pattern is at least 10 % of them, and two towns share under 60 % of their streets', () => {
    const k = RADII.indexOf(8), flat = TOWNS.map((t) => [...t.sizes[k].e, ...t.sizes[k].s].map((l) => (l ? 1 : 0)));
    expect(new Set(flat.map((f) => f.join(''))).size).toBe(200);
    for (const p of ['old', 'street', 'ring', 'grid']) expect(TOWNS.filter((t) => t.net.pattern === p).length, p).toBeGreaterThanOrEqual(20);
    let shared = 0, pairs = 0;
    for (let i = 0; i < 200; i++) for (let j = i + 1; j < 200; j += 7) {
      let both = 0, any = 0;
      for (let q = 0; q < flat[i].length; q++) { both += flat[i][q] & flat[j][q]; any += flat[i][q] | flat[j][q]; }
      shared += both / any; pairs++;
    }
    expect(shared / pairs).toBeLessThan(0.6);
  });

  // owner, 2026-12-24: "Why did the streets go back to being square/not randomized again?"
  it('long blocks, not squares: at most 1 tile in 20 round the centre has a street on all four sides', () => {
    for (const dense of [false, true]) {
      let tiles = 0, square = 0;
      for (const { net, seed } of TOWNS) {
        const v = visibleNet(net, seed, 8, dense);
        for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { tiles++; if (get(v.e, x, y) && get(v.s, x, y) && get(v.e, x - 1, y) && get(v.s, x, y - 1)) square++; }
      }
      expect(square / tiles, dense ? 'industrial and later' : 'before').toBeLessThan(0.05);
    }
  });

  it('the quarters differ: outside grid towns, side streets mostly do not line up across the main crossing', () => {
    let lined = 0, all = 0;
    for (const { net } of TOWNS) if (net.pattern !== 'grid') for (let c = -8; c <= 8; c++) {
      if (Math.abs(c - net.c0) < 2) continue;
      const north = get(net.e, c, net.r0 - 1) === 2, south = get(net.e, c, net.r0 + 2) === 2;
      if (north || south) { all++; if (north && south) lined++; }
    }
    expect(lined / all).toBeLessThan(0.4);
  });

  it('connected: every street can be reached from the main crossing, at every size', () => {
    for (const { net, sizes, seed } of TOWNS) sizes.forEach((v, k) => {
      const seen = new Set<string>([`${net.c0},${net.r0}`]), todo: [number, number][] = [[net.c0, net.r0]];
      let ends = 0; // each street is met once from each of its two ends
      while (todo.length) {
        const [c, r] = todo.pop()!;
        for (const [l, c2, r2] of arms(v, c, r)) if (l) { ends++; if (!seen.has(`${c2},${r2}`)) { seen.add(`${c2},${r2}`); todo.push([c2, r2]); } }
      }
      expect(ends / 2, `town ${seed} radius ${RADII[k]}`).toBe(streets(v));
    });
  });

  it('no dead ends inside the town: a street ends at another street or at the edge of the town', () => {
    for (const { sizes, seed } of TOWNS) sizes.forEach((v, k) => {
      for (let r = -REACH; r <= REACH; r++) for (let c = -REACH; c <= REACH; c++) {
        const met = arms(v, c, r).filter(([l]) => l > 0);
        if (met.length !== 1) continue;
        // the far end of the lone street: a corner of the tiles on the rim, half a tile either way
        expect(Math.hypot(c + 0.5, r + 0.5), `town ${seed} radius ${RADII[k]} corner ${c},${r}`).toBeGreaterThan(RADII[k] - 1.3);
      }
    });
  });

  it('the centre is the centre: a main street touches the town hall, and the centre has more street per tile than the outskirts', () => {
    for (const { net, sizes, seed } of TOWNS) sizes.forEach((v, k) => {
      const R = RADII[k];
      expect([get(v.e, 0, 0), get(v.e, -1, 0), get(v.s, 0, 0), get(v.s, 0, -1)], `town ${seed} radius ${R}`).toContain(3);
      expect(zoneOf(net, seed, 0, 0, R)).toBe(0);
      if (R < 5) return; // a village is too small to compare
      const n = [0, 0, 0], sum = [0, 0, 0];
      for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) if (Math.hypot(x, y) <= R) {
        const z = zoneOf(net, seed, x, y, R);
        n[z]++; sum[z] += [get(v.e, x, y), get(v.s, x, y), get(v.e, x - 1, y), get(v.s, x, y - 1)].filter(Boolean).length; // all four sides of the tile
      }
      expect(sum[0] / n[0], `town ${seed} radius ${R}`).toBeGreaterThan(sum[2] / n[2]);
    });
  });

  it('a town hall with water to the west or north has its main streets on its own dry edges', () => {
    for (const { seed, net } of TOWNS) {
      expect(buildNet(seed, net.axis, true, false).c0).toBe(0);
      expect(buildNet(seed, net.axis, false, true).r0).toBe(0);
      const both = visibleNet(buildNet(seed, net.axis, true, true), seed, 6);
      expect([get(both.e, 0, 0), get(both.s, 0, 0)], `town ${seed}`).toContain(3);
    }
  });

  it('the south-east corner of the town hall, where the country roads arrive, lies on a street', () => {
    for (const { sizes, seed } of TOWNS) sizes.forEach((v, k) => expect(arms(v, 0, 0).some(([l]) => l >= 2), `town ${seed} radius ${RADII[k]}`).toBe(true));
  });

  it('stable: a growing town keeps every street it has, and no street gets smaller', () => {
    for (const { sizes, seed } of TOWNS) for (let k = 1; k < sizes.length; k++) for (const side of ['e', 's'] as const)
      for (let i = 0; i < W * W; i++) if (sizes[k][side][i] < sizes[k - 1][side][i]) expect.fail(`town ${seed} lost a street from radius ${RADII[k - 1]} to ${RADII[k]}`);
  });
});

describe('the main street follows the land', () => {
  const slope = (f: (x: number, y: number) => number) => {
    const m = new TileMap(32, 32);
    for (let i = 0; i < m.n; i++) m.elev[i] = f(m.xOf(i), m.yOf(i));
    return m;
  };
  it('runs north to south beside water to the east or west, and west to east beside water to the north or south', () => {
    expect(mainAxis(slope((x) => (x > 18 ? -0.3 : 0.2)), 16, 16, 7)).toBe(1);
    expect(mainAxis(slope((x) => (x < 13 ? -0.3 : 0.2)), 16, 16, 7)).toBe(1);
    expect(mainAxis(slope((_, y) => (y > 18 ? -0.3 : 0.2)), 16, 16, 7)).toBe(0);
    expect(mainAxis(slope((_, y) => (y < 13 ? -0.3 : 0.2)), 16, 16, 7)).toBe(0);
  });
  it('on flat land the seed decides, and a town at the corner of the map works', () => {
    const flat = slope(() => 0.2);
    expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((seed) => mainAxis(flat, 16, 16, seed))).size).toBe(2);
    expect([0, 1]).toContain(mainAxis(flat, 0, 0, 3));
  });
});

describe('townSpot: a tile and its place in town', () => {
  const town = (radius: number, id = 1, civId = 1) => {
    const sim = makeSim('town-spot'), m = sim.w.map;
    m.settle.fill(0);
    sim.w.settlements.clear();
    sim.w.settlements.set(id, { id, civId, x: 30, y: 30, radius } as never);
    for (let i = 0; i < m.n; i++) if (Math.hypot(m.xOf(i) - 30, m.yOf(i) - 30) <= radius) m.settle[i] = id;
    return sim;
  };
  it('gives the plan of the tile\'s own town and its nation\'s tier, and nothing on land without a town', () => {
    const sim = town(8), m = sim.w.map, hall = townSpot(sim, m.idx(30, 30))!;
    expect(hall.zone).toBe(0);
    expect(hall.tier).toBe(eraToTier(sim.w.civs.get(1)!.era));
    expect(townSpot(sim, m.idx(30, 23))!.zone).toBe(2);
    expect(townSpot(sim, m.idx(2, 2))).toBeNull();
    const lines = new Set<Line>();
    for (let i = 0; i < m.n; i++) { const t = townSpot(sim, i); if (t) { lines.add(t.e); lines.add(t.s); } }
    expect([...lines].sort()).toEqual([0, 1, 2, 3]);
  });
  it('a new owner keeps the streets; another town at the same place has its own', () => {
    const read = (sim: ReturnType<typeof makeSim>) => Array.from({ length: sim.w.map.n }, (_, i) => { const t = townSpot(sim, i); return t ? `${t.e}${t.s}${t.zone}` : '-'; }).join('');
    const sim = town(8), before = read(sim), s = sim.w.settlements.get(1)!;
    s.civId = 2;
    expect(read(sim)).toBe(before);
    expect(read(town(8, 9))).not.toBe(before);
  });
  it('a small change of radius changes nothing; growth adds streets', () => {
    const sim = town(8), m = sim.w.map, s = sim.w.settlements.get(1)!;
    const count = () => { let n = 0; for (let i = 0; i < m.n; i++) { const t = townSpot(sim, i); if (t) n += (t.e ? 1 : 0) + (t.s ? 1 : 0); } return n; };
    const before = count();
    s.radius = 8.1;
    expect(count()).toBe(before);
    m.settle.fill(1);
    const wide = count();
    s.radius = 12;
    expect(count()).toBeGreaterThan(wide);
  });
  it('draws nothing from the simulation\'s random numbers', () => {
    const sim = town(8), before = JSON.stringify(sim.rng);
    for (let i = 0; i < sim.w.map.n; i++) townSpot(sim, i);
    expect(JSON.stringify(sim.rng)).toBe(before);
  });
});
