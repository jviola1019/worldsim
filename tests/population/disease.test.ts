import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { lethalityFactor, diseaseMonthly } from '../../src/population/disease';
import { BALANCE } from '../../src/config/balance';
import type { Disease } from '../../src/sim/types';

function setup(seed: string) {
  const sim = makeSim(seed, 64, (c) => { c.settings.startEra = 4; c.settings.startCivs = 3; });
  const s = [...sim.w.settlements.values()][0];
  const civ = sim.w.civs.get(s.civId)!;
  sim.w.laws.diseases = true;
  s.pop = 10000;
  s.epidemics = [];
  s.immunity = {};
  const d: Disease = { id: 9001, name: 'Test Fever', r0: 2.5, lethality: 0.1, duration: 1, immunity: 1200, origin: s.id, emerged: sim.year, zoonotic: false, totalDeaths: 0 };
  sim.w.diseases.set(d.id, d);
  return { sim, s, civ, d };
}

describe('disease: medicine mainly saves lives', () => {
  // setup() fixes a dense 10,000-person town (crowd about 1.09, effective R about 1.3). Villages under about 400 people have
  // a lower crowd factor and stay below 1 at full protection, by design.
  it('in a dense 10,000-person town, full control, healthcare and sanitation do not stop a novel r0 2.5 disease', () => {
    const { sim, s, civ, d } = setup('dis-1');
    civ.caps.diseaseControl = 1; civ.caps.healthcare = 1; civ.caps.sanitation = 1;
    s.epidemics.push({ diseaseId: d.id, s: 0.99, i: 0.01, r: 0, deaths: 0 });
    diseaseMonthly(sim, s, civ);
    const e = s.epidemics.find((x) => x.diseaseId === d.id)!;
    expect(e.i).toBeGreaterThan(0.01);
  });

  // the monthly deaths are the base lethality times the town's lethality factor, read back from the outcome (r gains rec - dead)
  const deathShare = (seed: string, control: number, healthcare: number) => {
    const { sim, s, civ, d } = setup(seed);
    civ.caps.diseaseControl = control; civ.caps.healthcare = healthcare; civ.caps.sanitation = 1;
    s.epidemics.push({ diseaseId: d.id, s: 0.99, i: 0.01, r: 0, deaths: 0 });
    diseaseMonthly(sim, s, civ);
    const e = s.epidemics.find((x) => x.diseaseId === d.id)!;
    const rec = (1 / d.duration) * 0.01;
    return { dead: (rec - e.r) / rec, lethality: d.lethality, factor: lethalityFactor(civ) };
  };

  it('with no disease control the monthly deaths are exactly the base lethality (the factor is 1)', () => {
    const r = deathShare('dis-2a', 0, 0);
    expect(r.factor).toBe(1);
    expect(r.dead).toBeCloseTo(r.lethality, 9);
  });

  it('full control and healthcare cut the deaths to the base times the lethality factor, which is below the base', () => {
    const r = deathShare('dis-2b', 1, 1);
    expect(r.dead).toBeCloseTo(r.lethality * r.factor, 9);
    expect(r.factor).toBeLessThan(1);
    expect(r.dead).toBeLessThan(r.lethality);
  });

  it('transmission cut constants are as designed', () => {
    expect(BALANCE.medicineTransmissionCut).toBeLessThanOrEqual(0.3);
    expect(BALANCE.sanitationTransmissionCut).toBeLessThanOrEqual(0.25);
    expect(BALANCE.epidemicLogShare).toBe(0.005);
  });
});

describe('disease: epidemic logging threshold', () => {
  function finish(seed: string, deaths: number): number {
    const { sim, s, civ, d } = setup(seed);
    s.epidemics.push({ diseaseId: d.id, s: 0.9, i: 0.0001, r: 0.1, deaths });
    const before = sim.w.events.filter((ev) => ev.type === 'epidemic').length;
    diseaseMonthly(sim, s, civ);
    expect(s.epidemics.length).toBe(0);
    return sim.w.events.filter((ev) => ev.type === 'epidemic').length - before;
  }
  it('logs 0.6% of a 10,000 town but not 0.3%', () => {
    expect(finish('dis-3', 60)).toBe(1);
    expect(finish('dis-4', 30)).toBe(0);
  });
});

describe('disease: an epidemic in a town under 30 people still runs its course', () => {
  // round 11: the size floor stops new diseases emerging in hamlets; it used to freeze an epidemic already there, so a
  // plague that shrank a town below 30 left it "sick" for ever (marker, inspector, migrants avoiding it)
  it('a 25-person town with 3% infected recovers within two years', () => {
    const { sim, s, civ, d } = setup('dis-small');
    s.pop = 25;
    s.epidemics.push({ diseaseId: d.id, s: 0.9, i: 0.03, r: 0.07, deaths: 0 });
    for (let m = 0; m < 24; m++) diseaseMonthly(sim, s, civ);
    expect(s.epidemics.find((e) => e.diseaseId === d.id)).toBeUndefined();
    expect(s.immunity[d.id]).toBeGreaterThan(0);
  });
});
