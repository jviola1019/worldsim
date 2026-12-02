import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { Good } from '../../src/world/resources';
import { fossilDispatch } from '../../src/economy/market';

describe('household electricity is counted once (energyUse is a part of use, round 11 pass 2)', () => {
  it('fossil dispatch reads the year\'s use once: 500 used, 1000 made, 100 fossil, policy basic -> the 10% floor, not full output', () => {
    const sim = makeSim('pr-1', 64, (c) => { c.settings.startEra = 10; });
    sim.runYears(1);
    const civ = [...sim.w.civs.values()].find((c) => c.alive && c.settlements.length)!;
    civ.policies.environment = 'basic';
    civ.fossilDispatch = 1;
    civ.acc.energyFossil = 100;
    civ.acc.prod[Good.ENERGY] = 1000;
    civ.acc.use[Good.ENERGY] = 500; // includes the households
    civ.acc.energyUse = 500; // the households' part of use, not an addition to it
    // used 500 is below the clean supply (1000 - 100), so the floor (0.1) applies; counting energyUse twice gives 1
    expect(fossilDispatch(civ)).toBeCloseTo(0.1, 5);
  }, 900000);
});
