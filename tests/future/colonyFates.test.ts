/**
 * Owner 2026-12-14: over-cap colonies shrink within a bound, and colonies are not a safe haven: disease, conquest and
 * AI takeover reach them too. Before this, colonies froze when their nation lost its spaceport, an independent
 * colony never changed, a fallen nation's colonies were orphaned, and no pandemic reached a colony.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { BALANCE } from '../../src/config/balance';
import { civYearly } from '../../src/sim/civYearly';
import { killCiv } from '../../src/civilizations/civ';
import { pandemicColonies } from '../../src/population/pandemic';
import { emergeNovel, infect } from '../../src/population/disease';
import { boundaryPopulation } from '../../src/population/ledger';
import type { Civ, Colony } from '../../src/sim/types';
import type { Simulation } from '../../src/sim/simulation';

function world() {
  const sim = makeSim('colony-fates', 64, (c) => { c.settings.startEra = 4; c.settings.startCivs = 3; });
  const civs = [...sim.w.civs.values()].filter((c) => c.alive && c.settlements.length);
  return { sim, a: civs[0], b: civs[1] };
}

function addColony(sim: Simulation, civ: Civ, pop: number, extra: Partial<Colony> = {}): Colony {
  const id = 990000 + sim.w.colonies.size;
  const col: Colony = { id, civId: civ.id, name: 'Ares Station', body: 'Mars', pop, founded: sim.year, independence: 0, independentCiv: 0, output: 0, cultureId: civ.cultureId, ...extra };
  sim.w.colonies.set(id, col);
  civ.space.colonies.push(id);
  return col;
}

describe('colony life does not need a spaceport', () => {
  it('a colony 3x over its cap shrinks even when its nation has no space programme', () => {
    const { sim, a } = world();
    a.caps.spaceTier = 0;
    a.caps.orbitalIndustry = 0;
    const col = addColony(sim, a, 3 * BALANCE.colonyCap.Mars);
    civYearly(sim, a);
    expect(col.pop).toBeLessThan(3 * BALANCE.colonyCap.Mars);
    expect(col.pop).toBeGreaterThanOrEqual(3 * BALANCE.colonyCap.Mars * (1 - BALANCE.colonyOvercapShrink) - 1e-6);
  });

  it('an independent colony is run by its own nation: it grows when small', () => {
    const { sim, a } = world();
    a.caps.spaceTier = 0;
    const col = addColony(sim, a, 500, { independentCiv: a.id, independence: 1 });
    civYearly(sim, a);
    expect(col.pop).toBeGreaterThan(500);
    expect(col.civId).toBe(a.id);
  });
});

describe('a fallen nation does not leave orphaned colonies', () => {
  it('a conquered nation hands its colonies to the conqueror; no one is created or lost', () => {
    const { sim, a, b } = world();
    const col = addColony(sim, a, 1234);
    const before = boundaryPopulation(sim);
    killCiv(sim, a, 'Conquered', b);
    expect(col.civId).toBe(b.id);
    expect(b.space.colonies).toContain(col.id);
    expect(a.space.colonies).not.toContain(col.id);
    expect(boundaryPopulation(sim)).toBeCloseTo(before, 6);
  });

  it('a nation that collapses with no successor leaves each colony as a nation of its own', () => {
    const { sim, a } = world();
    const col = addColony(sim, a, 800);
    killCiv(sim, a, 'Collapsed');
    const owner = sim.w.civs.get(col.civId)!;
    expect(owner.id).not.toBe(a.id);
    expect(owner.alive).toBe(true);
    expect(owner.space.colonies).toContain(col.id);
    expect(col.independentCiv).toBe(owner.id);
  });
});

describe('pandemics reach colonies through supply traffic', () => {
  it('a pandemic in a nation with a colony kills colonists once, counted in the pandemic and the ledger', () => {
    const { sim, a } = world();
    const col = addColony(sim, a, 10_000);
    const s = sim.w.settlements.get(a.settlements[0])!;
    const d = emergeNovel(sim, s, a, { r0: 2.5, lethality: 0.2, pandemic: true });
    infect(sim, s, d, 0.01);
    const reach = BALANCE.colonyPandemicReach;
    (BALANCE as { colonyPandemicReach: number }).colonyPandemicReach = 1;
    try {
      const deaths0 = d.totalDeaths;
      pandemicColonies(sim);
      expect(col.pop).toBeLessThan(10_000);
      expect(d.totalDeaths - deaths0).toBeCloseTo(10_000 - col.pop, 6);
      const after = col.pop;
      pandemicColonies(sim); // the same pathogen does not strike the same colony twice
      expect(col.pop).toBe(after);
    } finally {
      (BALANCE as { colonyPandemicReach: number }).colonyPandemicReach = reach;
    }
  });

  it('a colony of a nation with no infected town is not reached', () => {
    const { sim, a, b } = world();
    const col = addColony(sim, a, 10_000);
    const s = sim.w.settlements.get(b.settlements[0])!;
    const d = emergeNovel(sim, s, b, { r0: 2.5, lethality: 0.2, pandemic: true });
    infect(sim, s, d, 0.01);
    pandemicColonies(sim);
    expect(col.pop).toBe(10_000);
  });
});
