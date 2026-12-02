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
    civ.acc.want[Good.ENERGY] = 500; // demand equals what was served here
    // demand 500 is below the clean supply (1000 - 100), so the floor (0.1) applies; counting energyUse twice gives 1
    expect(fossilDispatch(civ)).toBeCloseTo(0.1, 5);
  }, 900000);

  it('fossil dispatch follows the demand, not the power served: plants run flat out when 1000 is asked and 500 is served (a supply-short nation read its own shortfall as no demand and fell to the 10% floor)', () => {
    const sim = makeSim('pr-1', 64, (c) => { c.settings.startEra = 10; });
    sim.runYears(1);
    const civ = [...sim.w.civs.values()].find((c) => c.alive && c.settlements.length)!;
    civ.policies.environment = 'basic';
    civ.fossilDispatch = 1;
    civ.acc.energyFossil = 100;
    civ.acc.prod[Good.ENERGY] = 1000;
    civ.acc.want[Good.ENERGY] = 1000; // asked for
    civ.acc.use[Good.ENERGY] = 500; // served
    civ.acc.energyUse = 500;
    // clean supply is 900 and demand is 1000, so the fossil plants are needed: full output
    expect(fossilDispatch(civ)).toBeCloseTo(1, 5);
  }, 900000);
});
