/**
 * Town plan, task 5: the streets between the buildings. Main streets run on over a town's open land and go round 2 × 2 landmarks,
 * and the medium layer draws the same main and side streets as the close one. Render-only.
 */
import { describe, it, expect } from 'vitest';
import { townSpot, type Line } from '../../src/rendering/townPlan';
import { streetsOn, blockContext, composeBlock, lawnOf, streetFor, streetColor } from '../../src/rendering/cityBlocks';
import { TerrainLayer } from '../../src/rendering/terrainLayer';
import { planChunk, planSignature } from '../../src/rendering/closeLayer';
import type { Atlas } from '../../src/rendering/atlas';
import { B } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { BLDF, type TileMap } from '../../src/world/tilemap';
import { T } from '../../src/world/terrain';
import type { Sim } from '../../src/sim/context';
import type { Settlement } from '../../src/sim/types';
import { makeSim } from '../helpers';

/** Flat grass with one town of radius r at (32, 32), its whole circle full of houses. */
function town(id: number, r = 8, era = 6): { sim: Sim; m: TileMap; s: Settlement } {
  const sim = makeSim('streets', 64), m = sim.w.map;
  sim.w.settlements.clear(); m.settle.fill(0); m.bld.fill(0); m.bldFlags.fill(0); m.owner.fill(0);
  m.terrain.fill(T.GRASS); m.elev.fill(0.5);
  const civ = [...sim.w.civs.values()][0];
  if (civ) civ.era = era;
  const s = { id, x: 32, y: 32, radius: r, civId: civ?.id ?? 0, pop: 5000, bld: [] } as unknown as Settlement;
  sim.w.settlements.set(id, s);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (Math.hypot(x - 32, y - 32) <= r) { const i = m.idx(x, y); m.settle[i] = id; m.bld[i] = B.HOUSE; m.bldFlags[i] = 3; }
  return { sim, m, s };
}
const landmark = (m: TileMap, x: number, y: number) => { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = m.idx(x + dx, y + dy); m.bld[i] = B.ARENA; m.bldFlags[i] = 3 | (dx || dy ? BLDF.PART : 0); } };
type Edge = 'e' | 's';
const cls = (sim: Sim, m: TileMap, x: number, y: number, k: Edge): Line => streetsOn(sim, m.idx(x, y))?.[k] ?? 0;
/** Corners reached from the town's main crossing over streets of at least `min` (corner (x, y) is the south-east one of a tile). */
function reached(sim: Sim, m: TileMap, from: [number, number], min: number): Set<string> {
  const seen = new Set<string>(), todo = [from];
  while (todo.length) {
    const [x, y] = todo.pop()!, k = `${x},${y}`;
    if (seen.has(k) || x < 1 || y < 1 || x > 62 || y > 62) continue;
    seen.add(k);
    if (cls(sim, m, x, y, 'e') >= min) todo.push([x, y - 1]);
    if (cls(sim, m, x, y + 1, 'e') >= min) todo.push([x, y + 1]);
    if (cls(sim, m, x, y, 's') >= min) todo.push([x - 1, y]);
    if (cls(sim, m, x + 1, y, 's') >= min) todo.push([x + 1, y]);
  }
  return seen;
}

