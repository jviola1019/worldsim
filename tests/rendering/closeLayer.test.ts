/**
 * Round 11 Foundations, Task 7: the close layer draws every tile at 32 px. The canvas-free parts (the tile plan, its
 * signature, the cache capacity, the bake budget, the invalidation) run in node with a stub canvas and atlas.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { T } from '../../src/world/terrain';
import { HAZARD, TileMap } from '../../src/world/tilemap';
import { networkOps, ROAD_COLORS } from '../../src/rendering/networks';
import type { Sim } from '../../src/sim/context';
import type { Atlas } from '../../src/rendering/atlas';
import { CloseLayer, planChunk, planSignature } from '../../src/rendering/closeLayer';
import { detailChunksOf, DCHUNK, DPAD } from '../../src/rendering/cityLayer';
import { NO_EDGE, PainterCache } from '../../src/rendering/painters/index';
import { markTile, markTileUrgent } from '../../src/sim/context';
import { CHUNK } from '../../src/sim/context';
import { triggerDisaster } from '../../src/world/environment';

/** A 2D context stub: every drawing call is a no-op; createImageData returns a real buffer. */
function stubContext(): CanvasRenderingContext2D {
  const target: Record<string, unknown> = {};
  return new Proxy(target, {
    get: (t, p) => {
      if (p === 'createImageData') return (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
      if (p in t) return t[p as string];
      return () => undefined;
    },
    set: (t, p, v) => { t[p as string] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
}
const stubCanvas = (): HTMLCanvasElement => {
  const ctx = stubContext();
  return { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
};
const noAtlas = { get: () => undefined, draw: () => undefined } as unknown as Atlas;

/** A 64×64 world (8×8 detail chunks), flat grass except for the tiles a test sets. */
function world(): Sim {
  const sim = makeSim('close-layer', 64);
  sim.w.map.terrain.fill(T.GRASS);
  return sim;
}

describe('the chunk plan', () => {
  it('lists painter, nature and city entries for every tile of a chunk', () => {
    const sim = world();
    const m = sim.w.map;
    const i = 9 * m.w + 9; // tile (9, 9) is in detail chunk 9: tiles 8..15 × 8..15
    m.bld[i] = B.HOUSE;
    m.settle[i] = 1;
    const es = planChunk(sim, 9);
    expect(es).toHaveLength(DCHUNK * DCHUNK);
    const city = es.filter((e) => e.city);
    expect(city.map((e) => e.i)).toEqual([i]);
    expect(city[0].bld).toBe(B.HOUSE);
    // an empty grass tile carries no city and no building, and its mask is 0 on a uniform world
    const plain = es.find((e) => e.i !== i)!;
    expect(plain.city).toBe(false);
    expect(plain.edge.mask).toBe(0);
    expect(plain.terrain).toBe(T.GRASS);
  });

  it('a road, a rail, a smog band or radiation on a tile changes that chunk signature', () => {
    const cases: [string, (m: TileMap) => void][] = [
      ['road', (m) => m.setRoad(0, 2)],
      ['rail', (m) => m.setRail(0, 1)],
      ['smog', (m) => { m.pollution[0] = 200; }],
      ['radiation', (m) => { m.hazard[0] |= HAZARD.RADIATION; }],
    ];
    for (const [name, change] of cases) {
      const sim = world();
      const before = planSignature(planChunk(sim, 0));
      change(sim.w.map);
      expect(planSignature(planChunk(sim, 0)), name).not.toBe(before);
    }
  });
  it('a road joins its road neighbour with a line of the road colour, then a junction (the mid rules, scaled ×4 in the close)', () => {
    const sim = world();
    const m = sim.w.map;
    m.setRoad(m.idx(5, 5), 2);
    m.setRoad(m.idx(6, 5), 2);
    const ops = networkOps(m, 5, 5, []);
    expect(ops.find((o) => o.line && o.x1 === 8 && o.y1 === 4)).toMatchObject({ w: 2, color: ROAD_COLORS[2] });
    expect(ops[ops.length - 1]).toMatchObject({ line: false, w: 2, h: 2, color: ROAD_COLORS[2] });
  });
  it('a changed terrain tile changes that chunk\'s plan signature', () => {
    const sim = world();
    const m = sim.w.map;
    const k = 0;
    const before = planSignature(planChunk(sim, k));
    expect(planSignature(planChunk(sim, k))).toBe(before); // deterministic
    m.terrain[0] = T.FOREST;
    expect(planSignature(planChunk(sim, k))).not.toBe(before);
  });
});

describe('the layer cache', () => {
  it('invalidateAll empties the cache, and a new layer for a new sim starts empty', () => {
    const sim = world();
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0, 1, 2], 3);
    expect(layer.ready(0) && layer.ready(1) && layer.ready(2)).toBe(true);
    layer.invalidateAll();
    expect([0, 1, 2].some((k) => layer.ready(k))).toBe(false);
    // the next sim gets a new layer: nothing from the old world can be drawn
    const fresh = new CloseLayer(world(), noAtlas, () => undefined, stubCanvas);
    expect(fresh.ready(0)).toBe(false);
  });

  it('markMapChunk(k) invalidates the 4 detail chunks of map chunk k and no others', () => {
    const sim = world();
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    const all = Array.from({ length: layer.cx * layer.cy }, (_, k) => k);
    layer.refresh(all, all.length);
    expect(layer.dirty.every((d) => d === 0)).toBe(true);
    layer.markMapChunk(0); // map chunk 0 covers detail chunks 0, 1, 8, 9
    const dirty = all.filter((k) => layer.dirty[k] === 1);
    expect(dirty).toEqual(detailChunksOf(0, sim.w.map.w, sim.w.map.h).sort((a, b) => a - b));
    expect(dirty).toHaveLength(4);
  });

  it('bakes at most the budget per call, nearest (first listed) chunks first', () => {
    const layer = new CloseLayer(world(), noAtlas, () => undefined, stubCanvas);
    layer.refresh([5, 6, 7], 2);
    expect(layer.redraws).toBe(2);
    expect(layer.ready(5) && layer.ready(6)).toBe(true);
    expect(layer.ready(7)).toBe(false);
    expect(layer.bakeMs.count()).toBe(2);
  });

  it('a yearly check re-bakes a cached chunk only when its plan changed', () => {
    const sim = world();
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1);
    layer.yearlyCheck();
    expect(layer.dirty[0]).toBe(0);
    sim.w.map.terrain[0] = T.FOREST;
    layer.yearlyCheck();
    expect(layer.dirty[0]).toBe(1);
  });
});

describe('Low rebake wait (final review I-3)', () => {
  it('an urgent map-change dirty at Low rebakes within 2 refreshes, inside the 2000 ms window', () => {
    const sim = world();
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1, 'low', 0); // chunk 0 baked at t = 0
    const before = layer.redraws;
    layer.markMapChunk(0, true); // a disaster or power changed map chunk 0 (detail chunks 0, 1, 8, 9)
    layer.refresh([0], 1, 'low', 500);
    layer.refresh([0], 1, 'low', 520);
    expect(layer.redraws).toBe(before + 1);
  });

  it('a routine dirty at Low inside the 2000 ms window does not rebake; it does after the window', () => {
    const sim = world();
    const layer = new CloseLayer(sim, noAtlas, () => undefined, stubCanvas);
    layer.refresh([0], 1, 'low', 0);
    const before = layer.redraws;
    sim.w.map.terrain[0] = T.FOREST;
    layer.yearlyCheck(); // a routine change: the plan signature moved, no urgent flag
    layer.refresh([0], 1, 'low', 500);
    expect(layer.redraws).toBe(before);
    layer.refresh([0], 1, 'low', 2000);
    expect(layer.redraws).toBe(before + 1);
  });
});

describe('the urgent seam (sim side)', () => {
  it('markTileUrgent sets the dirty and urgent flags of the tile chunk; markTile sets only dirty', () => {
    const sim = world();
    const i = sim.w.map.idx(20, 20);
    const k = ((20 / CHUNK) | 0) * sim.chunksX + ((20 / CHUNK) | 0);
    markTile(sim, i);
    expect(sim.chunkDirty[k]).toBe(1);
    expect(sim.chunkUrgent[k]).toBe(0);
    sim.chunkDirty.fill(0);
    markTileUrgent(sim, i);
    expect(sim.chunkDirty[k]).toBe(1);
    expect(sim.chunkUrgent[k]).toBe(1);
  });

  it('a disaster strike (player power or natural) marks its chunk urgent', () => {
    const sim = world();
    const k = ((20 / CHUNK) | 0) * sim.chunksX + ((20 / CHUNK) | 0);
    sim.chunkUrgent.fill(0);
    triggerDisaster(sim, 'earthquake', 20, 20, 2);
    expect(sim.chunkUrgent[k]).toBe(1);
  });
});

describe('cache capacity', () => {
  it('never drops below 48 and grows with the visible chunk count (1.5 times, rounded up)', () => {
    expect(CloseLayer.CAP).toBe(48);
    expect(CloseLayer.capacityFor(0)).toBe(48);
    expect(CloseLayer.capacityFor(20)).toBe(48);
    expect(CloseLayer.capacityFor(70)).toBe(105); // about 1280×800 at the close floor (18 px per tile)
    expect(CloseLayer.capacityFor(112)).toBe(168); // about 1920×1080
    expect(CloseLayer.capacityFor(33)).toBe(50);
  });

  it('the layer grows to fit the visible chunks, then shrinks back to the floor', () => {
    const layer = new CloseLayer(world(), noAtlas, () => undefined, stubCanvas);
    expect(layer.capacity()).toBe(48);
    layer.refresh(Array.from({ length: 64 }, (_, k) => k), 0);
    expect(layer.capacity()).toBe(96);
    layer.refresh([0, 1], 0);
    expect(layer.capacity()).toBe(48);
  });

  it('keeps every visible chunk cached when the view holds more than the floor', () => {
    const layer = new CloseLayer(world(), noAtlas, () => undefined, stubCanvas);
    const visible = Array.from({ length: 64 }, (_, k) => k);
    layer.refresh(visible, 64);
    for (let round = 0; round < 3; round++) layer.refresh(visible, 2);
    expect(visible.every((k) => layer.ready(k))).toBe(true);
  });
});

describe('painter keys', () => {
  it('refuse a variant or river level that would alias another tile', () => {
    const p = new PainterCache(8);
    expect(() => p.get(T.GRASS, NO_EDGE, 4, 0)).toThrow(RangeError);
    expect(() => p.get(T.GRASS, NO_EDGE, 0, 4)).toThrow(RangeError);
    expect(() => p.get(T.GRASS, NO_EDGE, 3, 3)).not.toThrow();
  });
});

describe('nature kit in the chunk plan (layer 2)', () => {
  it('each entry carries its tile era group, and the bake signature changes when that group changes', () => {
    const sim = world();
    const m = sim.w.map;
    const civ = [...sim.w.civs.values()][0];
    const i = 9 * m.w + 9;
    m.owner[i] = civ.id;
    civ.era = 1;
    const before = planChunk(sim, 9);
    expect(before.find((e) => e.i === i)!.era).toBe('wild');
    const sigBefore = planSignature(before);
    civ.era = 7;
    const after = planChunk(sim, 9);
    expect(after.find((e) => e.i === i)!.era).toBe('industrial');
    expect(planSignature(after)).not.toBe(sigBefore);
  });
});

describe('trees in a forest (owner 2026-12-23: "Too much alike")', () => {
  it('do not stand in rows: each one is nudged by its tile hash, stays on its own tile and is never cut at a chunk side', () => {
    const sim = world();
    sim.w.map.terrain.fill(T.FOREST);
    sim.w.map.owner.fill(0);
    sim.w.map.bld.fill(0);
    sim.vegShown.fill(2); // every tile shows a tree
    const tree = { canvas: {}, w: 8, h: 8, ax: 4, ay: 8 }; // 32 px wide at close zoom, as the tree sprites are
    const atlas = { get: () => tree, draw: () => undefined } as unknown as Atlas;
    const bakeOf = (k: number): { x: number; y: number; w: number }[] => {
      const drawn: { x: number; y: number; w: number }[] = [];
      const ctx = stubContext();
      (ctx as unknown as { drawImage: (...a: number[]) => void }).drawImage = (...a) => { if (a.length === 9) drawn.push({ x: a[5], y: a[6], w: a[7] }); };
      new CloseLayer(sim, atlas, () => undefined, () => ({ width: 0, height: 0, getContext: () => ctx }) as unknown as HTMLCanvasElement).refresh([k], 1);
      return drawn;
    };
    const trees = bakeOf(9);
    expect(trees).toHaveLength(DCHUNK * DCHUNK);
    const at = trees.map((t, n) => ({ dx: t.x - (n % DCHUNK) * 32, dy: t.y - (Math.floor(n / DCHUNK) * 32 + DPAD), ...t }));
    expect(new Set(at.map((t) => t.dx)).size).toBeGreaterThanOrEqual(5);
    expect(new Set(at.map((t) => t.dy)).size).toBeGreaterThanOrEqual(3);
    for (const t of at) {
      expect(Math.abs(t.dx)).toBeLessThanOrEqual(8); // the trunk is mid-sprite, so it stays on its own tile
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.w).toBeLessThanOrEqual(DCHUNK * 32);
      expect(t.dy).toBeLessThanOrEqual(0); // up only: the canvas has room above (DPAD), none below
    }
    expect(bakeOf(9)).toEqual(trees); // the same tile always gets the same nudge
  });
});
