/** Simple start (2026-12-25), task 3: people walk, stop, work and look around; nobody jumps, nobody shares a place. */
import { describe, it, expect } from 'vitest';
import { campSpots, idle, stroll, streetPace, takePlaces } from '../../src/rendering/stroll';
import { ActorsLayer } from '../../src/rendering/layers/actors';
import { BlockPlans } from '../../src/rendering/cityLayer';
import { FRAME, isPersonId } from '../../src/rendering/art/people';
import { TILE, type Camera } from '../../src/rendering/camera';
import type { Atlas } from '../../src/rendering/atlas';
import type { DrawSink } from '../../src/rendering/layers/sink';
import type { Tier, View } from '../../src/rendering/layers/types';
import { spawnBand } from '../../src/population/bands';
import { T } from '../../src/world/terrain';
import { makeSim } from '../helpers';

const times = Array.from({ length: 200 }, (_, k) => k * 0.1);
const isWalk = (f: number) => (FRAME.walk as readonly number[]).includes(f), isWork = (f: number) => (FRAME.work as readonly number[]).includes(f);

describe('a camp', () => {
  it('28 people keep at least a tenth of a tile apart at any time', () => {
    const { spots, room } = campSpots(28, () => true);
    expect(room).toBeLessThanOrEqual(0.16);
    for (const t of times) {
      const at = spots.map((s, n) => { const w = stroll(n * 13 + 5, t, true); return [s.x + w.dx * room, s.y + w.dy * room]; });
      for (let a = 0; a < at.length; a++) for (let b = a + 1; b < at.length; b++) expect(Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1])).toBeGreaterThanOrEqual(0.1);
    }
  });

  it('nobody jumps, everybody walks, stands and looks both ways, and only people with a tool work', () => {
    for (let seed = 1; seed < 60; seed++) for (const tool of [true, false]) {
      const run = times.map((t) => stroll(seed, t, tool));
      for (let i = 1; i < run.length; i++) expect(Math.hypot(run[i].dx - run[i - 1].dx, run[i].dy - run[i - 1].dy) * 0.16 / 0.1).toBeLessThan(0.4); // tiles a second
      expect(run.some((r) => isWalk(r.frame)) && run.some((r) => r.frame === FRAME.stand)).toBe(true);
      expect(new Set(run.map((r) => r.flip)).size).toBe(2);
      expect(run.some((r) => isWork(r.frame))).toBe(tool);
    }
  });

  it('on a tiny island everybody stands on land, in places of their own', () => {
    const land = (x: number, y: number) => Math.abs(x) < 0.5 && Math.abs(y) < 0.5;
    const { spots, room } = campSpots(24, land);
    for (const s of spots) for (const [dx, dy] of [[-room, 0], [room, 0], [0, room], [0, -room]]) expect(land(s.x + dx, s.y + dy)).toBe(true);
    expect(new Set(spots.map((s) => `${s.x.toFixed(3)},${s.y.toFixed(3)}`)).size).toBe(24);
    expect(campSpots(24, () => false).spots).toHaveLength(24); // no land at all: still no crash
  });

  it('a death moves almost nobody, and a lone founder stands where you tapped', () => {
    const ids = Array.from({ length: 22 }, (_, k) => 400 + k), before = takePlaces(ids), after = takePlaces(ids.filter((i) => i !== 407));
    expect(new Set(before.places).size).toBe(22);
    const at = new Map(ids.map((id, k) => [id, before.places[k]]));
    expect(ids.filter((i) => i !== 407).filter((id, k) => at.get(id) !== after.places[k]).length).toBeLessThanOrEqual(1);
    expect(takePlaces([77]).places).toEqual([0]);
  });
});

describe('a street', () => {
  it('people walk on and stop, and the way they have walked never jumps or runs back', () => {
    for (let seed = 0; seed < 40; seed++) {
      const run = times.map((t) => streetPace(seed, t));
      for (let i = 1; i < run.length; i++) { const d = run[i].along - run[i - 1].along; expect(d).toBeGreaterThanOrEqual(-1e-9); expect(d).toBeLessThanOrEqual(0.1 + 1e-9); }
      expect(run.some((r) => r.rest >= 0) && run.some((r) => r.rest < 0)).toBe(true);
    }
    expect(isWork(idle(3, 1, true).frame)).toBe(true);
    expect(isWork(idle(3, 1, false).frame)).toBe(false);
  });
});

describe('in the game', () => {
  interface Drawn { id: string; x: number; y: number; f: number; k: number }
  const sink = (out: Drawn[]): DrawSink => ({ alpha: 1, image: () => undefined, rect: () => undefined, sprite: () => undefined, spriteScaled: (id, x, y, f, _t, _fl, k) => { out.push({ id, x, y, f, k }); } });
  const view = (t: number, o: Partial<View> = {}): View => ({ cam: { zoom: 12, viewW: 800, viewH: 800, worldToScreen: (x: number, y: number) => [x, y] } as unknown as Camera, tilePx: 12 * TILE, tier: 'close' as Tier, closeAlpha: 1, vis: [0, 0, 63, 63], dt: 0, t, reduceMotion: false, quality: 'high', dpr: 1, ...o });
  const atlas = { has: () => true, holds: () => true, get: () => undefined } as unknown as Atlas;
  const camp = (land: (x: number, y: number) => boolean) => {
    const sim = makeSim('stroll', 64), m = sim.w.map;
    for (const c of [sim.w.bands, sim.w.settlements, sim.w.herds, sim.w.agents, sim.w.armies]) c.clear();
    for (let i = 0; i < m.n; i++) m.terrain[i] = land(m.xOf(i), m.yOf(i)) ? T.GRASS : T.OCEAN;
    const band = spawnBand(sim, 32, 32, 'human', 20)!;
    const layer = new ActorsLayer(sim, atlas, new BlockPlans(), () => undefined);
    const draw = (v: View) => { const out: Drawn[] = []; layer.drawWalkers(sink(out), v); return out.filter((d) => isPersonId(d.id)); };
    return { sim, band, layer, draw };
  };

  it('a tribe is drawn back to front, all of its people, and it moves', () => {
    const { draw, layer, band } = camp(() => true), a = draw(view(1)), b = draw(view(3));
    expect(a.length).toBe(20);
    for (let i = 1; i < a.length; i++) expect(a[i].y).toBeGreaterThanOrEqual(a[i - 1].y);
    expect(a.map((d) => `${d.x},${d.y},${d.f}`)).not.toEqual(b.map((d) => `${d.x},${d.y},${d.f}`));
    layer.peopleHits = [];
    draw(view(1));
    expect(new Set(layer.peopleHits.map((h) => h.id))).toEqual(new Set(band.members));
  });

  it('Reduce motion: one still picture', () => {
    const { draw } = camp(() => true), v = { reduceMotion: true };
    expect(draw(view(1, v))).toEqual(draw(view(9, v)));
    expect(draw(view(1, v)).every((d) => d.f === FRAME.stand)).toBe(true);
  });

  it('a tribe on the move walks, all in one direction', () => {
    const { draw, band } = camp(() => true);
    band.tx = band.x + 5;
    expect(draw(view(1)).every((d) => isWalk(d.f))).toBe(true);
  });

  it('nobody of a tribe on a one-tile island stands in the water', () => {
    const { draw, sim } = camp((x, y) => x === 32 && y === 32), m = sim.w.map;
    for (const t of [0, 2, 4, 6, 8]) for (const d of draw(view(t))) expect(m.isLand(m.idx(Math.floor(d.x / TILE), Math.floor(d.y / TILE)))).toBe(true);
  });
});
