import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { planConstruction, placeBuilding, removeBuilding } from '../../src/civilizations/urban';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import { floodCoasts } from '../../src/world/environment';
import { isWaterTerrain } from '../../src/world/terrain';
import { setTileSettlement } from '../../src/civilizations/territory';

/**
 * Grown worlds, 2026-12-26: in the space age 85 to 88 of 100 towns had no home at all. One residential tower holds a whole city, the planner
 * pulled it down for a solar plant, and a full town could never build a new one. Vertical farms were never built either.
 */

/** A space-age city of 90,000, rich and full: every own tile holds `fill`, except the tiles it returns. */
function fullCity(fill: number) {
  const sim = makeSim('late-towns', 96);
  sim.runYears(20);
  const s = [...sim.w.settlements.values()].filter((x) => sim.w.civs.get(x.civId)?.alive).sort((a, b) => b.pop - a.pop || a.id - b.id)[0];
  const civ = sim.w.civs.get(s.civId)!, m = sim.w.map;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  civ.era = 12;
  civ.stock.fill(1e7);
  civ.unlocked.push(...[B.HOUSE, B.TENEMENT, B.APARTMENT, B.TOWER, B.ARCOLOGY, B.SOLAR, B.GREENHOUSE, B.FARM].filter((b) => !civ.unlocked.includes(b)));
  Object.assign(civ.caps, { farming: 3, housingTier: 8, industry: 3, electrification: 1, renewables: 1, biotech: 1 });
  civ.acc.foodNeed = civ.acc.foodShort = 0;
  s.pop = 90_000; // one tower (140,000) is enough, with no wish to replace it by a larger home
  s.construction = null;
  s.planRetryTick = undefined;
  const own: number[] = [];
  m.forRadius(s.x, s.y, s.radius + 1, (i) => { if (m.settle[i] === s.id && !isWaterTerrain(m.terrain[i])) own.push(i); });
  for (const i of own) placeBuilding(sim, s, fill, i, 6);
  return { sim, s, civ, m, own };
}
const swap = (c: ReturnType<typeof fullCity>, i: number, type: number) => { removeBuilding(c.sim, i, false); placeBuilding(c.sim, c.s, type, i, 6); };

describe('towns of the late eras keep their homes', () => {
  it('the home the town lives in is never pulled down for another use', () => {
    const c = fullCity(B.PARK), tower = c.own[5];
    swap(c, tower, B.TOWER);
    c.civ.acc.want.fill(1e6); // power is short: a solar plant is wanted badly
    planConstruction(c.sim, c.s, c.civ);
    expect(c.s.construction?.tile).not.toBe(tower);
  });

  it('a home the town can spare still makes room', () => {
    const c = fullCity(B.PARK);
    for (const i of c.own.slice(5, 9)) swap(c, i, B.TOWER);
    c.civ.acc.want.fill(1e6);
    planConstruction(c.sim, c.s, c.civ);
    expect(c.m.bld[c.s.construction!.tile]).toBe(B.TOWER);
  });

  it('a full town without a home builds one on its outermost field', () => {
    const c = fullCity(B.FARM);
    c.civ.unlocked = c.civ.unlocked.filter((b) => b !== B.ARCOLOGY);
    c.s.housing = 0;
    planConstruction(c.sim, c.s, c.civ);
    expect(c.s.construction).toMatchObject({ type: B.TOWER, upgrade: true });
    expect(c.m.bld[c.s.construction!.tile]).toBe(B.FARM);
  });

  it('small houses do not eat the fields: they feed more people than they hold', () => {
    const c = fullCity(B.FARM);
    c.civ.caps.housingTier = 2;
    c.s.housing = 0;
    planConstruction(c.sim, c.s, c.civ);
    expect(c.s.construction?.type).not.toBe(B.HOUSE);
  });

  it('ruins are cleared for a new home when the town is full', () => {
    const c = fullCity(B.PARK), ruin = c.own[7];
    c.civ.unlocked = c.civ.unlocked.filter((b) => b !== B.ARCOLOGY);
    removeBuilding(c.sim, ruin, true);
    expect(c.m.bld[ruin]).toBe(B.RUINS);
    c.s.housing = 0;
    planConstruction(c.sim, c.s, c.civ);
    expect(c.s.construction).toMatchObject({ type: B.TOWER, tile: ruin, upgrade: true });
  });

  it('a hungry city with no land left builds a vertical farm', () => {
    const c = fullCity(B.PARK);
    for (const i of c.own.slice(5, 7)) swap(c, i, B.TOWER);
    removeBuilding(c.sim, c.own[9], true);
    c.civ.acc.foodNeed = 100;
    c.civ.acc.foodShort = 40;
    planConstruction(c.sim, c.s, c.civ);
    expect(c.s.construction?.type).toBe(B.GREENHOUSE);
  });
});

describe('the rising sea', () => {
  it('takes the road, the rail and the claim with the land, and stops at the dikes of a town centre', () => {
    const sim = makeSim('late-sea', 96);
    sim.runYears(5);
    const m = sim.w.map, s = [...sim.w.settlements.values()][0], centre = m.idx(s.x, s.y);
    const before = Uint8Array.from(m.terrain);
    for (let i = 0; i < m.n; i++) if (m.isLand(i)) { m.elev[i] = 0.01; m.setRoad(i, 2); m.setRail(i, 1); if (!m.settle[i]) setTileSettlement(sim, i, s.id); }
    for (let k = 0; k < 400; k++) floodCoasts(sim, 10);
    const drowned = [...before.keys()].filter((i) => !isWaterTerrain(before[i]) && isWaterTerrain(m.terrain[i]));
    expect(drowned.length).toBeGreaterThan(200);
    expect(drowned.filter((i) => m.roadTier(i) || m.railTier(i) || m.settle[i] || m.bld[i])).toEqual([]);
    expect(m.isLand(centre)).toBe(true);
  });
});
