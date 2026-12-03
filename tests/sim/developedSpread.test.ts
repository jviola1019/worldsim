/**
 * Round 11 part 1.2 (famine v2, owner decision 2026-12-02): the towns of a developed nation follow a realistic
 * rank-size spread (a few large, many small), the capital is usually but not always the largest, and no nation is
 * emptied at the start. Sizes are checked on the sim's own towns after the whole start pipeline has run.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { makeSim } from '../helpers';
import type { Sim } from '../../src/sim/context';

type Nation = { towns: number[]; capLargest: boolean; slope: number | undefined };

function nationsOf(sim: Sim): Nation[] {
  const out: Nation[] = [];
  for (const civ of sim.w.civs.values()) {
    if (!civ.alive) continue;
    const towns = [...civ.settlements].map((id) => sim.w.settlements.get(id)!).filter(Boolean);
    const pops = towns.map((s) => s.pop).sort((a, b) => b - a);
    const cap = towns.find((s) => s.capital);
    // least squares slope of log(pop) on log(rank), the Zipf / rank-size exponent
    let slope: number | undefined;
    if (pops.length >= 3) {
      const xs = pops.map((_, i) => Math.log(i + 1));
      const ys = pops.map((p) => Math.log(p));
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
      const my = ys.reduce((a, b) => a + b, 0) / ys.length;
      let num = 0, den = 0;
      for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
      slope = num / den;
    }
    out.push({ towns: pops, capLargest: !!cap && cap.pop >= pops[0], slope });
  }
  return out;
}

const SEEDS = ['spr-a', 'spr-b', 'spr-c', 'spr-d'];
const sims: { era: number; sim: Sim }[] = [];

describe('developed nations have a rank-size spread of towns', () => {
  beforeAll(() => {
    for (const era of [7, 10]) for (const seed of SEEDS) {
      sims.push({ era, sim: makeSim(`${seed}-${era}`, 96, (c) => { c.settings.startEra = era; c.settings.startCivs = 6; }) });
    }
  }, 600000);

  it('town sizes fall with rank: the median log-log slope over nations with 3+ towns is within [-1.3, -0.7]', () => {
    const slopes = sims.flatMap((k) => nationsOf(k.sim)).map((n) => n.slope).filter((s): s is number => s !== undefined);
    expect(slopes.length, 'nations with 3+ towns').toBeGreaterThanOrEqual(10);
    const sorted = [...slopes].sort((a, b) => a - b);
    const med = sorted[Math.floor(sorted.length / 2)];
    expect(med).toBeGreaterThanOrEqual(-1.3);
    expect(med).toBeLessThanOrEqual(-0.7);
  }, 600000);

  it('the capital is the largest town in most nations but not all (between 50% and 95% of nations with 2+ towns)', () => {
    const multi = sims.flatMap((k) => nationsOf(k.sim)).filter((n) => n.towns.length >= 2);
    expect(multi.length).toBeGreaterThanOrEqual(20);
    const share = multi.filter((n) => n.capLargest).length / multi.length;
    expect(share).toBeGreaterThanOrEqual(0.5);
    expect(share).toBeLessThanOrEqual(0.95);
  }, 600000);

  it('no nation is emptied at the start: every nation holds a town, and every town keeps at least 150 people', () => {
    for (const { sim } of sims) {
      expect(sim.w.civs.size).toBeGreaterThanOrEqual(5);
      for (const civ of sim.w.civs.values()) {
        expect(civ.settlements.length, `civ ${civ.id} towns`).toBeGreaterThan(0);
        for (const sid of civ.settlements) expect(sim.w.settlements.get(sid)!.pop).toBeGreaterThanOrEqual(150);
      }
    }
  }, 600000);
});
