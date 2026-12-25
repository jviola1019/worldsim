/** Preset audit, 2026-12-25: with "Changing beliefs" off, states still adopted faiths and faiths still split. */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { foundReligion, religionYearly } from '../../src/culture/religion';

function devoutWorld(law: boolean) {
  const sim = makeSim('beliefs', 64, (c) => { c.settings.startEra = 4; });
  sim.w.laws.religiousChange = law;
  const civ = [...sim.w.civs.values()].find((c) => c.alive && c.settlements.length)!;
  const home = sim.w.settlements.get(civ.capital)!;
  const faith = foundReligion(sim, home, civ);
  for (const s of sim.w.settlements.values()) s.religions = [{ id: faith.id, f: 1 }];
  for (const s of sim.w.settlements.values()) s.pop = Math.max(s.pop, 60000);
  for (const c of sim.w.civs.values()) { c.stateReligion = 0; c.inst.religiousAuthority = 0.5; }
  const before = sim.w.religions.size;
  for (let y = 0; y < 60; y++) { faith.cohesion = 0; religionYearly(sim); }
  return { adopted: [...sim.w.civs.values()].filter((c) => c.stateReligion).length, split: sim.w.religions.size - before };
}

describe('the "Changing beliefs" law', () => {
  it('on: states adopt the faith of their people and a wide faith splits', () => {
    const r = devoutWorld(true);
    expect(r.adopted).toBeGreaterThan(0);
    expect(r.split).toBeGreaterThan(0);
  });
  it('off: nothing about beliefs changes', () => {
    expect(devoutWorld(false)).toEqual({ adopted: 0, split: 0 });
  });
});
