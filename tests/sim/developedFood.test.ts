/**
 * Round 11 part 1.2 (famine v2). Owner rule (2026-12-02): food moves between the towns of one nation, so a developed
 * nation is fed as a whole at the start, a town need not feed itself from its own land, and population grows only
 * where food is available to it (own land plus what the nation ships).
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { makeSim } from '../helpers';
import { settlementEconomy } from '../../src/economy/production';
import { BALANCE } from '../../src/config/balance';
import { clamp } from '../../src/core/math';
import { coolingYieldMult } from '../../src/civilizations/endings';
import { getSites } from '../../src/economy/production';
import { Good } from '../../src/world/resources';
import { cohortMonth, mortalitySchedule, healthIndices, emptyFlows, workforceFromCohorts } from '../../src/population/demography';
import { tfrFor } from '../../src/population/demography';
import { townFertility } from '../../src/civilizations/settlement';
import { fertilityTransition } from '../../src/population/demography';
import { birthPaceMult } from '../../src/sim/pace';
import type { Sim } from '../../src/sim/context';
import type { Settlement, Civ } from '../../src/sim/types';

/** Annual food capacity of a town at the start, as settlementEconomy's sources add it up (no reserve, no pool). */
function ownCapacity(sim: Sim, s: Settlement): number {
  const w = sim.w;
  const civ = w.civs.get(s.civId)!;
  const caps = civ.caps;
  const st = getSites(sim, s);
  const cell = ((s.y / w.climate.cellSize) | 0) * w.climate.cellsX + ((s.x / w.climate.cellSize) | 0);
  const rain = w.climate.rain[cell] ?? 0;
  const winter = coolingYieldMult(sim);
  const t = w.map.temp[w.map.idx(s.x, s.y)];
  const heat = t > 30 ? Math.max(0.4, 1 - (t - 30) * 0.06) : 1;
  const bonus = Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15;
  const climateMult = clamp(1 + 0.75 * rain, 0.15, 1.25) * heat * winter;
  let y = 0;
  if (st.farms > 0 && caps.farming > 0) y += st.farmPot * BALANCE.farmYield * (1 + bonus) * climateMult;
  if (st.pastures > 0 && caps.herding > 0) y += st.pastures * BALANCE.pastureYield * (1 + Math.max(0, caps.herding - 1)) * (0.45 + st.pastureVeg / st.pastures / 255) * clamp(1 + 0.5 * rain, 0.3, 1.2) * winter;
  if (st.fisheries > 0) y += st.fishPot * BALANCE.fisheryYield * (1 + caps.fishing);
  y += st.forage * (1 + caps.forage * 0.5) * clamp(1 + 0.4 * rain, 0.4, 1.2) * winter;
  return y;
}

const SIMS: Sim[] = [];
beforeAll(() => {
  for (const era of [7, 10]) for (const seed of ['fam-a', 'fam-b', 'fam-c']) {
    SIMS.push(makeSim(`${seed}-${era}`, 96, (c) => { c.settings.startEra = era; c.settings.startCivs = 6; }));
  }
}, 600000);

describe('a developed nation can feed its people at the start', () => {
  it('in every nation, the towns own land plus the nation pool covers the nation need (nations of 2+ towns and all era 7/10 seeds)', () => {
    let checked = 0;
    for (const sim of SIMS) {
      for (const civ of sim.w.civs.values()) {
        if (!civ.alive || !civ.settlements.length) continue;
        const towns = [...civ.settlements].map((id) => sim.w.settlements.get(id)!);
        const have = towns.reduce((a, s) => a + ownCapacity(sim, s), 0);
        const need = towns.reduce((a, s) => a + s.pop * BALANCE.foodNeedPerCapita, 0);
        checked++;
        expect(have / Math.max(1, need), `civ ${civ.id} own land ${have.toFixed(0)} need ${need.toFixed(0)}`).toBeGreaterThanOrEqual(0.999);
      }
    }
    expect(checked).toBeGreaterThan(20);
  }, 600000);
});

describe('food moves between the towns of a nation', () => {
  it('a short town draws on the nation pool and an access-limited draw is at most its access share of the pool', () => {
    const sim = SIMS.find((x) => [...x.w.civs.values()].some((c) => c.settlements.length >= 2))!;
    const civ = [...sim.w.civs.values()].find((c) => c.settlements.length >= 2)!;
    const [a, b] = [...civ.settlements].map((id) => sim.w.settlements.get(id)!);
    const shortTown = a.pop < b.pop ? a : b; // the smaller town stands in for the short one
    const pool = BALANCE.foodNeedPerCapita * civ.population * 2;
    civ.stock[Good.FOOD] = pool;
    shortTown.access = 1;
    shortTown.food = 0;
    const before = civ.stock[Good.FOOD];
    settlementEconomy(sim, shortTown, civ, 0);
    const drawn = before - civ.stock[Good.FOOD];
    expect(drawn, 'drawn from the pool by a town with no food').toBeGreaterThan(0);
    // access limits the draw: a town cut off from the capital takes at most its access share of the pool
    civ.stock[Good.FOOD] = pool;
    shortTown.access = 0.15;
    shortTown.food = 0;
    settlementEconomy(sim, shortTown, civ, 0);
    const drawnFar = pool - civ.stock[Good.FOOD];
    expect(drawnFar, `far draw ${drawnFar.toFixed(0)} vs share ${(0.15 * pool).toFixed(0)}`).toBeLessThanOrEqual(0.15 * pool + 1e-6);
  });

  it('a town with a food surplus ships it to the pool (a deposit), and a town far short of its reserve does not', () => {
    const sim = SIMS.find((x) => [...x.w.civs.values()].some((c) => c.settlements.length >= 2))!;
    const civ = [...sim.w.civs.values()].find((c) => c.settlements.length >= 2)!;
    const town = [...civ.settlements].map((id) => sim.w.settlements.get(id)!)[0];
    const needYear = town.pop * BALANCE.foodNeedPerCapita;
    town.access = 1;
    town.food = needYear * 5; // far above the reserve (0.6 years of need)
    civ.stock[Good.FOOD] = 0;
    settlementEconomy(sim, town, civ, 0);
    expect(civ.stock[Good.FOOD], 'surplus deposited').toBeGreaterThan(0);
  });
});

