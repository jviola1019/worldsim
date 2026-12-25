/**
 * Founders (round 11): the player places one person at a time, a woman or a man in an age band. They join a
 * group within founderJoinRadius or found a new tribe.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { presetByKey } from '../../src/config/laws';
import { placePerson, spawnBand, type AgeBand } from '../../src/population/bands';
import { applyPower } from '../../src/powers/powers';
import { foundSettlement } from '../../src/civilizations/settlement';
import { encodeWorld } from '../../src/persistence/serialize';
import { ageOf } from '../../src/population/persons';
import type { Sim } from '../../src/sim/context';

const realistic = (seed: string) => makeSim(seed, 64, (c) => presetByKey('realistic')!.apply(c));
const tribes = (sim: Sim) => [...sim.w.civs.values()].filter((c) => c.alive).length;
const divine = (sim: Sim) => sim.w.popLedger?.divine ?? 0;

/** A dry row of six tiles, so a person can be placed up to four tiles east of the first. */
function dryRun(sim: Sim): { x: number; y: number } {
  const m = sim.w.map;
  for (let y = 8; y < m.h - 8; y++) {
    for (let x = 8; x < m.w - 8; x++) {
      if ([0, 1, 2, 3, 4, 5].every((k) => !m.isWater(m.idx(x + k, y)))) return { x, y };
    }
  }
  throw new Error('no dry run');
}

const RANGES: Record<AgeBand, [number, number]> = { child: [5, 12], young: [16, 25], adult: [26, 45], elder: [55, 70] };

describe('placePerson', () => {
  it('a person placed within 3 tiles joins that band', () => {
    const sim = realistic('founders-join');
    const { x, y } = dryRun(sim);
    const first = placePerson(sim, x, y, 'human', { female: true, age: 'adult' });
    const second = placePerson(sim, x + 3, y, 'human', { female: false, age: 'adult' });
    expect(first?.joined).toBe('new');
    expect(second?.joined).toBe('band');
    expect(second?.groupId).toBe(first?.groupId);
    expect(sim.w.bands.size).toBe(1);
    expect(sim.w.bands.get(first!.groupId)!.members.length).toBe(2);
    expect(tribes(sim)).toBe(1);
  });

  it('a person placed 4 tiles away founds a new band and tribe', () => {
    const sim = realistic('founders-apart');
    const { x, y } = dryRun(sim);
    placePerson(sim, x, y, 'human', { female: true, age: 'adult' });
    const far = placePerson(sim, x + 4, y, 'human', { female: false, age: 'adult' });
    expect(far?.joined).toBe('new');
    expect(sim.w.bands.size).toBe(2);
    expect(tribes(sim)).toBe(2);
  });

  it.each([true, false])('respects the chosen sex (female %s) and age band', (female) => {
    for (const age of Object.keys(RANGES) as AgeBand[]) {
      const sim = realistic(`founders-age-${age}-${female}`);
      const { x, y } = dryRun(sim);
      const r = placePerson(sim, x, y, 'human', { female, age });
      const p = sim.w.persons.get(sim.w.bands.get(r!.groupId)!.members[0])!;
      const [lo, hi] = RANGES[age];
      expect(p.female, age).toBe(female);
      expect(ageOf(sim, p), age).toBeGreaterThanOrEqual(lo);
      expect(ageOf(sim, p), age).toBeLessThanOrEqual(hi);
    }
  });

  it('placing on water creates no tribe and records no divine people', () => {
    const sim = realistic('founders-water');
    const m = sim.w.map;
    let wx = -1;
    let wy = -1;
    for (let i = 0; i < m.w * m.h && wx < 0; i++) {
      if (m.isWater(i)) {
        wx = i % m.w;
        wy = Math.floor(i / m.w);
      }
    }
    expect(wx).toBeGreaterThanOrEqual(0);
    const tribesBefore = tribes(sim);
    const divineBefore = divine(sim);
    expect(placePerson(sim, wx, wy, 'human', { female: true, age: 'adult' })).toBeNull();
    expect(tribes(sim)).toBe(tribesBefore);
    expect(divine(sim)).toBe(divineBefore);
  });

  it('does not join a group of another species', () => {
    const sim = realistic('founders-species');
    const { x, y } = dryRun(sim);
    spawnBand(sim, x, y, 'sylvan', 20);
    const r = placePerson(sim, x + 1, y, 'human', { female: true, age: 'adult' });
    expect(r?.joined).toBe('new');
    expect(sim.w.bands.get(r!.groupId)!.species).toBe('human');
  });

  it('joins a cohort city as a count', () => {
    const sim = realistic('founders-cohort');
    const { x, y } = dryRun(sim);
    const band = spawnBand(sim, x, y, 'human', 20)!;
    const civ = sim.w.civs.get(band.civId)!;
    const city = foundSettlement(sim, civ, x + 2, y, { pop: 300 });
    expect(city.mode).toBe('cohort');
    const popBefore = city.pop;
    const cohortsBefore = city.cohorts.reduce((a, b) => a + b, 0);
    const personsBefore = sim.w.persons.size;
    const r = placePerson(sim, x + 3, y, 'human', { female: true, age: 'young' });
    expect(r).toEqual({ joined: 'settlement', groupId: city.id });
    expect(city.pop).toBe(popBefore + 1);
    expect(city.cohorts.reduce((a, b) => a + b, 0)).toBeCloseTo(cohortsBefore + 1, 9);
    expect(sim.w.persons.size).toBe(personsBefore);
  });

  it('a lone child founds a band and has no spouse', () => {
    const sim = realistic('founders-child');
    const { x, y } = dryRun(sim);
    const r = placePerson(sim, x, y, 'human', { female: false, age: 'child' });
    expect(r?.joined).toBe('new');
    const p = sim.w.persons.get(sim.w.bands.get(r!.groupId)!.members[0])!;
    expect(p.spouseId).toBe(0);
  });

  it('the band option still places 18 to 28 people', () => {
    const sim = realistic('founders-band');
    const { x, y } = dryRun(sim);
    applyPower(sim, 'spawn_human', x, y, 0, { selectedCiv: 0, person: 'tribe' });
    const band = [...sim.w.bands.values()][0];
    expect(band.members.length).toBeGreaterThanOrEqual(18);
    expect(band.members.length).toBeLessThanOrEqual(28);
  });

  it('the spawn_human power places one person and records one divine person', () => {
    const sim = realistic('founders-power');
    const { x, y } = dryRun(sim);
    const res = applyPower(sim, 'spawn_human', x, y, 0, { selectedCiv: 0, person: { female: true, age: 'adult' } });
    expect(res).toBeNull();
    expect(sim.w.bands.size).toBe(1);
    expect([...sim.w.bands.values()][0].members.length).toBe(1);
    expect(divine(sim)).toBe(1);
    expect(sim.w.events.some((e) => e.type === 'god_people')).toBe(true);
  });

  it('same seed and same taps give identical encodes', () => {
    const run = () => {
      const sim = realistic('founders-determinism');
      const { x, y } = dryRun(sim);
      placePerson(sim, x, y, 'human', { female: true, age: 'young' });
      placePerson(sim, x + 2, y, 'human', { female: false, age: 'elder' });
      placePerson(sim, x + 9, y, 'human', { female: true, age: 'child' });
      sim.w.meta.createdAt = 0;
      return encodeWorld(sim.w);
    };
    expect(Buffer.from(run()).equals(Buffer.from(run()))).toBe(true);
  });
});
