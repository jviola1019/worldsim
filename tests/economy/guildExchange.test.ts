/**
 * Round 11 art Task 6: a guild hall lifts the workshop and smithy output of its own city; a stock exchange lifts its
 * nation's investment and the capacity of its nation's trade routes (each applied once however many exchanges). The
 * tests drive the real call sites (settlementEconomy, civEconomyYearly, tradeYearly) and compare each result with and
 * without the building on the same world, rather than against a hard-coded number.
 */
import { describe, it, expect } from 'vitest';
import { makeSim, twin } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { transferSettlement } from '../../src/civilizations/settlement';
import { settlementEconomy, markSitesDirty } from '../../src/economy/production';
import { civEconomyYearly } from '../../src/economy/market';
import { tradeYearly } from '../../src/economy/trade';
import { Good, GOOD_COUNT } from '../../src/world/resources';
import { atWarWith, hasTreaty } from '../../src/politics/diplomacy';
import { BALANCE } from '../../src/config/balance';
import type { Civ, Settlement, TradeRoute } from '../../src/sim/types';
import type { Simulation } from '../../src/sim/simulation';

/** A developed world with the largest living nation's largest city, reset to a single workshop or smithy. */
function developedCity(seed: string): { sim: Simulation; s: Settlement; civ: Civ } {
  const sim = makeSim(seed, 96, (c) => { c.settings.startEra = 7; });
  sim.runYears(2);
  const s = [...sim.w.settlements.values()].filter((x) => sim.w.civs.get(x.civId)?.alive).sort((p, q) => q.pop - p.pop)[0]!;
  const civ = sim.w.civs.get(s.civId)!;
  return { sim, s, civ };
}

/**
 * One month of the city's economy with ample national stock, so every workshop and smithy runs at full capacity. It runs
 * on a copy: a month hunts herds and wears down the wild land, so a second month on the same world starts from another one.
 */
function monthOutput(base: Simulation, id: number, goods: number[], change: (sim: Simulation, s: Settlement, civ: Civ) => void = () => {}): number {
  const sim = twin(base);
  const s = sim.w.settlements.get(id)!;
  const civ = sim.w.civs.get(s.civId)!;
  change(sim, s, civ);
  civ.stock.fill(1e6);
  civ.access.fill(1);
  civ.acc.prod.fill(0);
  civ.acc.use.fill(0);
  civ.acc.want.fill(0);
  markSitesDirty(sim, s.id);
  settlementEconomy(sim, s, civ, 0);
  return goods.reduce((a, g) => a + civ.acc.prod[g], 0);
}

describe('a guild hall lifts workshop and smithy output in its own city', () => {
  it('a workshop city with a guild hall makes guildHallCrafts (20%) more goods than the same city without', () => {
    const { sim, s } = developedCity('guild-workshop');
    s.bld.fill(0);
    // enough workshops to take all the free labour: the hall's own jobs (staffed after the workshops) then cannot
    // shrink the informal sector's goods, which would otherwise confound the ratio
    s.bld[B.WORKSHOP] = 1000;
    const plain = monthOutput(sim, s.id, [Good.GOODS]);
    const hall = monthOutput(sim, s.id, [Good.GOODS], (_, c) => { c.bld[B.GUILD_HALL] = 1; });
    expect(plain).toBeGreaterThan(0);
    expect(hall / plain).toBeCloseTo(1 + BALANCE.guildHallCrafts, 6);
  });

  it('a smithy city with a guild hall makes guildHallCrafts (20%) more metal and arms than the same city without', () => {
    const { sim, s } = developedCity('guild-smithy');
    s.bld.fill(0);
    s.bld[B.SMITHY] = 3;
    const smithGoods = [Good.METAL, Good.ARMS, Good.MACHINERY];
    const plain = monthOutput(sim, s.id, smithGoods);
    const hall = monthOutput(sim, s.id, smithGoods, (_, c) => { c.bld[B.GUILD_HALL] = 1; });
    expect(plain).toBeGreaterThan(0);
    expect(hall / plain).toBeCloseTo(1 + BALANCE.guildHallCrafts, 6);
  });

  it('a guild hall in another city does not lift this city\'s workshop', () => {
    const { sim, s, civ } = developedCity('guild-other-city');
    s.bld.fill(0);
    s.bld[B.WORKSHOP] = 1000;
    const plain = monthOutput(sim, s.id, [Good.GOODS]);
    expect(plain).toBeGreaterThan(0);
    expect(monthOutput(sim, s.id, [Good.GOODS])).toBe(plain); // two copies of one world do the same
    const other = [...civ.settlements].find((id) => id !== s.id && sim.w.settlements.has(id));
    expect(other).toBeDefined();
    const withOther = monthOutput(sim, s.id, [Good.GOODS], (w) => { w.w.settlements.get(other!)!.bld[B.GUILD_HALL] = 1; });
    expect(withOther).toBe(plain);
  });
});

