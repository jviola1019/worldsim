/**
 * Round 11 art Task 5: a lighthouse cheapens sea routes between its port and lifts fisheries in its city; a mint
 * cheapens every route of its nation. Route costs are set once a year by tradeYearly, so the tests compare the cost
 * with and without the building on the same world rather than against a hard-coded number.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { tradeYearly } from '../../src/economy/trade';
import { fisheryYieldYear } from '../../src/economy/production';
import { atWarWith, hasTreaty } from '../../src/politics/diplomacy';
import { BALANCE } from '../../src/config/balance';
import { GOOD_COUNT } from '../../src/world/resources';
import type { Civ, Settlement, TradeRoute } from '../../src/sim/types';
import type { Simulation } from '../../src/sim/simulation';

type Setup = { sim: Simulation; a: Civ; b: Civ; sa: Settlement; sb: Settlement };

/** The first two nations at peace (no war, embargo or autarky) that each have a settlement. */
function peacefulPair(seed: string): Setup | null {
  // a developed start (as fossilFuel.test.ts): the default empty start has no settlement to trade from yet
  const sim = makeSim(seed, 96, (c) => { c.settings.startEra = 7; });
  sim.runYears(2);
  const civs = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length && c.policies.trade !== 'autarky');
  for (const a of civs) for (const b of civs) {
    if (a === b || atWarWith(sim, a.id, b.id) || hasTreaty(sim, a.id, b.id, 'embargo')) continue;
    if (b.policies.trade === 'autarky') continue;
    const sa = sim.w.settlements.get(a.settlements[0]);
    const sb = sim.w.settlements.get(b.settlements[0]);
    if (sa && sb) return { sim, a, b, sa, sb };
  }
  return null;
}

/** A trade route between the two nations' settlements. tradeYearly reprices it on each call. */
function addRoute({ sim, a, b, sa, sb }: Setup, mode: TradeRoute['mode']): TradeRoute {
  const r: TradeRoute = {
    id: ++sim.w.ids.route, a: sa.id, b: sb.id, civA: a.id, civB: b.id, path: [], mode, length: 50,
    cost: 0, capacity: 0, volume: 0, flows: new Array(GOOD_COUNT).fill(0), established: sim.year, active: true, blockedUntil: 0,
  };
  sim.w.routes.set(r.id, r);
  return r;
}

/** Reprice every route for the year and return this route's cost. */
function costOf(sim: Simulation, r: TradeRoute): number {
  tradeYearly(sim);
  expect(r.cost).toBeGreaterThan(0);
  return r.cost;
}

describe('lighthouses cheapen sea routes', () => {
  it('a sea route costs lighthouseSeaCost times as much when its port city has a lighthouse', () => {
    const s = peacefulPair('lh-a')!;
    const r = addRoute(s, 'sea');
    const base = costOf(s.sim, r);
    s.sa.bld[B.LIGHTHOUSE] = 1;
    expect(costOf(s.sim, r) / base).toBeCloseTo(BALANCE.lighthouseSeaCost, 9);
  });

  it('a lighthouse at either port counts', () => {
    const s = peacefulPair('lh-b')!;
    const r = addRoute(s, 'sea');
    const base = costOf(s.sim, r);
    s.sb.bld[B.LIGHTHOUSE] = 1;
    expect(costOf(s.sim, r) / base).toBeCloseTo(BALANCE.lighthouseSeaCost, 9);
  });

  it('lighthouses at both ports still discount the route once, not twice', () => {
    const s = peacefulPair('lh-c')!;
    const r = addRoute(s, 'sea');
    const base = costOf(s.sim, r);
    s.sa.bld[B.LIGHTHOUSE] = 1;
    s.sb.bld[B.LIGHTHOUSE] = 1;
    const both = costOf(s.sim, r) / base;
    expect(both).toBeCloseTo(BALANCE.lighthouseSeaCost, 9);
    expect(both).not.toBeCloseTo(BALANCE.lighthouseSeaCost ** 2, 3);
  });

  it('a land route is unchanged by a lighthouse', () => {
    const s = peacefulPair('lh-d')!;
    const r = addRoute(s, 'land');
    const base = costOf(s.sim, r);
    s.sa.bld[B.LIGHTHOUSE] = 1;
    s.sb.bld[B.LIGHTHOUSE] = 1;
    expect(costOf(s.sim, r)).toBeCloseTo(base, 9);
  });
});

describe('fisheries', () => {
  it('a city with a lighthouse lands lighthouseFishery (15%) more fish output', () => {
    const plain = fisheryYieldYear(1.2, 0.3, false);
    const lit = fisheryYieldYear(1.2, 0.3, true);
    expect(plain).toBeGreaterThan(0);
    expect(lit / plain).toBeCloseTo(1 + BALANCE.lighthouseFishery, 9);
  });
});

describe('mints cheapen trade', () => {
  it('a route of a nation with a mint costs mintTradeCost times as much, by land or sea', () => {
    for (const mode of ['land', 'sea'] as const) {
      const s = peacefulPair(`mint-${mode}`)!;
      const r = addRoute(s, mode);
      const base = costOf(s.sim, r);
      s.sa.bld[B.MINT] = 1;
      expect(costOf(s.sim, r) / base).toBeCloseTo(BALANCE.mintTradeCost, 9);
    }
  });

  it('a mint in the other nation also discounts the route', () => {
    const s = peacefulPair('mint-other')!;
    const r = addRoute(s, 'land');
    const base = costOf(s.sim, r);
    s.sb.bld[B.MINT] = 1;
    expect(costOf(s.sim, r) / base).toBeCloseTo(BALANCE.mintTradeCost, 9);
  });

  it('mints in both nations discount the route once (0.9), not 0.81', () => {
    const s = peacefulPair('mint-both')!;
    const r = addRoute(s, 'land');
    const base = costOf(s.sim, r);
    s.sa.bld[B.MINT] = 1;
    s.sb.bld[B.MINT] = 1;
    const both = costOf(s.sim, r) / base;
    expect(both).toBeCloseTo(BALANCE.mintTradeCost, 9);
    expect(both).not.toBeCloseTo(BALANCE.mintTradeCost ** 2, 3);
  });
});
