/**
 * Town plan, task 6: country roads use the same tile edges as town streets, so a road runs into a town's streets instead of
 * ending at a house, and a road that steps diagonally stays in one piece. Render-only.
 */
import { describe, it, expect } from 'vitest';
import { streetsOn, blockContext, composeBlock } from '../../src/rendering/cityBlocks';
import { networkOps } from '../../src/rendering/networks';
import { hash3 } from '../../src/core/rng';
import { B } from '../../src/civilizations/buildingTypes';
import { BLDF, INFRA, type TileMap } from '../../src/world/tilemap';
import { T } from '../../src/world/terrain';
import type { Sim } from '../../src/sim/context';
import type { Settlement } from '../../src/sim/types';
import { makeSim } from '../helpers';

/** Flat, empty grass without roads. */
function land(): { sim: Sim; m: TileMap } {
  const sim = makeSim('streets', 64), m = sim.w.map;
  sim.w.settlements.clear();
  for (const a of [m.settle, m.bld, m.bldFlags, m.owner, m.infra, m.hazard]) a.fill(0);
  m.terrain.fill(T.GRASS); m.elev.fill(0.5);
  return { sim, m };
}
const cls = (sim: Sim, x: number, y: number, k: 'e' | 's') => streetsOn(sim, sim.w.map.idx(x, y))?.[k] ?? 0;
function edges(sim: Sim): [string, string][] { // corner (x, y) is the south-east one of tile (x, y)
  const out: [string, string][] = [];
  for (let y = 1; y < 63; y++) for (let x = 1; x < 63; x++) {
    if (cls(sim, x, y, 'e')) out.push([`${x},${y - 1}`, `${x},${y}`]);
    if (cls(sim, x, y, 's')) out.push([`${x - 1},${y}`, `${x},${y}`]);
  }
  return out;
}
function reached(all: [string, string][], from: string): Set<string> {
  const next = new Map<string, string[]>();
  for (const [a, b] of all) { next.set(a, [...(next.get(a) ?? []), b]); next.set(b, [...(next.get(b) ?? []), a]); }
  const seen = new Set([from]), todo = [from];
  while (todo.length) for (const b of next.get(todo.pop()!) ?? []) if (!seen.has(b)) { seen.add(b); todo.push(b); }
  return seen;
}
/** A road of `n` tiles that wanders from (x, y), straight and diagonal, never touching itself except step to step. */
function wander(m: TileMap, seed: number, x: number, y: number, n: number): [number, number][] {
  const path: [number, number][] = [[x, y]];
  for (let k = 0; k < n; k++) {
    const d = hash3(seed, k, 3) % 3;
    x += d === 1 ? 0 : 1; y += d === 0 ? 0 : hash3(seed, 9, 9) & 1 ? 1 : -1;
    path.push([x, y]);
  }
  for (const [a, b] of path) m.setRoad(m.idx(a, b), 2);
  return path;
}

