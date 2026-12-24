/**
 * Owner, 2026-12-24: "vehicles are incorrectly sized inside images above". Trains, ships, aircraft and rockets were drawn at
 * their medium-zoom size up close: a train covered two and a half city blocks. Up close one vehicle pixel is now one house pixel.
 */
import { describe, it, expect } from 'vitest';
import { TrafficLayer } from '../../src/rendering/layers/traffic';
import { ActorsLayer } from '../../src/rendering/layers/actors';
import { VEHICLE_SPRITES } from '../../src/rendering/art/vehicles';
import { ERA_VEHICLE_SPRITES } from '../../src/rendering/art/vehicles_era';
import { BlockPlans } from '../../src/rendering/cityLayer';
import { streetFor } from '../../src/rendering/cityBlocks';
import { TILE, type Camera } from '../../src/rendering/camera';
import type { Atlas } from '../../src/rendering/atlas';
import type { DrawSink } from '../../src/rendering/layers/sink';
import type { Tier, View } from '../../src/rendering/layers/types';
import type { Sim } from '../../src/sim/context';
import type { Army, Settlement } from '../../src/sim/types';
import { B } from '../../src/civilizations/buildingTypes';
import { T } from '../../src/world/terrain';
import { makeSim } from '../helpers';

interface Drawn { id: string; x: number; y: number; k: number }
const sinkInto = (out: Drawn[]): DrawSink => ({
  alpha: 1, image: () => undefined, rect: () => undefined,
  sprite: (id, x, y, _f, _t, _fl, _m, scale = 1) => { out.push({ id, x, y, k: scale }); },
  spriteScaled: (id, x, y, _f, _t, _fl, k) => { out.push({ id, x, y, k }); },
});
const view = (tier: Tier, tilePx: number, t: number): View => ({ cam: { zoom: tilePx / TILE } as Camera, tilePx, tier, closeAlpha: 0, vis: [0, 0, 63, 63], dt: 0, t, reduceMotion: false, quality: 'high', dpr: 1 });
const atlas = { has: () => true, get: () => undefined, draw: () => undefined } as unknown as Atlas;
/** One big modern town on a coast with a station, an airport and a spaceport, a sea route, a tank army and a fleet. */
function world(era: number): Sim {
  const sim = makeSim('vehicles', 64), m = sim.w.map, w = sim.w;
  w.settlements.clear(); w.armies.clear(); w.agents.clear(); w.routes.clear();
  m.terrain.fill(T.GRASS); m.elev.fill(0.5); m.settle.fill(0); m.bldFlags.fill(0); m.hazard.fill(0);
  for (let y = 0; y < 64; y++) m.terrain[m.idx(5, y)] = T.OCEAN;
  const civ = [...w.civs.values()][0];
  civ.era = era;
  Object.assign(civ.caps, { roadTier: 4, railTier: 4, navalTier: 6, airTier: 3, spaceTier: 2 });
  const bld: number[] = [];
  bld[B.STATION] = 1; bld[B.AIRPORT] = 1; bld[B.SPACEPORT] = 1;
  w.settlements.set(1, { id: 1, x: 32, y: 32, radius: 8, civId: civ.id, pop: 2_000_000, bld } as unknown as Settlement);
  for (let i = 0; i < m.n; i++) if (Math.hypot(m.xOf(i) - 32, m.yOf(i) - 32) <= 8) { m.settle[i] = 1; m.bld[i] = B.HOUSE; m.bldFlags[i] = 5; m.owner[i] = civ.id; m.setRail(i, 4); m.setRoad(i, 4); }
  w.routes.set(1, { id: 1, civA: civ.id, active: true, mode: 'sea', volume: 1000, path: Array.from({ length: 40 }, (_, k) => m.idx(5, 10 + k)) } as never);
  const army = { civId: civ.id, path: [], pathPos: 0, manpower: 90_000, tier: 10, comp: [0, 0, 0, 5, 0], state: 'moving' };
  w.armies.set(1, { ...army, id: 1, x: 20, y: 20 } as unknown as Army);
  w.armies.set(2, { ...army, id: 2, x: 5.5, y: 30.5 } as unknown as Army);
  return sim;
}
function drawn(sim: Sim, tier: Tier, px: number): Drawn[] {
  const g = globalThis as unknown as { document?: unknown }, saved = g.document; // an army's flag is painted on a canvas
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: () => () => undefined, set: () => true }) }) };
  const out: Drawn[] = [], sink = sinkInto(out), traffic = new TrafficLayer(sim, atlas, new BlockPlans()), actors = new ActorsLayer(sim, atlas, new BlockPlans(), () => undefined);
  for (let t = 0; t < 60; t++) traffic.draw(sink, view(tier, px, t * 1.3));
  actors.drawArmies(sink, view(tier, px, 1));
  g.document = saved;
  return out.filter((d) => d.id.startsWith('veh.'));
}

describe('vehicle sizes', () => {
  it('up close every vehicle is drawn one house pixel per art pixel, at every zoom', () => {
    for (const era of [8, 10]) for (const px of [22, 48, 96]) {
      const all = drawn(world(era), 'close', px), kinds = new Set(all.map((d) => d.id));
      for (const k of ['veh.rocket', 'veh.tank', 'veh.cargo', 'veh.battleship']) expect(kinds.has(k), k).toBe(true);
      expect([...kinds].some((k) => /train|maglev/.test(k)) && [...kinds].some((k) => /jumbo|airliner|helicopter/.test(k)) && [...kinds].some((k) => /car|bus|truck|lorry|tram|buggy|carriage|bicycle/.test(k)), [...kinds].join()).toBe(true);
      for (const d of all) expect(d.k, `${d.id} at ${px} px a tile`).toBe(0.25);
    }
  });

  it('so none is longer than a tile, and every car, bus and truck is narrower than a main street', () => {
    for (const [id, s] of Object.entries({ ...VEHICLE_SPRITES, ...ERA_VEHICLE_SPRITES })) {
      const rows = s.frames[0].map((r) => [...r]), filled = rows.flatMap((r) => r.flatMap((c, x) => (c === '.' ? [] : [x])));
      expect(Math.max(...filled) - Math.min(...filled) + 1, id).toBeLessThanOrEqual(32);
      if (/car|bus|truck|lorry/.test(id) && !/cart|train|elevator|cargo|carr|caravan/.test(id)) expect(rows.filter((r) => r.some((c) => c !== '.')).length, id).toBeLessThanOrEqual(streetFor(6, 3).w);
    }
  });

  it('the tanks of an army stand apart in a column that stays on the army\'s own tile', () => {
    const tanks = drawn(world(10), 'close', 48).filter((d) => d.id === 'veh.tank');
    expect(tanks.length).toBeGreaterThan(4);
    for (let a = 0; a < tanks.length; a++) for (let b = a + 1; b < tanks.length; b++)
      expect(Math.abs(tanks[a].x - tanks[b].x) >= 13 / 4 || Math.abs(tanks[a].y - tanks[b].y) >= 7 / 4, `${a} and ${b}`).toBe(true);
    // the army is at (20, 20), the middle of its tile in this test; a tank is 13 px long and is drawn up from its base
    for (const d of tanks) { expect(Math.abs(d.x - 20 * TILE) + 13 / 8).toBeLessThanOrEqual(TILE / 2); expect(Math.abs(d.y - 20 * TILE)).toBeLessThanOrEqual(TILE / 2); }
  });

  it('the medium zoom keeps its sizes', () => {
    for (const d of drawn(world(10), 'mid', 12)) expect([0.5, 1]).toContain(d.k);
  });
});
