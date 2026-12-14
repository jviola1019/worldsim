import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { rushPropensity, rushPressure, rushReason, worstBuilding, hasCondition, REBUILD_YEARS } from '../../src/civilizations/condition';
import { siegeTick } from '../../src/military/war';
import { planConstruction, progressConstruction, placeBuilding, removeBuilding } from '../../src/civilizations/urban';
import { transferSettlement, logRushChange } from '../../src/civilizations/settlement';
import { triggerDisaster } from '../../src/world/environment';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { GOOD_COUNT } from '../../src/world/resources';
import { BLDF, type TileMap } from '../../src/world/tilemap';
import { BALANCE } from '../../src/config/balance';
import { Good } from '../../src/world/resources';
import type { Army, Civ, Institutions, Settlement, War } from '../../src/sim/types';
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

/** Adopt a building's technology for the test civ (the planner only builds unlocked types). */
function unlock(civ: Civ, building: number) {
  if (!civ.unlocked.includes(building)) civ.unlocked.push(building);
}

/**
 * Set the nation's government. Owner 2026-12-14 (R-C7): the rush lean comes from ethos only, so the fixtures carry a
 * matching ethos: the command state is expansionist (lean above 1), the democracy traditionalist (lean below 1).
 */
function setInst(civ: Civ, inst: Partial<Institutions>) {
  civ.inst = { ...civ.inst, ...inst };
  civ.ethos = inst === COMMAND ? { key: 'expansionist', since: 0, strength: 1 } : inst === DEMOCRACY ? { key: 'traditionalist', since: 0, strength: 1 } : undefined;
}

/** Drive the current project to completion with plenty of builders. */
function finish(sim: Sim, s: Settlement, civ: Civ): void {
  for (let k = 0; k < 500 && s.construction; k++) progressConstruction(sim, s, civ, 1000);
  expect(s.construction).toBeNull();
}

