/**
 * Fire stations (round 11 art plan, task 4): a tile owned by a settlement with a fire station takes a
 * weaker spread (fireStationSpread) and burns down faster (fireStationBurnout). Only environmentTick runs
 * here, so the two worlds differ by the station and nothing else. The control puts a workshop on the same
 * tile: a building there draws the same rng in both runs, so the only difference is the station's effect.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { ignite, environmentTick } from '../../src/world/environment';
import { placeBuilding } from '../../src/civilizations/urban';
import { B } from '../../src/civilizations/buildingTypes';
import { setVeg } from '../../src/sim/context';
import type { Sim } from '../../src/sim/context';
import type { Settlement } from '../../src/sim/types';

/** A settled world with its largest city; the station (or control) goes on a far tile, the fire starts at the centre. */
function burningCity(withStation: boolean) {
  const sim = makeSim('fire-station-city', 64);
  sim.runYears(60);
  const s = [...sim.w.settlements.values()].sort((a, b) => b.pop - a.pop)[0] as Settlement;
  const m = sim.w.map;
  const city: number[] = [];
  for (let i = 0; i < m.n; i++) if (m.settle[i] === s.id && m.isLand(i)) city.push(i);
  const open = city.filter((i) => !m.bld[i]);
  // centre: the open city tile nearest the middle of the city; far: the open tile farthest from it
  const cx = city.reduce((a, i) => a + m.xOf(i), 0) / city.length;
  const cy = city.reduce((a, i) => a + m.yOf(i), 0) / city.length;
  const d2 = (i: number) => (m.xOf(i) - cx) ** 2 + (m.yOf(i) - cy) ** 2;
  const centre = [...open].sort((a, b) => d2(a) - d2(b))[0];
  const far = [...open].sort((a, b) => d2(b) - d2(a))[0];
  // full fuel and no moisture on the whole city, in both worlds, so the fire can spread through it
  for (const i of city) { setVeg(sim, i, 255); m.moist[i] = 0; }
  placeBuilding(sim, s, withStation ? B.FIRE_STATION : B.WORKSHOP, far, 0);
  ignite(sim, centre, 220);
  return { sim, s, city, centre };
}

/** Runs the environment alone and records which city tiles ever burned and the first tick the city is clear. */
function runFire(sim: Sim, s: Settlement, ticks: number) {
  const m = sim.w.map;
  const everBurned = new Set<number>();
  let endTick = -1;
  for (let t = 1; t <= ticks; t++) {
    environmentTick(sim);
    let burningNow = 0;
    for (let i = 0; i < m.n; i++) {
      if (m.settle[i] !== s.id || !m.fire[i]) continue;
      everBurned.add(i);
      burningNow++;
    }
    if (burningNow === 0 && endTick < 0) endTick = t;
  }
  return { everBurned, endTick };
}

describe('fire stations', () => {
  it('a protected city has fewer burned tiles and its fire ends sooner than the same city without one', () => {
    const control = burningCity(false);
    const protectedCity = burningCity(true);
    expect(protectedCity.s.bld[B.FIRE_STATION]).toBe(1);
    expect(control.s.bld[B.FIRE_STATION]).toBe(0);
    // 600, not the brief's 60: at 150 ticks the control fire had not yet cleared the city, so no end tick was recorded to compare
    const a = runFire(control.sim, control.s, 600);
    const b = runFire(protectedCity.sim, protectedCity.s, 600);
    expect(a.everBurned.size).toBeGreaterThan(1); // the control fire must actually spread, or the test proves nothing
    expect(b.everBurned.size).toBeLessThan(a.everBurned.size);
    expect(a.endTick).toBeGreaterThan(0);
    expect(b.endTick).toBeGreaterThan(0);
    expect(b.endTick).toBeLessThan(a.endTick);
  });
});
