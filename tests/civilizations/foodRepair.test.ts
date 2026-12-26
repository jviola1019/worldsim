import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { planConstruction, placeBuilding, removeBuilding } from '../../src/civilizations/urban';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import type { TileMap } from '../../src/world/tilemap';
import type { Civ, Settlement } from '../../src/sim/types';
import type { Sim } from '../../src/sim/context';
import { cropSuitability } from '../../src/economy/production';

/**
 * Final-review fix (ruling R-C1, binding): a repair in progress must not block a farm under a food deficit.
 * A repair that started before the deficit yields to the farm; any other project does not displace it.
 */

/** A city with its own buildings cleared, a rich treasury, one failing hut, and every other own tile filled (as in repairCap.test.ts). */
function fullCity(): { sim: Sim; s: Settlement; civ: Civ; m: TileMap; farmTile: number } {
  const sim = makeSim('food-repair', 96);
  sim.runYears(20);
  const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
  const civ = sim.w.civs.get(s.civId)!;
  const m = sim.w.map as TileMap;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  civ.stock.fill(1e6);
  s.pop = 20000;
  s.housing = 800;
  s.capital = false;
  s.construction = null;
  s.planRetryTick = undefined;
  civ.budget.infrastructure = 0.01; // repair score small, so the farm wish outranks it without a deficit
  for (const b of [B.LIBRARY, B.SCHOOL, B.AQUEDUCT, B.WORKSHOP, B.BARRACKS, B.ARENA, B.MONUMENT, B.HOSPITAL, B.LAB, B.WAREHOUSE]) {
    if (!civ.unlocked.includes(b)) civ.unlocked.push(b);
  }
  let tile = -1;
  m.forRadius(s.x, s.y, 12, (i) => {
    if (tile < 0 && m.settle[i] === s.id && m.bld[i] === 0 && !m.bldFlags[i]) tile = i;
  });
  if (tile < 0) throw new Error('no free tile in the test city');
  placeBuilding(sim, s, B.HUT, tile, 1);
  m.cond[tile] = Math.round(0.3 * 255);
  // one fertile tile is filled with craters like the rest, and reopened as the farm's site only once the repair has started
  let farmTile = -1;
  m.forRadius(s.x, s.y, 6, (i) => {
    if (farmTile < 0 && i !== tile && m.settle[i] === s.id && m.bld[i] === 0 && !m.bldFlags[i]
      && m.fert[i] >= 128 && cropSuitability(m.temp[i], m.moist[i], true) >= 0.5) farmTile = i;
  });
  if (farmTile < 0) throw new Error('no fertile tile in the test city');
  m.forRadius(s.x, s.y, 6, (i) => {
    if (i !== tile && m.settle[i] === s.id && m.bld[i] === 0 && !m.bldFlags[i]) m.bld[i] = B.CRATER;
  });
  return { sim, s, civ, m, farmTile };
}

describe('an in-flight repair yields to a farm under a food deficit (R-C1, final fix)', () => {
  it('a repair started before a food deficit is replaced by the farm at the next planning tick', () => {
    const { sim, s, civ, m, farmTile } = fullCity();
    civ.caps.farming = 0; // no food project yet: the failing hut is the only candidate and the repair starts
    civ.unlocked = civ.unlocked.filter((b) => b !== B.FARM);
    planConstruction(sim, s, civ);
    expect(s.construction).toMatchObject({ repair: true });
    // the deficit arrives: farming is known, farms are unlocked, the fertile site is open, and the city has no grain
    m.bld[farmTile] = 0;
    civ.caps.farming = 1;
    if (!civ.unlocked.includes(B.FARM)) civ.unlocked.push(B.FARM);
    civ.acc.foodNeed = 100;
    civ.acc.foodShort = 40;
    planConstruction(sim, s, civ); // the repair is still in progress at the next tick
    expect(s.construction, 'the repair must not block the farm').not.toBeNull();
    expect(s.construction!.type).toBe(B.FARM);
    expect(s.construction!.repair).toBeFalsy();
  });
});
