/**
 * Rivers (owner, 2026-12-24: "Fix rivers first"): water that winds from its source to the sea, wider as it grows, the same
 * course at both zooms, with nothing standing in it. Render-only: the course is the simulation's (river and flow).
 */
import { describe, it, expect } from 'vitest';
import { paintRivers, riverMask, riverSig } from '../../src/rendering/rivers';
import { RAMPS } from '../../src/rendering/art/palette';
import { BlockPlans } from '../../src/rendering/cityLayer';
import { planChunk, planSignature } from '../../src/rendering/closeLayer';
import { workShift } from '../../src/rendering/fields';
import { blockContext, composeBlock, keepOffRiver } from '../../src/rendering/cityBlocks';
import { B } from '../../src/civilizations/buildingTypes';
import { DX8, DY8 } from '../../src/core/math';
import { T } from '../../src/world/terrain';
import type { Sim } from '../../src/sim/context';
import type { TileMap } from '../../src/world/tilemap';
import { makeSim } from '../helpers';

const PX = 32;
/** Flat grass, sea from column 40 on, and a river along `path` (E = 0, clockwise) from (x, y), its flow from `from` to `to`. */
function world(path: readonly number[], x: number, y: number, from = 8, to = 60): Sim {
  const sim = makeSim('rivers', 64), m = sim.w.map;
  m.terrain.fill(T.GRASS); m.elev.fill(0.2); m.river.fill(0); m.flow.fill(-1); m.bld.fill(0); m.infra.fill(0); m.settle.fill(0); m.veg.fill(0); m.hazard.fill(0);
  for (let i = 0; i < m.n; i++) if (m.xOf(i) >= 40) { m.terrain[i] = T.OCEAN; m.elev[i] = -0.3; }
  path.forEach((d, n) => {
    const i = m.idx(x, y);
    m.river[i] = Math.round(from + ((to - from) * n) / Math.max(1, path.length - 1)); m.flow[i] = d;
    x += DX8[d]; y += DY8[d];
  });
  return sim;
}
const east = (n: number): number[] => Array.from({ length: n }, () => 0);
/** The water of the tiles x0..x0+nx-1, y0..y0+ny-1 put together tile by tile. */
function water(m: TileMap, x0: number, y0: number, nx: number, ny: number): { w: number; h: number; at: Uint8Array } {
  const w = nx * PX, h = ny * PX, at = new Uint8Array(w * h);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const mask = riverMask(m, m.idx(x0 + x, y0 + y));
    if (mask) for (let k = 0; k < PX * PX; k++) at[(y * PX + (k >> 5)) * w + x * PX + (k & 31)] = mask[k];
  }
  return { w, h, at };
}
/** Pieces of water that hang together (corners count). */
function pieces({ w, h, at }: { w: number; h: number; at: Uint8Array }): number {
  const seen = new Uint8Array(at.length);
  let n = 0;
  for (let s = 0; s < at.length; s++) {
    if (!at[s] || seen[s]) continue;
    n++;
    const todo = [s]; seen[s] = 1;
    while (todo.length) {
      const k = todo.pop()!, a = k % w, b = (k - a) / w;
      for (let d = 0; d < 8; d++) {
        const c = a + DX8[d], e = b + DY8[d], j = e * w + c;
        if (c >= 0 && e >= 0 && c < w && e < h && at[j] && !seen[j]) { seen[j] = 1; todo.push(j); }
      }
    }
  }
  return n;
}
/** Height of the water in each pixel column of an eastward river. */
const widths = ({ w, h, at }: { w: number; h: number; at: Uint8Array }): number[] => Array.from({ length: w }, (_, a) => { let n = 0; for (let b = 0; b < h; b++) n += at[b * w + a]; return n; });
const tops = ({ w, h, at }: { w: number; h: number; at: Uint8Array }): number[] => Array.from({ length: w }, (_, a) => { for (let b = 0; b < h; b++) if (at[b * w + a]) return b; return -1; });
const mean = (v: number[]): number => v.reduce((p, c) => p + c, 0) / v.length;