/** Investment of one nation for one year (the national accounts' I), with the non-exchange terms held at zero. */
function investmentOf(sim: Simulation, civ: Civ): number {
  civ.acc.inv = 1000;
  civ.prevStock = civ.stock.slice();
  civ.debt = 0;
  civ.crisis = 0;
  civ.credit = 0;
  civ.treasury = 1e9;
  civEconomyYearly(sim, civ, 0, 0);
  return civ.econ.investment;
}

/** The nation's settlements, with the exchanges removed first. */
function clearExchanges(sim: Simulation, civ: Civ): void {
  for (const id of civ.settlements) { const o = sim.w.settlements.get(id); if (o) o.bld[B.STOCK_EXCHANGE] = 0; }
}

describe('a stock exchange lifts investment and trade capacity in its nation', () => {
  it('a nation with a stock exchange has investment exchangeInvestment (5%) higher than the same nation without', () => {
    const { sim, s, civ } = developedCity('exch-invest');
    clearExchanges(sim, civ);
    const plain = investmentOf(sim, civ);
    s.bld[B.STOCK_EXCHANGE] = 1;
    const lit = investmentOf(sim, civ);
    expect(plain).toBeGreaterThan(0);
    expect(lit / plain).toBeCloseTo(1 + BALANCE.exchangeInvestment, 6);
  });

  it('a nation holding two exchanges, one captured from another nation, gets the 5% once, not 1.05 squared', () => {
    const { sim, s, civ } = developedCity('exch-captured');
    clearExchanges(sim, civ);
    const plain = investmentOf(sim, civ);
    s.bld[B.STOCK_EXCHANGE] = 1;
    // a second city, taken from another living nation, carries the second exchange
    const from = [...sim.w.civs.values()].find((c) => c.alive && c.id !== civ.id && c.settlements.length > 1);
    expect(from).toBeDefined();
    const captured = sim.w.settlements.get(from!.settlements[from!.settlements.length - 1])!;
    transferSettlement(sim, captured, civ, 'test');
    captured.bld[B.STOCK_EXCHANGE] = 1;
    const both = investmentOf(sim, civ);
    expect(both / plain).toBeCloseTo(1 + BALANCE.exchangeInvestment, 6);
    expect(both / plain).not.toBeCloseTo((1 + BALANCE.exchangeInvestment) ** 2, 3);
  });

  it('a route of a nation with a stock exchange carries exchangeTradeCapacity (5%) more, by land or sea', () => {
    for (const mode of ['land', 'sea'] as const) {
      const s = peacefulPair(`exch-route-${mode}`)!;
      const r = addRoute(s, mode);
      const base = capacityOf(s.sim, r);
      s.sa.bld[B.STOCK_EXCHANGE] = 1;
      expect(capacityOf(s.sim, r) / base).toBeCloseTo(1 + BALANCE.exchangeTradeCapacity, 6);
    }
  });

  it('exchanges in both nations lift the route once (5%), not twice', () => {
    const s = peacefulPair('exch-both')!;
    const r = addRoute(s, 'land');
    const base = capacityOf(s.sim, r);
    s.sa.bld[B.STOCK_EXCHANGE] = 1;
    s.sb.bld[B.STOCK_EXCHANGE] = 1;
    const both = capacityOf(s.sim, r) / base;
    expect(both).toBeCloseTo(1 + BALANCE.exchangeTradeCapacity, 6);
    expect(both).not.toBeCloseTo((1 + BALANCE.exchangeTradeCapacity) ** 2, 3);
  });
});