describe('country roads', () => {
  it('stay in one piece on straight and diagonal steps, with no stubs into the land beside them', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { sim, m } = land();
      const path = wander(m, seed, 12, 32, 24), all = edges(sim);
      const net = reached(all, `${path[0][0]},${path[0][1]}`);
      for (const [x, y] of path) expect(net.has(`${x},${y}`), `road ${seed} at ${x},${y}`).toBe(true);
      const steps = path.slice(1).reduce((s, [x, y], k) => s + Math.abs(x - path[k][0]) + Math.abs(y - path[k][1]), 0);
      expect(all.length, `road ${seed}`).toBe(steps); // one edge for a straight step, two for a diagonal one
      expect(networkOps(m, path[3][0], path[3][1], [])).toEqual([]); // the old lines through the tile's middle are gone
    }
  });

  it('a field, a mine or a house beside a road grows no stub', () => {
    const { sim, m } = land();
    for (let x = 20; x < 30; x++) m.setRoad(m.idx(x, 32), 3);
    const before = edges(sim).length;
    for (const b of [B.FARM, B.MINE, B.LUMBER]) { for (let x = 20; x < 30; x++) { m.bld[m.idx(x, 31)] = b; m.bld[m.idx(x, 33)] = b; } expect(edges(sim).length).toBe(before); }
  });

  it('a diagonal step goes round the water, and no road lies on a water tile', () => {
    for (const [wx, wy] of [[31, 30], [30, 31]]) {
      const { sim, m } = land();
      m.setRoad(m.idx(30, 30), 1); m.setRoad(m.idx(31, 31), 1);
      m.terrain[m.idx(wx, wy)] = T.OCEAN;
      expect(streetsOn(sim, m.idx(wx, wy))).toBeNull();
      expect(reached(edges(sim), '30,30').has('31,31'), `water at ${wx},${wy}`).toBe(true);
    }
  });

  it('a road that comes into a town is a street there: it reaches the main crossing, and the blocks make room for it', () => {
    let onBlocks = 0;
    for (let id = 1; id <= 25; id++) {
      const { sim, m } = land(), r = 7;
      const civ = [...sim.w.civs.values()][0];
      sim.w.settlements.set(id, { id, x: 40, y: 32, radius: r, civId: civ?.id ?? 0, pop: 5000, bld: [] } as unknown as Settlement);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (Math.hypot(x - 40, y - 32) <= r) { const i = m.idx(x, y); m.settle[i] = id; m.bld[i] = B.HOUSE; m.bldFlags[i] = 3; }
      const path: [number, number][] = [];
      for (let k = 0; k <= 26; k++) path.push([14 + k, 32 + (k < 20 ? ((k * id) >> 3) % 4 : 0)]);
      for (let k = 1; k <= 26; k++) for (let y = Math.min(path[k - 1][1], path[k][1]); y <= Math.max(path[k - 1][1], path[k][1]); y++) path.push([path[k][0], y]);
      for (const [x, y] of path) m.setRoad(m.idx(x, y), 2);
      const net = reached(edges(sim), '14,32');
      expect(net.has('40,32') , `town ${id}`).toBe(true);
      expect(['40,32', '39,32', '40,31', '39,31'].some((c) => net.has(c))).toBe(true);
      for (let x = 35; x <= 40; x++) {
        const i = m.idx(x, 32), p = composeBlock(blockContext(sim, i)!);
        if (!m.roadTier(m.idx(x - 1, 32))) continue;
        expect(cls(sim, x, 32, 's')).toBeGreaterThanOrEqual(2);
        expect(p.streets.some((s) => s.axis === 'h')).toBe(true); onBlocks++;
      }
    }
    expect(onBlocks).toBeGreaterThan(50);
  });

  it('no road runs under a 2 × 2 landmark: it goes round', () => {
    const { sim, m } = land();
    sim.w.settlements.set(5, { id: 5, x: 32, y: 32, radius: 8, civId: 0, pop: 5000, bld: [] } as unknown as Settlement);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (Math.hypot(x - 32, y - 32) <= 8) m.settle[m.idx(x, y)] = 5;
    for (let x = 20; x < 45; x++) m.setRoad(m.idx(x, 34), 2);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = m.idx(34 + dx, 34 + dy); m.bld[i] = B.ARENA; m.bldFlags[i] = 3 | (dx || dy ? BLDF.PART : 0); }
    expect([cls(sim, 34, 34, 's'), cls(sim, 35, 34, 's')]).toEqual([0, 0]);
    expect(reached(edges(sim), '21,34').has('44,34')).toBe(true);
  });

  it('a railway keeps its line on diagonal steps', () => {
    const { m } = land();
    m.setRail(m.idx(30, 30), 1); m.setRail(m.idx(31, 31), 1); m.setRail(m.idx(32, 31), 1);
    const far = (x: number, y: number) => networkOps(m, x, y, []).flatMap((o) => (o.line ? [`${o.x1},${o.y1}`] : []));
    expect(far(30, 30)).toEqual(['8,8']);
    expect(far(31, 31).sort()).toEqual(['0,0', '8,4']);
    expect(far(32, 31)).toEqual(['0,4']); // the corner is joined by the straight link already
    expect(INFRA.RAIL_MASK).toBeGreaterThan(0);
  });
});
