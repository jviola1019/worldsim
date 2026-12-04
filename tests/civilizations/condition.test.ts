import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { wearPerYear, conditionYearly, condFactor, conditionWord, collapseTitle, collapseHook } from '../../src/civilizations/condition';
import { placeBuilding, removeBuilding } from '../../src/civilizations/urban';
import { bldTiles } from '../../src/civilizations/territory';
import { B } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { cohortTotal } from '../../src/population/demography';
import { emptyLedger, ledgerNet } from '../../src/population/ledger';
import { BLDF, type TileMap } from '../../src/world/tilemap';
import { BALANCE } from '../../src/config/balance';
import { TICKS_PER_YEAR } from '../../src/core/time';
import type { Sim } from '../../src/sim/context';
import type { Civ, Settlement } from '../../src/sim/types';

/** A settled city with none of its own buildings left, so each test controls what stands. */
function setup() {
  const sim = makeSim('cond-wear', 96);
  sim.runYears(60);
  const s = [...sim.w.settlements.values()].find((x) => x.civId && sim.w.civs.get(x.civId)?.alive)!;
  const civ = sim.w.civs.get(s.civId)!;
  for (const i of bldTiles(sim, s.id)) removeBuilding(sim, i, false);
  civ.budget.infrastructure = 0.15;
  sim.rng.chance = () => false; // no collapse unless a test asks for it
  return { sim, s, civ, m: sim.w.map as TileMap };
}

/** Living people in a settlement, in either population mode (s.pop is only refreshed monthly, not by a collapse). */
function peopleOf(s: Settlement): number {
  return s.mode === 'cohort' ? cohortTotal(s.cohorts) : s.members.length;
}

/** Up to k tiles the city owns that carry no building, near its centre. */
function freeTiles(sim: Sim, s: Settlement, k: number): number[] {
  const m = sim.w.map;
  const out: number[] = [];
  m.forRadius(s.x, s.y, 12, (i) => {
    if (out.length < k && m.settle[i] === s.id && m.bld[i] === 0) out.push(i);
  });
  return out;
}

/** One year passes: a new tick, so the wear dither differs from last year. */
function nextYear(sim: Sim, s: Settlement, civ: Civ): void {
  sim.w.tick += TICKS_PER_YEAR;
  conditionYearly(sim, s, civ);
}

describe('building wear (condition.ts)', () => {
  it('normal buildings wear 255/80 a year and rushed twice that at the default budget', () => {
    const { civ } = setup();
    civ.budget.infrastructure = 0.15;
    expect(wearPerYear(civ, false)).toBeCloseTo(255 / 80, 10);
    expect(wearPerYear(civ, true)).toBeCloseTo(2 * (255 / 80), 10);
  });

  it('low infrastructure spending speeds wear, high spending slows it, clamped', () => {
    const { civ } = setup();
    const base = 255 / 80;
    const mult = (infra: number) => {
      civ.budget.infrastructure = infra;
      return wearPerYear(civ, false) / base;
    };
    expect(mult(0)).toBeCloseTo(1.5, 10);
    expect(mult(0.15)).toBeCloseTo(1, 10);
    expect(mult(0.6)).toBeCloseTo(0.75, 10);
  });

  it('the yearly mean loss over many buildings matches 255/80 within 2% (no rounding bias)', () => {
    const { sim, s, civ, m } = setup();
    const tiles = freeTiles(sim, s, 20);
    expect(tiles.length).toBe(20);
    for (const t of tiles) {
      placeBuilding(sim, s, B.WORKSHOP, t, 0);
      m.cond[t] = 255;
    }
    const years = 40;
    for (let y = 0; y < years; y++) nextYear(sim, s, civ);
    const mean = tiles.reduce((a, t) => a + m.cond[t], 0) / tiles.length;
    const expected = 255 - years * (255 / 80);
    expect(Math.abs(mean - expected) / expected).toBeLessThan(0.02);
  });
});

