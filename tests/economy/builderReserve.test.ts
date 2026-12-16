/**
 * Owner decision (2026-12-15, "Fix it now"): a food-starved nation's farms took the whole free labour pool, so a city
 * with an open project had no builders and its project never moved (B5 wreck cities). Each city with an open project
 * now reserves BALANCE.builderReserve of its free labour for builders before food. A city with no project is unchanged.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { settlementEconomy, getSites, freeLabour } from '../../src/economy/production';
import { progressConstruction } from '../../src/civilizations/urban';
import { hasCondition } from '../../src/civilizations/condition';
import { SECTOR } from '../../src/civilizations/buildings';
import { B } from '../../src/civilizations/buildingTypes';
import { Good, GOOD_COUNT } from '../../src/world/resources';
import type { Sim } from '../../src/sim/context';
import type { Settlement, Civ } from '../../src/sim/types';

/**
 * A town with farm land whose labour is all that farms can take: a farm absorbs about 520 workers (BALANCE.farmLabor),
 * so two farms want more labour than the 200 working-age people it has. The nation is starved (empty food stock), so
 * the farms are asked for everything they can take before any building takes a worker.
 */
function starvedTown(): { sim: Sim; s: Settlement; civ: Civ; tile: number } {
  const sim = makeSim('builder-reserve', 96, (c) => { c.settings.startEra = 7; });
  const s = [...sim.w.settlements.values()].find((x) => x.mode === 'cohort' && getSites(sim, x).farms >= 2 && sim.w.civs.get(x.civId)?.alive)!;
  const civ = sim.w.civs.get(s.civId)!;
  s.cohorts = new Array(s.cohorts.length).fill(0);
  s.cohorts[5] = 200;
  s.pop = 200;
  civ.stock[Good.FOOD] = 0;
  s.food = 0;
  s.construction = null;
  const m = sim.w.map;
  let tile = -1;
  for (let i = 0; i < m.n && tile < 0; i++) if (m.settle[i] === s.id && hasCondition(m, i)) tile = i;
  return { sim, s, civ, tile };
}

describe('builder reserve (owner decision 2026-12-15)', () => {
  it('a food-starved city with an open project still gets builders, and the project progresses', () => {
    const { sim, s, civ, tile } = starvedTown();
    expect(getSites(sim, s).farms).toBeGreaterThan(0);
    const need = new Array(GOOD_COUNT).fill(0);
    s.construction = { type: B.WORKSHOP, tile, progress: 0, need, labor: 100, upgrade: true };
    const econ = settlementEconomy(sim, s, civ, 0);
    expect(econ.builders).toBeGreaterThan(0);
    const before = s.construction!.labor;
    progressConstruction(sim, s, civ, econ.builders);
    expect(!s.construction || s.construction.labor < before).toBe(true);
  });

  it('with no starvation and a small want, the reserve is the whole want: reserved = min(free x 0.1, want)', () => {
    const { sim, s, civ, tile } = starvedTown();
    civ.stock[Good.FOOD] = 1e9; // not starved: the national food stock is ample
    const need = new Array(GOOD_COUNT).fill(0);
    s.construction = { type: B.WORKSHOP, tile, progress: 0, need, labor: 0.1, upgrade: true };
    const free = freeLabour(sim, s, civ);
    const want = 0.1 * 12 * 0.5 + s.pop * 0.01 + 2; // the construction want as settlementEconomy computes it
    expect(want).toBeLessThanOrEqual(free * 0.1); // the small-want premise of this case
    const econ = settlementEconomy(sim, s, civ, 0);
    expect(econ.builders).toBeCloseTo(Math.min(free * 0.1, want), 9);
  });

  it('a city with no open project allocates no builders and gives its labour to food and jobs', () => {
    const { sim, s, civ } = starvedTown();
    s.pop = s.housing * 0.3; // below the housing threshold: no project and no idle-builder pool
    const econ = settlementEconomy(sim, s, civ, 0);
    expect(econ.builders).toBe(0);
    expect(s.employment[SECTOR.CONSTRUCTION]).toBe(0);
    expect(s.employment[SECTOR.FOOD]).toBeGreaterThan(0);
  });
});
