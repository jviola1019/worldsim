import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { planConstruction, placeBuilding, removeBuilding } from '../../src/civilizations/urban';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import { BLDF, type TileMap } from '../../src/world/tilemap';
import type { Civ, Settlement } from '../../src/sim/types';
import type { Sim } from '../../src/sim/context';

/**
 * Task 7 (era-7 B5 diagnosis): the planner walks ranked wishes and stops after 8 affordable wishes that find no site.
 * A repair needs no new site, so it must not sit behind wishes that cannot be placed.
 */

/** A city with its own buildings cleared, a rich treasury, one failing hut, and every other own tile filled (no site). */
function fullCity(): { sim: Sim; s: Settlement; civ: Civ; m: TileMap; tile: number } {
  const sim = makeSim('repair-cap', 96);
  sim.runYears(20);
  const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
  const civ = sim.w.civs.get(s.civId)!;
  const m = sim.w.map as TileMap;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  civ.stock.fill(1e6);
  s.pop = 20000; // large enough for every wish's minimum population
  s.housing = 800;
  s.capital = false;
  s.construction = null;
  s.planRetryTick = undefined;
  // a repair score below the wishes' scores: a poor nation's infrastructure share (repair = 2.5 x share / 0.15)
  civ.budget.infrastructure = 0.01;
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
  m.forRadius(s.x, s.y, 6, (i) => {
    if (i !== tile && m.settle[i] === s.id && m.bld[i] === 0 && !m.bldFlags[i]) m.bld[i] = B.CRATER; // non-buildable filler with no condition (a CAMP would read as a failing building)
  });
  return { sim, s, civ, m, tile };
}

describe('repairs are not blocked by unplaceable wishes (Task 7)', () => {
  it('a failing building is restored when eight affordable wishes above it find no site', () => {
    const { sim, s, civ, tile } = fullCity();
    planConstruction(sim, s, civ);
    expect(s.construction).not.toBeNull();
    expect(s.construction).toMatchObject({ tile, repair: true });
  });
});
