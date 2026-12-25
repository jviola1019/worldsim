/**
 * Round 10: the HUD's nation count is honest. A nation has at least one settlement; a people with only
 * wandering bands is a tribe.
 */
import { describe, it, expect } from 'vitest';
import { countPeoples, offworldBody, peoplesLine } from '../../src/sim/peoples';
import { applyPower } from '../../src/powers/powers';
import { removeBand, spawnBand } from '../../src/population/bands';
import { makeSim } from '../helpers';

describe('off-world nations (round 11 Task 13)', () => {
  const landless = () => {
    const sim = makeSim('pc-4', 64, (c) => { c.settings.startEra = 4; c.settings.startCivs = 2; });
    const civ = [...sim.w.civs.values()][0];
    civ.settlements.length = 0; // a landless civ: its people live in colonies or wander in one band
    const home = [...sim.w.settlements.values()].find((t) => t.civId === civ.id)!;
    spawnBand(sim, home.x, home.y, civ.species, 5, civ, true);
    return { sim, civ };
  };
  const addColony = (sim: ReturnType<typeof makeSim>, civ: { id: number; space: { colonies: number[] } }, body: 'Mars' | 'Moon', pop: number) => {
    const id = 900000 + sim.w.colonies.size;
    sim.w.colonies.set(id, { id, civId: civ.id, name: 'Test Colony', body, pop, founded: 0, independence: 0, independentCiv: 0, output: 0, cultureId: 0 });
    civ.space.colonies.push(id);
  };

  it('a landless civ owning a Mars colony counts as a nation, and its body is Mars', () => {
    const { sim, civ } = landless();
    expect(countPeoples(sim.w).tribes).toBe(1); // before the colony it is a tribe
    addColony(sim, civ, 'Mars', 800);
    expect(offworldBody(sim.w, civ)).toBe('Mars');
    const c = countPeoples(sim.w);
    expect(c.nations).toBe(2); // the other civ still holds its towns
    expect(c.tribes).toBe(0);
  });

  it('a landless civ with no colony is still a tribe, and has no off-world body', () => {
    const { sim, civ } = landless();
    expect(offworldBody(sim.w, civ)).toBeNull();
    const c = countPeoples(sim.w);
    expect(c.tribes).toBe(1);
    expect(c.nations).toBe(1);
  });

  it('a civ whose only colony is dead (pop 0) is a tribe, with no off-world body', () => {
    const { sim, civ } = landless();
    addColony(sim, civ, 'Mars', 0);
    expect(offworldBody(sim.w, civ)).toBeNull();
    const c = countPeoples(sim.w);
    expect(c.tribes).toBe(1);
    expect(c.nations).toBe(1);
  });

  it('the body is that of the most populous colony', () => {
    const { sim, civ } = landless();
    addColony(sim, civ, 'Moon', 300);
    addColony(sim, civ, 'Mars', 800);
    expect(offworldBody(sim.w, civ)).toBe('Mars');
  });
});

describe('nation and tribe count', () => {
  it('a tribe whose last member died is not counted, before and after its empty band is removed (CI 51815917640)', () => {
    const sim = makeSim('pc-5', 64, (c) => { c.settings.startEra = 1; c.settings.startCivs = 0; c.settings.empty = true; });
    const m = sim.w.map;
    const land = [...m.terrain.keys()].find((i) => !m.isWater(i) && i % m.w > 4 && i % m.w < m.w - 4)!;
    const band = spawnBand(sim, land % m.w, Math.floor(land / m.w), 'human', 1)!;
    expect(countPeoples(sim.w)).toEqual({ nations: 0, tribes: 1, people: 1 });
    band.members = [];
    expect(countPeoples(sim.w)).toEqual({ nations: 0, tribes: 0, people: 0 });
    removeBand(sim, band);
    expect(sim.w.civs.get(band.civId)!.alive).toBe(true); // the people itself ends at the turn of the year
    expect(countPeoples(sim.w)).toEqual({ nations: 0, tribes: 0, people: 0 });
  });

  it('a band is counted once, before and after the yearly census (round 11 founders)', () => {
    const sim = makeSim('pc-3', 64, (c) => { c.settings.startEra = 1; c.settings.startCivs = 0; c.settings.empty = true; });
    const m = sim.w.map;
    let i = 0;
    while (m.isWater(i)) i++;
    const x = m.xOf(i), y = m.yOf(i);
    applyPower(sim, 'spawn_human', x, y, 0, { selectedCiv: 0, person: { female: false, age: 'young' } });
    applyPower(sim, 'spawn_human', x, y, 0, { selectedCiv: 0, person: { female: true, age: 'young' } });
    const members = () => [...sim.w.bands.values()].reduce((a, b) => a + b.members.length, 0);
    expect(countPeoples(sim.w).people).toBe(2);
    sim.runYears(1); // every civ's census (civ.population) runs once a year and already includes its bands
    expect(countPeoples(sim.w).people).toBe(members());
  });

  it('primitive year 0 is tribes, not nations', () => {
    const sim = makeSim('pc-1', 64, (c) => { c.settings.startEra = 1; c.settings.startCivs = 5; });
    const c = countPeoples(sim.w);
    expect(c.nations).toBe(0);
    expect(c.tribes).toBe(5);
    expect(c.people).toBeGreaterThan(0);
  });

  it('kingdoms are nations', () => {
    const sim = makeSim('pc-2', 64, (c) => { c.settings.startEra = 4; c.settings.startCivs = 5; });
    const c = countPeoples(sim.w);
    expect(c.nations).toBe(5);
    expect(c.tribes).toBe(0);
    // the settlement term: people are the towns' populations plus any wandering band members
    const towns = [...sim.w.settlements.values()].reduce((t, st) => t + st.pop, 0);
    const wanderers = [...sim.w.bands.values()].reduce((t, b) => t + b.members.length, 0);
    expect(towns).toBeGreaterThan(0);
    expect(c.people).toBe(towns + wanderers);
  });

  it('reads in the singular and plural, leaving out zero parts (numbers kept with their word)', () => {
    const sp = (t: string) => t.replace(/\u00a0/g, ' ');
    expect(sp(peoplesLine({ nations: 1, tribes: 0, people: 1200 }, 'Medieval'))).toBe('Medieval · 1.2k people · 1 nation');
    expect(sp(peoplesLine({ nations: 0, tribes: 3, people: 120 }, 'Stone Age'))).toBe('Stone Age · 120 people · 3 tribes');
    expect(sp(peoplesLine({ nations: 9, tribes: 1, people: 1.2e6 }, 'Medieval'))).toBe('Medieval · 1.2M people · 9 nations · 1 tribe');
    expect(peoplesLine({ nations: 0, tribes: 0, people: 0 }, 'Stone Age')).toBe('No people yet');
    expect(peoplesLine({ nations: 8, tribes: 0, people: 1e6 }, 'Iron')).toContain('8\u00a0nations');
  });
});
