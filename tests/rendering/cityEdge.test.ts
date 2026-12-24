/** Soft city edges and greenery (owner, art review 2026-12-23): the city's ground fades into the land instead of ending in a square. */
import { describe, expect, it } from 'vitest';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { T } from '../../src/world/terrain';
import type { Sim } from '../../src/sim/context';
import type { Atlas } from '../../src/rendering/atlas';
import { BlockPainter, BlockPlans, DCHUNK } from '../../src/rendering/cityLayer';
import { BLOCK, blockContext } from '../../src/rendering/cityBlocks';
import { planChunk, planSignature } from '../../src/rendering/closeLayer';
import { NAT_DIMS } from '../../src/rendering/art/nature';

const X = 20, Y = 20;

/** A grass world with city tiles at the given places (dx, dy from the test tile, which is always a city tile). */
function town(at: readonly (readonly [number, number, number?])[] = [], own: number = B.HOUSE): Sim {
  const sim = makeSim('city-edge', 64);
  const m = sim.w.map;
  m.terrain.fill(T.GRASS);
  m.bld.fill(0);
  m.settle.fill(0);
  for (const [dx, dy, b] of [[0, 0, own] as const, ...at]) { const i = m.idx(X + dx, Y + dy); m.bld[i] = b ?? B.HOUSE; m.settle[i] = 1; }
  return sim;
}
const RING: [number, number][] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

