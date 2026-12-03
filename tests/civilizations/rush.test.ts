import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { rushPropensity, rushPressure, worstBuilding, hasCondition } from '../../src/civilizations/condition';
import { planConstruction, progressConstruction, placeBuilding, removeBuilding } from '../../src/civilizations/urban';
import { transferSettlement, logRushChange } from '../../src/civilizations/settlement';
import { triggerDisaster } from '../../src/world/environment';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import { GOOD_COUNT } from '../../src/world/resources';
import { BLDF, type TileMap } from '../../src/world/tilemap';
import { BALANCE } from '../../src/config/balance';
import type { Civ, Institutions, Settlement } from '../../src/sim/types';
import type { Sim } from '../../src/sim/context';

const COMMAND: Partial<Institutions> = { centralization: 0.9, stateEconomy: 0.9, militaryInfluence: 0.5, ruleOfLaw: 0.2, liberties: 0.1, competition: 0.1 };
const DEMOCRACY: Partial<Institutions> = { centralization: 0.3, stateEconomy: 0.2, militaryInfluence: 0.1, ruleOfLaw: 0.9, liberties: 0.9, competition: 0.9 };

/** A settled city with its own buildings cleared, a rich treasury and no wear, so each test controls what happens. */
function setup() {
  const sim = makeSim('rush-test', 96);
  sim.runYears(60);
  const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
  const civ = sim.w.civs.get(s.civId)!;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  civ.stock.fill(1e6);
  s.pop = 1000;
  s.housing = 800; // overflowing: pressure (1000 - 800) / 1000 / 0.15 = 1.33
  s.capital = false;
  s.construction = null;
  s.planRetryTick = undefined;
  return { sim, s, civ, m: sim.w.map as TileMap };
}

function setInst(civ: Civ, inst: Partial<Institutions>) {
  civ.inst = { ...civ.inst, ...inst };
  civ.ethos = undefined;
}

/** Drive the current project to completion with plenty of builders. */
function finish(sim: Sim, s: Settlement, civ: Civ): void {
  for (let k = 0; k < 500 && s.construction; k++) progressConstruction(sim, s, civ, 1000);
  expect(s.construction).toBeNull();
}

describe('rush propensity and pressure (condition.ts)', () => {
  it('a command state rushes more than a rule-of-law democracy', () => {
    const { civ } = setup();
    civ.ethos = undefined;
    setInst(civ, COMMAND);
    expect(rushPropensity(civ)).toBeGreaterThan(1);
    setInst(civ, DEMOCRACY);
    expect(rushPropensity(civ)).toBeLessThan(0.3);
  });

  it('ethos scales propensity: expansionist 1.3x, traditionalist 0.7x', () => {
    const { civ } = setup();
    setInst(civ, COMMAND);
    civ.ethos = undefined;
    const base = rushPropensity(civ);
    civ.ethos = { key: 'expansionist', since: 0, strength: 1 };
    expect(rushPropensity(civ)).toBeCloseTo(base * 1.3, 10);
    civ.ethos = { key: 'traditionalist', since: 0, strength: 1 };
    expect(rushPropensity(civ)).toBeCloseTo(base * 0.7, 10);
  });

  it('a disaster that destroyed buildings keeps pressure at 1 for five years', () => {
    const { sim, s } = setup();
    s.housing = s.pop; // no overflow: only the rebuild window counts
    s.rebuildUntil = sim.year + 5;
    expect(rushPressure(sim, s)).toBe(1);
    s.rebuildUntil = sim.year - 1;
    expect(rushPressure(sim, s)).toBe(0);
  });

  it('rushPressure counts capital growth above 3 %/yr', () => {
    const { sim, s } = setup();
    s.housing = s.pop; // no overflow: only the capital's growth counts
    s.capital = true;
    s.popYearAgo = 960; // +4.2 % a year
    expect(rushPressure(sim, s)).toBeGreaterThanOrEqual(1);
    s.popYearAgo = 990; // +1 % a year
    expect(rushPressure(sim, s)).toBeLessThan(1);
  });
});