describe('rush propensity and pressure (condition.ts)', () => {
  it('owner 2026-12-14 (R-C7): propensity comes from ethos only; government institutions do not change it', () => {
    const { civ } = setup();
    civ.ethos = undefined;
    civ.inst = { ...civ.inst, ...COMMAND };
    const command = rushPropensity(civ);
    civ.inst = { ...civ.inst, ...DEMOCRACY };
    expect(rushPropensity(civ)).toBe(command);
    expect(command).toBeCloseTo(BALANCE.rushBase, 10);
  });

  it('only an expansionist or militarist nation leans past 1', () => {
    const { civ } = setup();
    for (const key of ['expansionist', 'militarist'] as const) {
      civ.ethos = { key, since: 0, strength: 1 };
      expect(rushPropensity(civ)).toBeGreaterThan(1);
    }
    for (const key of ['traditionalist', 'ecological', 'mercantile', 'egalitarian'] as const) {
      civ.ethos = { key, since: 0, strength: 1 };
      expect(rushPropensity(civ)).toBeLessThan(1);
    }
  });

  it.each([
    ['expansionist', 1.3],
    ['traditionalist', 0.7],
    ['militarist', 1.3],
    ['ecological', 0.7],
  ])('ethos scales propensity: %s is %sx', (key, mult) => {
    const { civ } = setup();
    setInst(civ, COMMAND);
    civ.ethos = undefined;
    const base = rushPropensity(civ);
    civ.ethos = { key: key as NonNullable<Civ['ethos']>['key'], since: 0, strength: 1 };
    expect(rushPropensity(civ)).toBeCloseTo(base * mult, 10);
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

  it('homelessness alone never rushes a nation whose lean is ≤ 1: pressure is capped at 1, so a traditionalist (0.56) nation does not rush (owner decision 2026-12-04)', () => {
    const { sim, s, civ } = setup();
    s.pop = 1000;
    s.housing = 400; // homeless share 0.6: uncapped pressure 4
    civ.ethos = { key: 'traditionalist', since: 0, strength: 1 };
    expect(rushPropensity(civ)).toBeCloseTo(BALANCE.rushBase * 0.7, 10);
    expect(rushPressure(sim, s)).toBe(1);
    planConstruction(sim, s, civ);
    expect(s.construction).not.toBeNull();
    expect(s.construction!.rush).toBeFalsy();
    expect(s.rushing).toBe(false);
  });

  it('a booming capital rushes at propensity 0.8: the boom term is not capped (owner decision covers homelessness only, R-C5)', () => {
    const { sim, s, civ } = setup();
    s.pop = 1000;
    s.housing = 1000; // no overflow: only the capital's growth (+4.2 % a year, pressure 1.389 uncapped) counts
    s.capital = true;
    s.popYearAgo = 960;
    civ.ethos = undefined;
    expect(rushPropensity(civ)).toBeCloseTo(0.8, 10);
    expect(rushPressure(sim, s)).toBeCloseTo(1 / 0.72, 6); // (1000 / 960 - 1) / 0.03
    planConstruction(sim, s, civ);
    expect(s.construction!.rush).toBe(true);
  });

  it('R-C7: a nation whose own lean is above 1 (expansionist) still rushes under full homelessness pressure', () => {
    const { sim, s, civ } = setup();
    s.pop = 1000;
    s.housing = 400;
    civ.ethos = { key: 'expansionist', since: 0, strength: 1 };
    expect(rushPropensity(civ)).toBeGreaterThan(1);
    planConstruction(sim, s, civ);
    expect(s.construction!.rush).toBe(true);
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
    expect(logRushChange(sim, s)?.title).toBe(`${s.name} rushes new buildings as ${rushReason(sim, s)}`);
    expect(logRushChange(sim, s)).toBeUndefined();
    s.rushing = false;
    expect(logRushChange(sim, s)?.title).toBe(`${s.name} ends its rushed building programme`);
    s.rushing = false;
    s.rushingLogged = true;
    s.transferredYear = sim.year;
    expect(logRushChange(sim, s)?.title).toBe(`${s.name}'s new rulers halt the rushed building programme`);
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

  it('owner 2026-12-14 (B5 root cause): a building the nation cannot afford to repair does not block the city\'s other repairs', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    s.pop = 10;
    s.housing = 100;
    const hut = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, hut, 1);
    const uni = freeTile(sim, s);
    placeBuilding(sim, s, B.UNIVERSITY, uni, 1);
    m.cond[hut] = Math.round(0.3 * 255);
    m.cond[uni] = Math.round(0.05 * 255); // the worst, and it needs metal
    civ.stock[Good.METAL] = 0;
    civ.caps.industry = 0; // no concrete to stand in for metal
    expect(worstBuilding(sim, s)).toBe(uni);
    planConstruction(sim, s, civ);
    expect(s.construction).toMatchObject({ tile: hut, repair: true });
  });

  it('with metal in stock the worst building is repaired first, as before', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    s.pop = 10;
    s.housing = 100;
    const hut = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, hut, 1);
    const uni = freeTile(sim, s);
    placeBuilding(sim, s, B.UNIVERSITY, uni, 1);
    m.cond[hut] = Math.round(0.3 * 255);
    m.cond[uni] = Math.round(0.05 * 255);
    planConstruction(sim, s, civ);
    expect(s.construction).toMatchObject({ tile: uni, repair: true });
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

describe('planner order and rush flags (fix round)', () => {
  it('a crowded city with a failing building builds housing, not the repair', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    unlock(civ, B.HOUSE);
    s.pop = 1000;
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1); // adds housing, so set the shortfall after it
    s.housing = 1163; // pressure pop/housing = 0.86: above the 0.85 housing threshold
    m.cond[tile] = Math.round(0.3 * 255);
    planConstruction(sim, s, civ);
    expect(s.construction).not.toBeNull();
    expect(s.construction!.repair).toBeFalsy();
    expect(BUILDINGS[s.construction!.type].category).toBe('residential');
  });

  it('a city with a food deficit of 0.1 plants the farm, not the repair', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    unlock(civ, B.FARM);
    civ.caps.farming = 1;
    civ.acc.foodNeed = 100;
    civ.acc.foodShort = 15; // national deficit 0.15, offered as 0.8 x 0.15 = 0.12 of local need
    s.pop = 10;
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    s.housing = 100;
    m.cond[tile] = Math.round(0.3 * 255);
    planConstruction(sim, s, civ);
    expect(s.construction).not.toBeNull();
    expect(s.construction!.repair).toBeFalsy();
    expect(s.construction!.type).toBe(B.FARM);
  });

  it('a command state never rushes a repair, even under rush pressure', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, COMMAND);
    s.pop = 10;
    s.housing = 100;
    s.rebuildUntil = sim.year + 5; // rush pressure 1, propensity above 1
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    m.cond[tile] = Math.round(0.3 * 255);
    planConstruction(sim, s, civ);
    expect(s.construction!.repair).toBe(true);
    expect(s.construction!.rush).toBeFalsy();
  });

  it('a rushing city that starts a repair keeps rushing and logs no rush_end', () => {
    const { sim, s, civ, m } = setup();
    setInst(civ, DEMOCRACY);
    s.pop = 10;
    s.housing = 100;
    s.rushing = true;
    s.rushingLogged = true;
    const tile = freeTile(sim, s);
    placeBuilding(sim, s, B.HUT, tile, 1);
    m.cond[tile] = Math.round(0.3 * 255);
    planConstruction(sim, s, civ);
    expect(s.construction!.repair).toBe(true);
    expect(s.rushing).toBe(true);
    expect(logRushChange(sim, s)).toBeUndefined();
  });

  it('two rush flips inside one year log nothing (only the yearly sample is compared)', () => {
    const { sim, s } = setup();
    s.rushingLogged = false;
    s.rushing = true;
    s.rushing = false;
    expect(logRushChange(sim, s)).toBeUndefined();
    expect(s.rushingLogged).toBe(false);
  });
});

