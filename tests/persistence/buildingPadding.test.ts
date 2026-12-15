/**
 * Art sub-project 2, Task 3: a save written before the seven new building types holds 65-entry settlement `bld`
 * arrays. The load pads them to BUILDING_COUNT, keeps the old counts, and the world runs on with finite numbers.
 * A malformed `bld` is refused before any world is returned (the load path stays atomic).
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { encodeWorld, decodeWorld, SaveError } from '../../src/persistence/serialize';
import { Simulation } from '../../src/sim/simulation';
import { BUILDING_COUNT } from '../../src/civilizations/buildingTypes';

const OLD_COUNT = 65;

describe('saves from before the new building types', () => {
  it('pads 65-entry settlement bld arrays to 72, keeps their counts, and runs a year with finite numbers', () => {
    const sim = makeSim('bld-pad', 96);
    sim.runYears(30);
    const before = new Map<number, number[]>();
    for (const s of sim.w.settlements.values()) {
      s.bld = s.bld.slice(0, OLD_COUNT);
      before.set(s.id, [...s.bld]);
    }
    expect(before.size).toBeGreaterThan(0);

    const loaded = decodeWorld(encodeWorld(sim.w));
    for (const s of loaded.settlements.values()) {
      expect(s.bld.length).toBe(BUILDING_COUNT);
      expect(s.bld.slice(0, OLD_COUNT)).toEqual(before.get(s.id));
      expect(s.bld.slice(OLD_COUNT).every((v) => v === 0)).toBe(true);
    }

    const next = new Simulation(loaded);
    next.runYears(1);
    for (const s of next.w.settlements.values()) expect(Number.isFinite(s.pop), `pop ${s.id}`).toBe(true);
    for (const c of next.w.civs.values()) expect(Number.isFinite(c.treasury), `treasury ${c.id}`).toBe(true);
  }, 120000);

  it('refuses a settlement bld array longer than BUILDING_COUNT or holding a non-integer', () => {
    const sim = makeSim('bld-bad', 64);
    sim.runYears(2);
    const s = [...sim.w.settlements.values()][0];
    s.bld = new Array(BUILDING_COUNT + 1).fill(0);
    expect(() => decodeWorld(encodeWorld(sim.w))).toThrow(SaveError);
    s.bld = new Array(OLD_COUNT).fill(0);
    s.bld[3] = 1.5;
    expect(() => decodeWorld(encodeWorld(sim.w))).toThrow(SaveError);
  }, 60000);
});