describe('conditionYearly', () => {
  it('sets DAMAGED below condPoor and clears it above', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.WORKSHOP, t, 0);
    m.cond[t] = Math.floor(BALANCE.condPoor * 255) - 5;
    nextYear(sim, s, civ);
    expect(m.bldFlags[t] & BLDF.DAMAGED).toBeTruthy();
    m.cond[t] = 255;
    nextYear(sim, s, civ);
    expect(m.bldFlags[t] & BLDF.DAMAGED).toBeFalsy();
  });

  it('a stale PART cond is never read: the city mean is the anchor alone', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.ARENA, t, 0); // footprint 2: one anchor and three PART tiles
    const part = [t + 1, t + m.w, t + m.w + 1].find((i) => m.bld[i] === B.ARENA && m.bldFlags[i] & BLDF.PART)!;
    expect(part).toBeGreaterThanOrEqual(0);
    m.cond[t] = 255; // anchor at full condition: no collapse
    m.cond[part] = 200; // stale value on a PART tile: must never be read
    nextYear(sim, s, civ);
    expect(m.bld[t]).toBe(B.ARENA);
    expect(s.cond).toBeCloseTo(m.cond[t] / 255, 10); // counting the stale 200 would give about 0.89
    expect(s.poorShare).toBe(0);
  });

  it('a collapse removes the whole footprint', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.ARENA, t, 0);
    const part = [t + 1, t + m.w, t + m.w + 1].find((i) => m.bld[i] === B.ARENA && m.bldFlags[i] & BLDF.PART)!;
    m.cond[t] = 0;
    sim.rng.chance = () => true;
    nextYear(sim, s, civ);
    expect(m.bld[t]).not.toBe(B.ARENA);
    expect(m.bld[part]).not.toBe(B.ARENA);
    expect(s.cond).toBe(1); // no standing building left
  });

  it('a collapsing house removes 0.02 of its housing in people', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.HUT, t, 0);
    m.cond[t] = 0;
    sim.rng.chance = () => true;
    const before = peopleOf(s);
    nextYear(sim, s, civ);
    expect(m.bld[t]).not.toBe(B.HUT);
    // individual mode removes whole persons (the loop stops once the target is reached), so the drop is in [target, target + 1)
    const target = 0.02 * BUILDINGS[B.HUT].housing;
    const drop = before - peopleOf(s);
    expect(drop).toBeGreaterThanOrEqual(target);
    expect(drop).toBeLessThan(target + 1);
  });

  // root cause of the round-11 ledger drift: removePeople kills people but does not record them; the caller must
  // flow() them, or the population identity loses every collapse death (tests/population/ledger.test.ts)
  it('collapse deaths are recorded in the civ ledger as disaster deaths (the population identity holds)', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.HUT, t, 0);
    m.cond[t] = 0;
    sim.rng.chance = () => true;
    const before = peopleOf(s);
    const led0 = { ...(civ.ledger ?? emptyLedger()) };
    const flow0 = s.flows.disaster;
    nextYear(sim, s, civ);
    const drop = before - peopleOf(s);
    expect(drop).toBeGreaterThan(0);
    expect(ledgerNet(led0, civ.ledger!)).toBeCloseTo(-drop, 9);
    expect(s.flows.disaster - flow0).toBeCloseTo(drop, 9);
  });

  it('the audit hook reports each collapsed building with its rushed flag, read before the flag is cleared', () => {
    const { sim, s, civ, m } = setup();
    const [t, u] = freeTiles(sim, s, 2);
    placeBuilding(sim, s, B.HUT, t, 0);
    placeBuilding(sim, s, B.HUT, u, 0);
    m.bldFlags[t] |= BLDF.RUSHED;
    m.cond[t] = 0;
    m.cond[u] = 0;
    sim.rng.chance = () => true;
    const seen: boolean[] = [];
    collapseHook.onCollapse = (rushed) => seen.push(rushed);
    try {
      nextYear(sim, s, civ);
    } finally {
      collapseHook.onCollapse = null;
    }
    expect(seen.sort()).toEqual([false, true]);
  });

  it('a collapsing building with no housing removes nobody', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.WORKSHOP, t, 0);
    m.cond[t] = 0;
    sim.rng.chance = () => true;
    const before = peopleOf(s);
    nextYear(sim, s, civ);
    expect(m.bld[t]).not.toBe(B.WORKSHOP);
    expect(peopleOf(s)).toBe(before);
  });

  it('a RUINS tile with a stale cond is ignored: not counted, not collapsed', () => {
    const { sim, s, civ, m } = setup();
    const [t] = freeTiles(sim, s, 1);
    placeBuilding(sim, s, B.WORKSHOP, t, 0);
    removeBuilding(sim, t, true);
    expect(m.bld[t]).toBe(B.RUINS);
    m.cond[t] = 5; // would collapse if it were read
    sim.rng.chance = () => true;
    nextYear(sim, s, civ);
    expect(m.bld[t]).toBe(B.RUINS);
    expect(m.cond[t]).toBe(5);
    expect(s.cond).toBe(1);
  });

  it('a city with no buildings keeps cond 1', () => {
    const { sim, s, civ } = setup();
    nextYear(sim, s, civ);
    expect(s.cond).toBe(1);
    expect(s.poorShare).toBe(0);
  });
});

describe('condFactor', () => {
  it('is 1 at or above condPoor and 0.6 at zero condition', () => {
    const at = (c: number) => condFactor({ cond: c } as Settlement);
    expect(at(BALANCE.condPoor)).toBe(1);
    expect(at(1)).toBe(1);
    expect(at(0)).toBeCloseTo(0.6, 10);
    expect(at(BALANCE.condPoor / 2)).toBeCloseTo(0.8, 10);
  });
});

describe('conditionWord', () => {
  it('names a city condition by band: Good 0.7+, Fair 0.5+, Poor from condPoor, Failing below', () => {
    expect(conditionWord(0.8)).toBe('Good');
    expect(conditionWord(0.6)).toBe('Fair');
    expect(conditionWord(0.4)).toBe('Poor');
    expect(conditionWord(0.2)).toBe('Failing');
  });
});

describe('collapse headline copy', () => {
  it('names the building that fell, or counts the buildings when several fell', () => {
    expect(collapseTitle('Kesh', [B.TENEMENT])).toBe(`${BUILDINGS[B.TENEMENT].name} collapse in Kesh`);
    expect(collapseTitle('Kesh', [B.TENEMENT, B.HOUSE, B.HOUSE])).toBe('3 buildings collapse in Kesh');
  });

  it('an unknown building id names no building instead of throwing (final fix)', () => {
    expect(collapseTitle('Kesh', [987654])).toBe('A building collapse in Kesh');
  });
});