describe('rushReason names the largest term, a tie going to the rebuild (final fix)', () => {
  it('a capped overflow ties with a rebuild window: the feed says it rebuilds, not that the city overflows', () => {
    const { sim, s } = setup();
    s.pop = 1000;
    s.housing = 800; // overflow 1 after the cap
    s.rebuildUntil = sim.year + 5; // rebuild 1
    expect(rushPressure(sim, s)).toBe(1);
    expect(rushReason(sim, s)).toBe('it rebuilds');
  });

  it('a capital booming strictly above the overflow names the boom', () => {
    const { sim, s } = setup();
    s.capital = true;
    s.housing = s.pop; // no overflow
    s.popYearAgo = s.pop / 1.045; // growth 4.5 %/yr: boom 1.5
    expect(rushReason(sim, s)).toBe('the capital booms');
  });
});

describe('a sack marks the city for rebuilding (war.ts siegeTick)', () => {
  it('a sacked city gets rebuildUntil = year + REBUILD_YEARS', () => {
    const sim = makeSim('sack-test', 96, (c) => { c.settings.startEra = 4; });
    sim.runYears(20);
    const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
    const defender = sim.w.civs.get(s.civId)!;
    const attacker = [...sim.w.civs.values()].find((c) => c.id !== defender.id && c.alive)!;
    // one attacking army at the walls, its siege already complete: the next tick sacks the city
    const war = { id: 990001, name: 'test war', attackers: [attacker.id], defenders: [defender.id], occupied: [], score: 0, end: undefined, casualties: {} } as unknown as War;
    sim.w.wars.set(war.id, war);
    const a = { id: 990002, civId: attacker.id, kind: 'army', manpower: 500, equipment: 1, training: 1, morale: 1, supply: 1, tier: 1, generalId: 0, x: s.x, y: s.y, state: 'sieging', targetId: s.id, targetKind: 'settlement', siege: 1, siegeTicks: 0, path: [] } as unknown as Army;
    siegeTick(sim, a, attacker, war);
    expect(s.occupiedBy).toBe(attacker.id);
    expect(s.rebuildUntil).toBe(sim.year + REBUILD_YEARS);
  });
});