const WINDING = [0, 0, 1, 1, 2, 1, 0, 0, 7, 7, 0, 1, 0, 0, 7, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0]; // across several map pieces of 8 tiles, straight and diagonal

describe('rivers', () => {
  it('runs in one piece from the source into the sea, across tile and map-piece borders', () => {
    const m = world(WINDING, 15, 20).w.map;
    expect(pieces(water(m, 12, 14, 32, 16))).toBe(1);
  });

  it('winds: a course straight across the map is not a bar', () => {
    for (let y = 10; y < 50; y += 5) {
      const top = tops(water(world(east(20), 20, y).w.map, 21, y - 2, 18, 5));
      expect(Math.max(...top) - Math.min(...top), `row ${y}`).toBeGreaterThanOrEqual(8);
      let run = 1, longest = 1;
      for (let a = 1; a < top.length; a++) { run = top[a] === top[a - 1] ? run + 1 : 1; longest = Math.max(longest, run); }
      expect(longest, `row ${y}`).toBeLessThan(64); // the old bars held one height for all 18 tiles (576 px)
      for (let a = 1; a < top.length; a++) expect(Math.abs(top[a] - top[a - 1]), `row ${y}, column ${a}`).toBeLessThanOrEqual(3); // no steps where tiles meet
    }
  });

  it('starts as a thread, and is wider the more water it carries', () => {
    const brook = widths(water(world(east(20), 20, 20, 8, 8).w.map, 20, 18, 18, 5));
    const start = brook.findIndex((n) => n > 0);
    expect(brook[start + 1]).toBeLessThan(mean(brook.slice(64)));
    const wide = [8, 24, 90].map((v) => mean(widths(water(world(east(20), 20, 20, v, v).w.map, 24, 18, 12, 5))));
    expect(wide[1]).toBeGreaterThan(wide[0] + 1.5);
    expect(wide[2]).toBeGreaterThan(wide[1] + 1.5);
    expect(wide[0]).toBeGreaterThanOrEqual(3);
    expect(wide[2]).toBeLessThan(15);
  });

  it('two rivers join into one', () => {
    const sim = world(east(20), 20, 20, 16, 40), m = sim.w.map;
    for (let k = 0; k < 6; k++) { const i = m.idx(24 + k, 14 + k); m.river[i] = 12; m.flow[i] = 1; } // comes down from the north-west into (30, 20)
    expect(pieces(water(m, 18, 12, 24, 12))).toBe(1);
  });

  it('runs out into the sea: no foam or shore band is left across the mouth', () => {
    const m = world(east(20), 20, 20).w.map, mask = riverMask(m, m.idx(40, 20))!;
    let reach = 0;
    for (let a = 0; a < PX; a++) for (let b = 0; b < PX; b++) if (mask[b * PX + a]) reach = Math.max(reach, a);
    expect(reach).toBeGreaterThanOrEqual(5); // the foam and the shore band are five pixels deep
    const data = new Uint8ClampedArray(PX * PX * 4).fill(255); // white, like the foam
    paintRivers(data, PX, m, 40, 20, 1, 1, 1);
    for (let k = 0; k < PX * PX; k++) if (mask[k]) expect(data[k * 4], `pixel ${k & 31},${k >> 5}`).toBeLessThan(200);
  });

  it('a tile no river touches keeps its pixels; one beside a bend gets its share', () => {
    const m = world(WINDING, 15, 20).w.map, far = m.idx(5, 40);
    expect(riverSig(m, far)).toBe(0);
    expect(riverMask(m, far)).toBeNull();
    const data = new Uint8ClampedArray(PX * PX * 4).fill(9);
    expect(paintRivers(data, PX, m, 5, 40, 1, 1, 1)).toBe(false);
    expect(data.every((v) => v === 9)).toBe(true);
    const whole = new Uint8ClampedArray(PX * PX * 16 * 4);
    paintRivers(whole, PX * 4, m, 16, 19, 4, 4, 1);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { // painted tile by tile it is the same picture: no seam between map pieces
      const one = new Uint8ClampedArray(PX * PX * 4);
      paintRivers(one, PX, m, 16 + x, 19 + y, 1, 1, 1);
      for (let b = 0; b < PX; b++) expect(one.subarray(b * PX * 4, (b + 1) * PX * 4)).toEqual(whole.subarray(((y * PX + b) * PX * 4 + x * PX) * 4, ((y * PX + b) * PX * 4 + (x + 1) * PX) * 4));
    }
  });

  it('has a dark edge under its north bank and a bank of darker ground', () => {
    const m = world(east(20), 20, 20, 40, 40).w.map, data = new Uint8ClampedArray(PX * PX * 4).fill(200), mask = riverMask(m, m.idx(28, 20))!;
    paintRivers(data, PX, m, 28, 20, 1, 1, 1);
    const hex = (k: number) => `#${[0, 1, 2].map((c) => data[k * 4 + c].toString(16).padStart(2, '0')).join('')}`;
    for (let a = 1; a < 31; a++) for (let b = 1; b < 32; b++) {
      const k = b * PX + a;
      if (mask[k] && !mask[k - PX]) { expect(hex(k)).toBe(RAMPS.lake[0]); expect(data[(k - PX) * 4], 'the bank').toBeLessThan(200); }
    }
  });

  it('keeps its course on the mid map, in one piece', () => {
    const m = world(WINDING, 15, 20).w.map, close = water(m, 8, 8, 32, 32), W = 32 * 8;
    const data = new Uint8ClampedArray(W * W * 4);
    expect(paintRivers(data, W, m, 8, 8, 32, 32, 4)).toBe(true);
    const at = Uint8Array.from({ length: W * W }, (_, k) => (data[k * 4 + 3] ? 1 : 0));
    expect(pieces({ w: W, h: W, at })).toBe(1);
    let off = 0, n = 0;
    for (let k = 0; k < at.length; k++) if (at[k]) {
      n++;
      const a = (k % W) * 4, b = Math.floor(k / W) * 4;
      let near = false;
      for (let y = Math.max(0, b - 1); y < Math.min(close.h, b + 5); y++) for (let x = Math.max(0, a - 1); x < Math.min(close.w, a + 5); x++) if (close.at[y * close.w + x]) near = true;
      if (!near) off++;
    }
    expect(n).toBeGreaterThan(200);
    expect(off).toBe(0);
  });

  it('is drawn again when the water changes, also two tiles upstream', () => {
    const sim = world(WINDING, 15, 20), m = sim.w.map, i = m.idx(19, 22), before = riverSig(m, i), chunk = () => planSignature(planChunk(sim, 2 * 8 + 2)), was = chunk();
    expect(m.river[i]).toBeGreaterThan(0);
    m.river[m.idx(17, 20)] += 30;
    expect(riverSig(m, i)).not.toBe(before);
    expect(chunk()).not.toBe(was);
    m.river[m.idx(17, 20)] -= 30;
    expect(chunk()).toBe(was);
    m.flow[m.idx(18, 21)] = 2;
    expect(chunk()).not.toBe(was);
  });
});

