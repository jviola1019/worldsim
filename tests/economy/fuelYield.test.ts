/**
 * Round 11 pass 2 (review I3a): the fuel multiplier scales coal, oil and gas output and nothing else. The reserve drawdown
 * per year is unchanged (the recovery scales with the output), so only the lifetime fuel per field changes.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { extractDeposits } from '../../src/economy/production';
import { BALANCE } from '../../src/config/balance';
import { Good, Deposit } from '../../src/world/resources';
import type { Civ } from '../../src/sim/types';
import type { Simulation } from '../../src/sim/simulation';

const bigCiv = (sim: Simulation): Civ => [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length).sort((a, b) => b.population - a.population)[0];

function mineTile(dep: Deposit, mult: number): { out: number; drawn: number } {
  const saved = BALANCE.fuelYieldMult;
  BALANCE.fuelYieldMult = mult;
  try {
    const sim = makeSim('r11-fuel', 64, (c) => { c.settings.startEra = 8; });
    const civ = bigCiv(sim);
    const s = sim.w.settlements.get(civ.capital)!;
    const i = sim.w.map.idx(s.x, s.y);
    sim.w.map.dep[i] = dep;
    sim.w.map.depAmt[i] = 30000;
    civ.caps.mining = Math.max(1, civ.caps.mining);
    civ.caps.deepMining = Math.max(1, civ.caps.deepMining);
    const good = dep === Deposit.COAL ? Good.COAL : Good.IRON;
    const before = civ.stock[good];
    extractDeposits(sim, s, civ, [i], 1, false);
    return { out: civ.stock[good] - before, drawn: 30000 - sim.w.map.depAmt[i] };
  } finally {
    BALANCE.fuelYieldMult = saved;
  }
}

describe('fuel yield multiplier (round 11 pass 2)', () => {
  it('a coal field yields fuelYieldMult times the output, and the yearly reserve drawdown is unchanged', () => {
    const one = mineTile(Deposit.COAL, 1);
    const knee = mineTile(Deposit.COAL, 15);
    expect(one.out).toBeGreaterThan(0);
    expect(knee.out / one.out).toBeCloseTo(15, 6);
    expect(knee.drawn).toBeCloseTo(one.drawn, 6);
  });

  it('an iron tile is identical whatever the fuel multiplier is', () => {
    const one = mineTile(Deposit.IRON, 1);
    const knee = mineTile(Deposit.IRON, 15);
    expect(knee.out).toBeCloseTo(one.out, 9);
    expect(knee.drawn).toBeCloseTo(one.drawn, 9);
  });
});