type Setup = { sim: Simulation; a: Civ; b: Civ; sa: Settlement; sb: Settlement };

/** The first two nations at peace (no war, embargo or autarky) that each have a settlement. */
function peacefulPair(seed: string): Setup | null {
  const sim = makeSim(seed, 96, (c) => { c.settings.startEra = 7; });
  sim.runYears(2);
  const civs = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length && c.policies.trade !== 'autarky');
  for (const a of civs) for (const b of civs) {
    if (a === b || atWarWith(sim, a.id, b.id) || hasTreaty(sim, a.id, b.id, 'embargo')) continue;
    if (b.policies.trade === 'autarky') continue;
    const sa = sim.w.settlements.get(a.settlements[0]);
    const sb = sim.w.settlements.get(b.settlements[0]);
    if (sa && sb) {
      clearExchanges(sim, a);
      clearExchanges(sim, b);
      return { sim, a, b, sa, sb };
    }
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

/** Reprice every route for the year and return this route's capacity. */
function capacityOf(sim: Simulation, r: TradeRoute): number {
  tradeYearly(sim);
  expect(r.capacity).toBeGreaterThan(0);
  return r.capacity;
}

/**
 * Two nations from the same seed, identical in every way but the exchange. Each is run for several years on the same
 * constant inputs, so any difference is the exchange's alone. The exchange must not make the nation look poorer to
 * the growth and credit rules: its investment is in the same income base that growth is read from (Task 6 fix round 1).
 */
const STEADY_YEARS = 8;
function steadyNation(seed: string, exchange: boolean): { sim: Simulation; civ: Civ } {
  const { sim, s, civ } = developedCity(seed);
  clearExchanges(sim, civ);
  if (exchange) s.bld[B.STOCK_EXCHANGE] = 1;
  return { sim, civ };
}

function steadyRun(sim: Simulation, civ: Civ): { inflation: number; creditDelta: number; invShare: number } {
  civ.caps.currency = Math.max(1, civ.caps.currency);
  civ.caps.finance = 0.5;
  let creditDelta = 0;
  for (let y = 0; y < STEADY_YEARS; y++) {
    civ.acc.cons = 1000;
    civ.acc.inv = 500;
    civ.acc.services = 200;
    civ.acc.prod.fill(0);
    civ.acc.use.fill(0);
    civ.acc.want.fill(0);
    civ.crisis = 0;
    civ.debt = 0;
    civ.treasury = 1e9;
    const credit = civ.credit;
    civEconomyYearly(sim, civ, 0, 0);
    creditDelta = civ.credit - credit;
  }
  return { inflation: civ.inflation, creditDelta, invShare: civ.econ.investment / Math.max(1, civ.econ.gdp) };
}

describe('an exchange does not distort the growth and credit rules', () => {
  it('an exchange nation and its identical twin without one have the same inflation and credit direction', () => {
    const plain = steadyNation('steady-twin', false);
    const ex = steadyNation('steady-twin', true);
    const p = steadyRun(plain.sim, plain.civ);
    const e = steadyRun(ex.sim, ex.civ);
    // Measured on 8 worlds per version (docs/data/round11/art/town/gate/seven-tests): the gap settles at 0.0001 to 0.0008. With
    // the fault this test is for (the exchange counted in GDP and not in income) it settles at 0.010 to 0.016.
    expect(Math.abs(e.inflation - p.inflation)).toBeLessThan(0.002);
    expect(Math.sign(e.creditDelta)).toBe(Math.sign(p.creditDelta));
  });

  it('an exchange nation invests a share of output at least as large as its twin, so its research factor is not lower', () => {
    const plain = steadyNation('steady-research', false);
    const ex = steadyNation('steady-research', true);
    const p = steadyRun(plain.sim, plain.civ);
    const e = steadyRun(ex.sim, ex.civ);
    // the research factor (research.ts, adoption step): 0.5 + clamp01(investment / gdp * 4); mirrored here because it is local
    const factor = (share: number): number => 0.5 + Math.min(1, Math.max(0, share * 4));
    expect(factor(e.invShare)).toBeGreaterThanOrEqual(factor(p.invShare));
  });
});