describe('rushed construction (urban.ts planner)', () => {
  it('a crowded city of a command state starts a rushed project; it completes at 55 % with RUSHED', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, COMMAND);
    planConstruction(sim, s, civ);
    expect(s.construction).not.toBeNull();
    expect(s.construction!.rush).toBe(true);
    expect(s.rushing).toBe(true);
    const tile = s.construction!.tile;
    finish(sim, s, civ);
    expect(m.cond[tile]).toBe(Math.round(BALANCE.rushStart * 255));
    expect(m.bldFlags[tile] & BLDF.RUSHED).toBeTruthy();
  });

  it('a transferred city follows its new government at the next project', () => {
    const { sim, s, civ } = setup();
    setInst(civ, COMMAND);
    planConstruction(sim, s, civ);
    expect(s.construction!.rush).toBe(true);
    const to = [...sim.w.civs.values()].find((c) => c.alive && c.id !== civ.id)!;
    setInst(to, DEMOCRACY);
    transferSettlement(sim, s, to, 'test annexation', true);
    expect(s.transferredYear).toBe(sim.year);
    // transfer cancels the project in progress (existing behaviour), so the next plan is made by the new government
    expect(s.construction).toBeNull();
    s.pop = 1000;
    s.housing = 800;
    planConstruction(sim, s, to);
    expect(s.construction).not.toBeNull();
    expect(s.construction!.rush).toBeFalsy();
    expect(s.rushing).toBe(false);
  });

  it('rush_start and rush_end are logged once per change, the end naming new rulers within a year of a transfer', () => {
    const { sim, s } = setup();
    s.rushing = true;
    s.rushingLogged = false;
    expect(logRushChange(sim, s)?.type).toBe('rush_start');
    expect(logRushChange(sim, s)).toBeUndefined();
    s.rushing = false;
    expect(logRushChange(sim, s)?.title).toBe(`${s.name} ends its rushed building programme`);
    s.rushing = false;
    s.rushingLogged = true;
    s.transferredYear = sim.year;
    expect(logRushChange(sim, s)?.title).toBe(`${s.name} ends its rushed building programme under its new rulers`);
  });

  it('the planner offers repair for a building below 50 % and restores it to 90 %', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    s.pop = 10;
    s.housing = 100;
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    m.cond[tile] = Math.round(0.3 * 255);
    expect(worstBuilding(sim, s)).toBe(tile);
    planConstruction(sim, s, civ);
    expect(s.construction).toMatchObject({ tile, upgrade: true, repair: true });
    expect(s.construction!.rush).toBeFalsy();
    const before = s.works?.repaired ?? 0; // the 60 years of setup may already have repaired something
    finish(sim, s, civ);
    expect(m.cond[tile]).toBe(Math.round(BALANCE.repairRestore * 255));
    expect(m.bld[tile]).toBe(B.HUT);
    expect(s.works?.repaired).toBe(before + 1);
  });

  it('renovation clears RUSHED, repair keeps it', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    m.bldFlags[tile] |= BLDF.RUSHED;
    m.cond[tile] = Math.round(0.3 * 255);
    s.construction = { type: B.HUT, tile, progress: 0, need: new Array(GOOD_COUNT).fill(0), labor: 1, upgrade: true, repair: true };
    finish(sim, s, civ);
    expect(m.bldFlags[tile] & BLDF.RUSHED).toBeTruthy();
    s.construction = { type: B.HUT, tile, progress: 0, need: new Array(GOOD_COUNT).fill(0), labor: 1, upgrade: true, renovate: true };
    finish(sim, s, civ);
    expect(m.bldFlags[tile] & BLDF.RUSHED).toBe(0);
    expect(m.cond[tile]).toBe(255);
  });

  it('a repair job whose building collapsed is cancelled', () => {
    const { sim, s, civ, m } = setup();
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    m.cond[tile] = Math.round(0.3 * 255);
    s.construction = { type: B.HUT, tile, progress: 0, need: new Array(GOOD_COUNT).fill(0), labor: 1, upgrade: true, repair: true };
    removeBuilding(sim, tile, true);
    expect(hasCondition(m, tile)).toBe(false);
    const before = s.works?.repaired ?? 0;
    progressConstruction(sim, s, civ, 10);
    expect(s.construction).toBeNull();
    expect(s.works?.repaired ?? 0).toBe(before);
  });

  it('rush and repair fields survive a v2 save round-trip', () => {
    const { sim, s, civ } = setup();
    setInst(civ, COMMAND);
    planConstruction(sim, s, civ);
    s.rebuildUntil = sim.year + 5;
    s.popYearAgo = 900;
    s.works = { built: 1, builtUp: 0, renovated: 0, redeveloped: 0, repaired: 2 };
    const w2 = decodeWorld(encodeWorld(sim.w));
    const s2 = w2.settlements.get(s.id)!;
    expect(s2.rebuildUntil).toBe(s.rebuildUntil);
    expect(s2.popYearAgo).toBe(900);
    expect(s2.rushing).toBe(true);
    expect(s2.works?.repaired).toBe(2);
    expect(s2.construction?.rush).toBe(true);
  });
});

describe('disasters and sacks set the rebuild window', () => {
  it('a disaster that destroys a city building makes it rush-eligible for five years', () => {
    const { sim, s, m } = setup();
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    triggerDisaster(sim, 'meteor', m.xOf(tile), m.yOf(tile), 1, false);
    expect(hasCondition(m, tile)).toBe(false);
    expect(s.rebuildUntil).toBe(sim.year + 5);
  });
});

/** A tile the city owns with no building, near its centre. */
function freeTile(sim: Sim, s: Settlement): number {
  const m = sim.w.map;
  let found = -1;
  m.forRadius(s.x, s.y, 12, (i) => {
    if (found < 0 && m.settle[i] === s.id && m.bld[i] === 0 && !m.bldFlags[i]) found = i;
  });
  if (found < 0) throw new Error('no free tile in the test city');
  return found;
}