/** Paints the test tile and records each pixel's colour (null: the land under the block still shows) and every sprite draw. */
function paint(sim: Sim) {
  const px: (string | null)[] = Array(BLOCK * BLOCK).fill(null);
  const draws: { id: string; x: number; y: number }[] = [];
  let style = '';
  const ctx = new Proxy({}, {
    get: (_, p) => p === 'fillRect'
      ? (x: number, y: number, w: number, h: number) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) if (a >= 0 && b >= 0 && a < BLOCK && b < BLOCK) px[b * BLOCK + a] = style; }
      : () => undefined,
    set: (_, p, v) => { if (p === 'fillStyle') style = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  const atlas = { get: () => undefined, has: () => false, draw: (_: unknown, id: string, x: number, y: number) => { draws.push({ id, x, y }); } } as unknown as Atlas;
  const i = sim.w.map.idx(X, Y);
  new BlockPainter(sim, atlas, () => undefined).drawTileBlock(ctx, i, 0, 0);
  return { px, draws, plan: new BlockPlans().of(sim.w.map, i, blockContext(sim, i)!) };
}
const depth = (k: number) => Math.min(k % BLOCK, BLOCK - 1 - (k % BLOCK), (k / BLOCK) | 0, BLOCK - 1 - ((k / BLOCK) | 0));
const shareOpen = (px: (string | null)[], keep: (k: number) => boolean) => { const ks = px.map((_, k) => k).filter(keep); return ks.filter((k) => px[k] === null).length / ks.length; };

describe('the city ground fades into the land', () => {
  it('a lone block shows most of the land at its rim, less further in, and none past 5 px', () => {
    const { px } = paint(town());
    expect(shareOpen(px, (k) => depth(k) === 0)).toBeGreaterThan(0.75);
    const mid = shareOpen(px, (k) => depth(k) === 2);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
    expect(shareOpen(px, (k) => depth(k) >= 5)).toBe(0);
  });
  it('a block inside the city shows no land', () => {
    expect(shareOpen(paint(town(RING)).px, () => true)).toBe(0);
  });
  it('a water side keeps its quay and does not fade', () => {
    const sim = town(RING.filter(([dx]) => dx !== 1));
    for (const dy of [-1, 0, 1]) sim.w.map.terrain[sim.w.map.idx(X + 1, Y + dy)] = T.SHALLOW;
    const { px, plan } = paint(sim);
    expect(plan.edges.some((e) => e.side === 0 && e.kind === 'quay')).toBe(true);
    expect(shareOpen(px, () => true)).toBe(0);
  });
  it('streets are never holed', () => {
    const { px, plan } = paint(town([[1, 0], [1, -1], [1, 1]]));
    expect(plan.streets.length).toBeGreaterThan(0);
    for (const s of plan.streets) for (let b = s.y; b < s.y + s.h; b++) for (let a = s.x; a < s.x + s.w; a++) expect(px[b * BLOCK + a], `street ${a},${b}`).not.toBeNull();
  });
  it('the plaza of a 2×2 building fades too', () => {
    const sim = town([], B.ARENA);
    expect(shareOpen(paint(sim).px, (k) => depth(k) === 0)).toBeGreaterThan(0.5);
  });
});

describe('two city squares with different grounds blend', () => {
  // no street runs between them: a home draws none toward a park on its east (one on its west draws its own)
  it('a home beside a park takes some of the park ground near the shared side only', () => {
    const sim = town([...RING.filter(([dx]) => dx !== 1), [1, 0, B.PARK], [1, -1, B.PARK], [1, 1, B.PARK]]);
    const m = sim.w.map;
    const park = new BlockPlans().at(sim, m.idx(X + 1, Y))!.ground;
    const { px, plan } = paint(sim);
    expect(plan.ground).not.toBe(park);
    const near = px.filter((c, k) => c === park && k % BLOCK >= BLOCK - 4).length, far = px.filter((c, k) => c === park && k % BLOCK < BLOCK - 4).length;
    expect(near).toBeGreaterThanOrEqual(12);
    expect(far).toBe(0);
  });
});

describe('greenery at the city edge', () => {
  const isGreen = (id: string) => id.startsWith('nat.');
  it('grows on blocks that face land, behind the buildings and off the streets, and never inside the city', () => {
    const { draws, plan } = paint(town([[1, 0], [1, 1], [1, -1]]));
    const greens = draws.filter((d) => isGreen(d.id));
    expect(greens.length).toBeGreaterThanOrEqual(2);
    const firstLot = draws.findIndex((d) => /^(lot|close|bld)\.(?!hedge|fence)/.test(d.id));
    expect(draws.map((d) => isGreen(d.id)).lastIndexOf(true)).toBeLessThan(firstLot);
    for (const g of greens) {
      const { w, h, ax } = NAT_DIMS[g.id];
      const x0 = g.x - ax, y0 = g.y - h + 1;
      expect(x0 >= 0 && y0 >= 0 && x0 + w <= BLOCK && y0 + h <= BLOCK, g.id).toBe(true);
      for (const s of plan.streets) expect(x0 < s.x + s.w && s.x < x0 + w && y0 < s.y + s.h && s.y < y0 + h, `${g.id} on a street`).toBe(false);
    }
    expect(paint(town(RING)).draws.filter((d) => isGreen(d.id))).toEqual([]);
  });
  it('land beside a city gets extra plants near the shared side, inside its own tile', () => {
    const chunk = (((Y / DCHUNK) | 0) * 64) / DCHUNK + ((X / DCHUNK) | 0);
    const at = (sim: Sim) => planChunk(sim, chunk).find((e) => e.x === X + 1 && e.y === Y)!.decor;
    const wild = town();
    wild.w.map.bld.fill(0);
    wild.w.map.settle.fill(0);
    const extra = at(town()).length - at(wild).length;
    expect(extra).toBeGreaterThanOrEqual(1);
    for (const d of at(town())) { const { w, ax } = NAT_DIMS[d.id]; expect(d.x - ax >= 0 && d.x - ax + w <= BLOCK, d.id).toBe(true); }
  });
});

describe('a bake never keeps an old edge', () => {
  // the test tile's chunk starts at x = 16; put the city tile on its west border so the deciding neighbour is in the next chunk
  const border = (west: number) => {
    const sim = town();
    const m = sim.w.map;
    m.bld.fill(0); m.settle.fill(0);
    m.bld[m.idx(16, Y)] = B.HOUSE; m.settle[m.idx(16, Y)] = 1;
    if (west) { m.bld[m.idx(15, Y)] = west; m.settle[m.idx(15, Y)] = 1; }
    return planSignature(planChunk(sim, ((Y / DCHUNK) | 0) * (64 / DCHUNK) + 2));
  };
  it('land turning into a park across the chunk border changes the signature', () => {
    expect(border(0)).toBe(border(0));
    expect(border(B.PARK)).not.toBe(border(0));
  });
});