describe('nothing stands in a river', () => {
  it('a block always keeps a building: the driest plot stays when the river takes them all', () => {
    const lot = (x: number, w: number) => ({ x, y: 4, w, h: 10, kind: 'house', sprite: 'lot.house.a.0', yard: 'garden' }) as const;
    const plan = { ground: '#000000', streets: [], edges: [], lots: [lot(2, 12), lot(16, 12)], features: [], trees: [], dressing: [] };
    const wet = new Uint8Array(PX * PX);
    for (let y = 0; y < PX; y++) for (let x = 5; x < 20; x++) wet[y * PX + x] = 1; // 9 of 12 columns of the first plot, 4 of the second
    keepOffRiver(plan, wet);
    expect(plan.lots).toEqual([lot(16, 12)]);
  });


  it('no plant and no tree', () => {
    const sim = world(WINDING, 15, 20), m = sim.w.map;
    m.terrain.forEach((t, i) => { if (t === T.GRASS) m.terrain[i] = T.FOREST; });
    sim.vegShown.fill(4);
    let wet = 0, dry = 0;
    for (let k = 0; k < 64; k++) for (const e of planChunk(sim, k)) {
      const mask = riverMask(m, e.i);
      if (mask) for (const d of e.decor) { if (mask[Math.min(31, Math.max(0, d.y)) * PX + Math.min(31, Math.max(0, d.x))]) wet++; else dry++; }
    }
    expect(dry).toBeGreaterThan(40);
    expect(wet).toBe(0);
  });

  it('a pasture or a farmstead stands beside the water where its tile has room', () => {
    const m = world(WINDING, 15, 20).w.map;
    const mines: number[] = [], pastures: number[] = [];
    for (const b of [B.MINE, B.PASTURE]) for (let i = 0; i < m.n; i++) {
      const mask = m.river[i] ? riverMask(m, i) : null;
      if (!mask) continue;
      m.bld[i] = b;
      const at = workShift(m, i, false), [w, h] = b === B.MINE ? [14, 16] : [24, 13];
      const wet = (sx: number, sy: number) => { let n = 0; for (let y = 32 + sy - h; y < 32 + sy; y++) for (let x = 16 + sx - w / 2; x < 16 + sx + w / 2; x++) n += mask[y * PX + x]; return n; };
      for (const sx of [-1, 1]) for (const y of [0, h + 2 - PX]) expect(wet(at.x, at.y), `tile ${i}`).toBeLessThanOrEqual(wet(sx * ((PX - w) / 2 - 1), y));
      (b === B.MINE ? mines : pastures).push(wet(at.x, at.y) / (w * h));
    }
    for (const v of [mines, pastures]) { expect(mean(v)).toBeLessThan(0.1); expect(Math.max(...v)).toBeLessThan(0.3); } // share of the works' ground that is river
  });

  it('no house, garden or street tree; the main building of a tile stays', () => {
    const sim = world(east(20), 20, 20, 30, 60), m = sim.w.map;
    sim.w.settlements.clear();
    sim.w.settlements.set(1, { id: 1, civId: 1, x: 30, y: 20, radius: 9, pop: 20000, bld: [] } as never);
    let cut = 0, all = 0;
    for (const b of [B.HOUSE, B.SCHOOL]) {
      for (let x = 22; x < 38; x++) for (let y = 19; y <= 21; y++) { const i = m.idx(x, y); m.bld[i] = b; m.settle[i] = 1; m.owner[i] = 1; m.bldFlags[i] = 3; }
      const plans = new BlockPlans();
      for (let x = 22; x < 38; x++) {
        const i = m.idx(x, 20), plan = plans.at(sim, i)!, mask = riverMask(m, i)!, raw = composeBlock(blockContext(sim, i)!);
        const wet = (r: { x: number; y: number; w: number; h: number }) => { let n = 0; for (let y = r.y; y < r.y + r.h; y++) for (let a = r.x; a < r.x + r.w; a++) n += mask[y * PX + a]; return n / (r.w * r.h); };
        if (plan.lots.length > 1) for (const l of plan.lots) if (!l.mapSprite) expect(wet(l), `lot at ${x}`).toBeLessThanOrEqual(0.2);
        for (const f of plan.features) expect(wet(f), `ground at ${x}`).toBe(0);
        for (const t of plan.trees) expect(mask[Math.min(31, t.y) * PX + Math.min(31, t.x)], `tree at ${x}`).toBe(0);
        expect(plan.lots.filter((l) => l.mapSprite).length).toBe(raw.lots.filter((l) => l.mapSprite).length);
        all += raw.lots.length; cut += raw.lots.length - plan.lots.length;
      }
    }
    expect(cut).toBeGreaterThan(0);
    expect(cut / all).toBeLessThan(0.6);
  });
});