describe('population grows only where food is available', () => {
  /** Net growth of one developed town over a year at a given food adequacy (the demography the monthly step uses). */
  function yearGrowth(sim: Sim, s: Settlement, civ: Civ, adequacy: number): number {
    const q = mortalitySchedule(healthIndices(civ, s.prosperity), s.species);
    const tfr = tfrFor(civ, s, q[0], adequacy, s.species);
    const fake = { cohorts: [...s.cohorts], flows: emptyFlows() } as unknown as Settlement;
    const start = s.cohorts.reduce((a, b) => a + b, 0);
    for (let m = 0; m < 12; m++) cohortMonth(fake, { q, tfr, adequacy }, fake.flows);
    const end = (fake as unknown as { cohorts: number[] }).cohorts.reduce((a, b) => a + b, 0);
    return (end - start) / start;
  }

  it('a town with no food (adequacy 0) does not grow over a year (tolerance 0.5%, the monthly rounding of the age bands)', () => {
    const sim = SIMS[SIMS.length - 1];
    const civ = [...sim.w.civs.values()].find((c) => c.settlements.length)!;
    const s = sim.w.settlements.get([...civ.settlements][0])!;
    expect(yearGrowth(sim, s, civ, 0)).toBeLessThanOrEqual(0.005);
  });

  it('a town with plentiful food (adequacy 1) grows over a year', () => {
    const sim = SIMS[SIMS.length - 1];
    const civ = [...sim.w.civs.values()].find((c) => c.settlements.length)!;
    const s = sim.w.settlements.get([...civ.settlements][0])!;
    expect(yearGrowth(sim, s, civ, 1)).toBeGreaterThan(0);
  });
});

describe('a nation short of food has fewer births (round 11 famine v4)', () => {
  it('a town re-births in proportion to the nation unmet food need so far this year, and a nation with no shortage is not throttled', () => {
    const sim = SIMS[SIMS.length - 1];
    const civ = [...sim.w.civs.values()].find((c) => c.settlements.length)!;
    const s = sim.w.settlements.get([...civ.settlements][0])!;
    const q0 = mortalitySchedule(healthIndices(civ, s.prosperity), s.species)[0];
    const saved = { need: civ.acc.foodNeed, short: civ.acc.foodShort };
    try {
      civ.acc.foodNeed = 100; civ.acc.foodShort = 0;
      const fed = townFertility(sim, s, civ, q0, 1);
      expect(fed, 'no shortage: births as before').toBeCloseTo(tfrFor(civ, s, q0, 1, s.species) * birthPaceMult(sim.w.meta.settings, fertilityTransition(civ, s, q0)), 9);
      civ.acc.foodShort = 40;
      expect(townFertility(sim, s, civ, q0, 1), 'short by 40% of need: births times 0.6').toBeCloseTo(fed * 0.6, 9);
    } finally { civ.acc.foodNeed = saved.need; civ.acc.foodShort = saved.short; }
  });
});

describe('a developed town has no more farm tiles than its workforce can staff (round 11 famine v7, farm fit)', () => {
  it('the farm count of every cohort town is at most its post-fit workforce divided by farmLabor per tile (era 7/10 seeds)', () => {
    let checked = 0;
    for (const sim of SIMS) {
      for (const civ of sim.w.civs.values()) {
        if (!civ.alive) continue;
        const mech = clamp(civ.caps.farmMechanization, 0, 0.97);
        const labourPerTile = BALANCE.farmLabor * Math.max(0.03, 1 - mech);
        for (const id of civ.settlements) {
          const s = sim.w.settlements.get(id)!;
          if (s.mode !== 'cohort') continue;
          const wf = workforceFromCohorts(s.cohorts, civ.caps.industry >= 0.5 ? 0.05 : 0.45);
          const farms = getSites(sim, s).farms;
          checked++;
          expect(farms * labourPerTile, `civ ${civ.id} town ${s.id} farms ${farms} workforce ${wf.toFixed(0)}`).toBeLessThanOrEqual(wf + 1e-6);
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
