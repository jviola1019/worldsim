import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { condFactor, disasterMult, hasCondition } from '../../src/civilizations/condition';
import { placeBuilding, recomputeHousing, removeBuilding } from '../../src/civilizations/urban';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import { BLDF } from '../../src/world/tilemap';
import { triggerDisaster } from '../../src/world/environment';
import { nextUnrest } from '../../src/civilizations/settlement';
import { settlementEconomy } from '../../src/economy/production';
import { createCiv } from '../../src/civilizations/civ';
import { Good } from '../../src/world/resources';
import { BALANCE } from '../../src/config/balance';
import type { Sim } from '../../src/sim/context';
import type { Settlement } from '../../src/sim/types';

/** A settled sim with a city whose own buildings are all removed and replaced by 30 workshops at one condition. */
function cityWithWorkshops(seed: string, cond: number) {
  const sim = makeSim(seed, 96);
  sim.runYears(60);
  const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  const m = sim.w.map;
  const tiles: number[] = [];
  m.forRadius(s.x, s.y, 10, (i) => {
    if (tiles.length < 30 && m.settle[i] === s.id && m.bld[i] === 0) tiles.push(i);
  });
  for (const t of tiles) {
    placeBuilding(sim, s, B.WORKSHOP, t, 0);
    m.cond[t] = cond;
  }
  return { sim, s, tiles };
}

/** Monthly output of one city's workshops (goods made in one settlementEconomy month) and its workforce, at a given city condition. */
function workshopMonth(cond: number) {
  const sim = makeSim('cond-output', 96);
  sim.runYears(60);
  const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
  const civ = sim.w.civs.get(s.civId)!;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  const m = sim.w.map;
  const tiles: number[] = [];
  m.forRadius(s.x, s.y, 10, (i) => {
    if (tiles.length < 10 && m.settle[i] === s.id && m.bld[i] === 0) tiles.push(i);
  });
  for (const t of tiles) {
    placeBuilding(sim, s, B.WORKSHOP, t, 0);
    m.cond[t] = 255;
  }
  s.cond = cond;
  civ.stock[Good.WOOD] = 1e6; // inputs never limit the workshops, so only staffing and condition set the output
  civ.stock[Good.METAL] = 1e6;
  settlementEconomy(sim, s, civ, 0);
  // s.output is the month's production ledger; the civ stock delta would also carry household draws
  return { made: s.output[Good.GOODS], employment: s.employment.slice() };
}

describe('condition effects', () => {
  it('a city at zero condition makes condFloor times the output with the same workforce', () => {
    const fresh = workshopMonth(1);
    const worn = workshopMonth(0);
    expect(fresh.made).toBeGreaterThan(0);
    expect(worn.employment).toEqual(fresh.employment); // poor condition costs output, not headcount
    expect(worn.made / fresh.made).toBeCloseTo(BALANCE.condFloor, 2);
  });

  it('a new civ starts with the infrastructure budget at BALANCE.defaultInfraShare', () => {
    const sim = makeSim('cond-budget', 96);
    const species = [...sim.w.civs.values()][0].species;
    const civ = createCiv(sim, { species, x: 1, y: 1, quiet: true });
    expect(civ.budget.infrastructure).toBe(BALANCE.defaultInfraShare);
  });

  it('housing falls to 60 % at zero condition', () => {
    const sim = makeSim('cond-housing', 96);
    sim.runYears(60);
    const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)! as Settlement;
    s.bld[B.HUT] = 3;
    s.cond = 1;
    recomputeHousing(s);
    const full = s.housing;
    expect(full).toBeGreaterThan(0);
    s.cond = 0;
    recomputeHousing(s);
    expect(s.housing).toBeCloseTo(0.6 * full, 6);
    expect(condFactor(s)).toBeCloseTo(0.6, 10);
  });

  it('poor buildings fall more often in an earthquake; the rng draws are identical either way', () => {
    const worn = cityWithWorkshops('cond-quake', 0);
    const fresh = cityWithWorkshops('cond-quake', 255);
    const lost = (c: ReturnType<typeof cityWithWorkshops>) => c.tiles.filter((t) => !hasCondition(c.sim.w.map, t)).length;
    triggerDisaster(worn.sim, 'earthquake', worn.s.x, worn.s.y, 10);
    triggerDisaster(fresh.sim, 'earthquake', fresh.s.x, fresh.s.y, 10);
    expect(lost(worn)).toBeGreaterThan(lost(fresh));
    // chance() draws exactly once per call, and the calls are gated by the same bld map, so the next draw matches
    expect(worn.sim.rng.float()).toBe(fresh.sim.rng.float());
  });

  it('unrest settles near condUnrest × poorShare', () => {
    let u = 0;
    for (let k = 0; k < 240; k++) u = nextUnrest(u, 1, 1);
    expect(Math.abs(u - 0.15)).toBeLessThan(0.02);
  });

  it('disasterMult is 1 on empty tiles and 2.5 at zero condition', () => {
    const sim: Sim = makeSim('cond-mult', 96);
    const m = sim.w.map;
    const empty = m.bld.findIndex((v) => v === 0);
    expect(disasterMult(m, empty)).toBe(1);
    const t = empty;
    m.bld[t] = B.WORKSHOP;
    m.cond[t] = 0;
    expect(disasterMult(m, t)).toBeCloseTo(2.5, 10);
    m.cond[t] = 255;
    expect(disasterMult(m, t)).toBeCloseTo(1, 10);
    m.bld[t] = B.RUINS;
    m.cond[t] = 0;
    expect(disasterMult(m, t)).toBe(1);
    m.bld[t] = B.WORKSHOP;
    m.bldFlags[t] = BLDF.PART;
    expect(disasterMult(m, t)).toBe(1);
  });
});