describe('streets between the buildings', () => {
  it('the arena is a 2 × 2 landmark', () => expect(BUILDINGS[B.ARENA].footprint).toBe(2));

  it('a main street is unbroken across farms and empty land; a lesser street needs a block on one of its sides; a shore keeps its main and side streets', () => {
    for (let id = 1; id <= 12; id++) {
      const { sim, m } = town(id);
      const plan = (i: number) => townSpot(sim, i)!;
      let mains = 0;
      for (let y = 25; y < 40; y++) for (let x = 25; x < 40; x++) {
        const i = m.idx(x, y);
        if (!m.settle[i]) continue;
        const p = plan(i);
        for (const b of [0, B.FARM]) {
          const across = [m.idx(x + 1, y), m.idx(x, y + 1)];
          m.bld[i] = b;
          // houses across the street keep it; between two open tiles only a main street runs
          for (const [q, k] of (['e', 's'] as Edge[]).entries()) {
            expect(cls(sim, m, x, y, k)).toBe(m.bld[across[q]] ? p[k] : p[k] === 3 ? 3 : 0);
            const was = m.bld[across[q]];
            m.bld[across[q]] = b;
            expect(cls(sim, m, x, y, k)).toBe(p[k] === 3 ? 3 : 0);
            m.bld[across[q]] = was;
            if (p[k] === 3) mains++;
          }
        }
        m.bld[i] = B.HOUSE;
        expect([cls(sim, m, x, y, 'e'), cls(sim, m, x, y, 's')]).toEqual([p.e, p.s]);
        const j = m.idx(x + 1, y), was = m.terrain[j];
        m.terrain[j] = T.OCEAN;
        expect(cls(sim, m, x, y, 'e'), 'along water').toBe(p.e >= 2 ? p.e : 0);
        expect(streetsOn(sim, j), 'on water').toBeNull();
        m.terrain[j] = was;
      }
      expect(mains).toBeGreaterThan(10);
    }
  });

  it('a landmark on a street sends it round: nothing runs under the building, and every main street still leads on', () => {
    let blocked = 0;
    for (let id = 1; id <= 30; id++) {
      const { sim, m } = town(id);
      const edges: [number, number, Edge][] = [];
      for (let y = 24; y < 41; y++) for (let x = 24; x < 41; x++) for (const k of ['e', 's'] as Edge[]) if (cls(sim, m, x, y, k) === 3) edges.push([x, y, k]);
      edges.sort((p, q) => Math.hypot(p[0] - 32, p[1] - 32) - Math.hypot(q[0] - 32, q[1] - 32)); // the main crossing first
      const before = reached(sim, m, [edges[0][0], edges[0][1]], 2); // a bend outside the town's land can cut off a piece at its rim
      for (const [lx, ly] of [[33, 32], [31, 33], [30, 30], [33, 35], [28, 32], [32, 27]]) {
        landmark(m, lx, ly);
        expect([cls(sim, m, lx, ly, 'e'), cls(sim, m, lx, ly + 1, 'e'), cls(sim, m, lx, ly, 's'), cls(sim, m, lx + 1, ly, 's')], 'under the building').toEqual([0, 0, 0, 0]);
        const left = edges.filter(([x, y, k]) => before.has(`${x},${y}`) && cls(sim, m, x, y, k) > 0);
        if (edges.some(([x, y, k]) => cls(sim, m, x, y, k) === 0)) {
          blocked++;
          const net = reached(sim, m, [left[0][0], left[0][1]], 2);
          for (const [x, y, k] of left) expect(net.has(`${x},${y}`) && net.has(k === 'e' ? `${x},${y - 1}` : `${x - 1},${y}`), `town ${id}, landmark ${lx},${ly}: main street at ${x},${y},${k}`).toBe(true);
        }
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { m.bld[m.idx(lx + dx, ly + dy)] = B.HOUSE; m.bldFlags[m.idx(lx + dx, ly + dy)] = 3; }
      }
    }
    expect(blocked).toBeGreaterThan(20);
  });

  it('an arena stands in a public garden: a lawn on each of its four tiles, clear of the streets and of the building; an airport is paved', () => {
    for (let id = 1; id <= 20; id++) {
      const { sim, m } = town(id);
      landmark(m, 33, 32);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const i = m.idx(33 + dx, 32 + dy), l = lawnOf(sim, i)!, st = streetsOn(sim, i)!;
        const we = st.e ? streetFor(st.tier, st.e).w : 0, ws = st.s ? streetFor(st.tier, st.s).w : 0;
        expect(l.w * l.h).toBeGreaterThan(80);
        expect(l.x >= 3 && l.y >= 3 && l.x + l.w <= 32 - we && l.y + l.h <= 32 - ws).toBe(true);
        if (dy) expect(dx ? l.x : 32 - l.x - l.w).toBe(13); // the forecourt: 26 px of paving round the building's 20
        m.bld[i] = B.AIRPORT;
        expect(lawnOf(sim, i)).toBeNull();
        m.bld[i] = B.ARENA;
      }
    }
  });

  it('two towns that touch never put two streets on one edge', () => {
    const { sim, m, s } = town(1, 6);
    sim.w.settlements.set(2, { ...s, id: 2, x: 42 } as Settlement);
    for (let y = 26; y < 39; y++) for (let x = 37; x < 48; x++) { const i = m.idx(x, y); if (Math.hypot(x - 42, y - 32) <= 6 && !m.settle[i]) { m.settle[i] = 2; m.bld[i] = B.HOUSE; } }
    // an edge has one owner: the tile west or north of it. Each tile follows its own town.
    for (let y = 26; y < 39; y++) for (let x = 26; x < 48; x++) {
      const i = m.idx(x, y);
      if (!m.settle[i]) { expect(streetsOn(sim, i)).toBeNull(); continue; }
      const p = composeBlock(blockContext(sim, i)!);
      expect(p.streets.every((q) => q.x + q.w === 32 || q.y + q.h === 32)).toBe(true);
    }
  });

  it('the medium layer draws the main and side streets of the close one, on the same edges and in the same colour', () => {
    const { sim, m } = town(3);
    for (let x = 30; x < 36; x++) m.bld[m.idx(x, 35)] = B.FARM;
    landmark(m, 34, 30);
    const fills: { x: number; y: number; w: number; h: number; c: string }[] = [];
    let fill = '';
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, p) => (p === 'createImageData' ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : p === 'fillRect' ? (x: number, y: number, w: number, h: number) => fills.push({ x, y, w, h, c: fill }) : () => undefined),
      set: (_t, p, v) => { if (p === 'fillStyle') fill = String(v); return true; },
    });
    const g = globalThis as unknown as { document?: unknown }, saved = g.document;
    g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
    try {
      const layer = new TerrainLayer(sim, { get: () => undefined, draw: () => undefined, buildingId: () => undefined } as unknown as Atlas, {});
      const cx = Math.ceil(m.w / 16), PAD = 8 * 16;
      let drawn = 0;
      for (const [kx, ky] of [[1, 1], [2, 1], [1, 2], [2, 2]]) {
        fills.length = 0;
        layer.refresh([ky * cx + kx], 1);
        const rows = fills.filter((f) => (f.w === 8 && f.h < 3) || (f.h === 8 && f.w < 3));
        const pad = Math.min(...fills.filter((f) => f.w === 8 && f.h === 8).map((f) => f.y));
        expect(pad).toBeLessThan(PAD);
        for (let y = ky * 16; y < ky * 16 + 16; y++) for (let x = kx * 16; x < kx * 16 + 16; x++) for (const k of ['e', 's'] as Edge[]) {
          const l = cls(sim, m, x, y, k), px = (x - kx * 16) * 8, py = (y - ky * 16) * 8 + pad;
          const hit = rows.find((f) => (k === 'e' ? f.h === 8 && f.x + f.w === px + 8 && f.y === py : f.w === 8 && f.y + f.h === py + 8 && f.x === px));
          expect(!!hit, `tile ${x},${y} ${k} class ${l}`).toBe(l >= 2);
          if (!hit) continue;
          drawn++;
          expect(k === 'e' ? hit.w : hit.h).toBe(l === 3 ? 2 : 1);
          expect(hit.c).toBe(streetColor(streetFor(townSpot(sim, m.idx(x, y))!.tier, l as 2 | 3).surface));
        }
      }
      expect(drawn).toBeGreaterThan(40);
      // a town that grows a whole step is drawn again; one that grows a little is not
      const s = sim.w.settlements.get(3)!;
      layer.dirty.fill(0);
      s.radius = 8.2; layer.refresh([], 1);
      expect(layer.dirty.some(Boolean)).toBe(false);
      s.radius = 9; layer.refresh([], 1);
      expect(layer.dirty[2 * cx + 2]).toBe(1);
    } finally { g.document = saved; }
  });

  it('a street over open land enters the close chunk\'s signature, and nothing grows on it', () => {
    const { sim, m } = town(3);
    m.bld.fill(0); m.fert.fill(1); sim.vegShown.fill(4);
    let on = 0;
    for (let k = 0; k < 64; k++) for (const e of planChunk(sim, k)) {
      const st = streetsOn(sim, e.i);
      if (!st || !(st.e || st.s)) continue;
      on++;
      const w = streetFor(st.tier, 3).w;
      for (const d of e.decor) expect((st.e && d.x >= 32 - w) || (st.s && d.y >= 32 - w), `${d.id} at ${d.x},${d.y}`).toBeFalsy();
    }
    expect(on).toBeGreaterThan(10);
    const k = 4 * 8 + 4, before = planSignature(planChunk(sim, k));
    sim.w.settlements.get(3)!.radius = 2;
    expect(planSignature(planChunk(sim, k))).not.toBe(before);
  });
});
