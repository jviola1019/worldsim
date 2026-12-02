/**
 * Round 11 pass 2 (review I3b): the power-shortage urgency reads the electricity asked for, served or not. Served power is
 * about what was made, so a shortage never raised the priority of new plants.
 */
import { describe, it, expect } from 'vitest';
import { powerUrgency } from '../../src/civilizations/urban';
import { BALANCE } from '../../src/config/balance';
import { Good } from '../../src/world/resources';
import type { Civ } from '../../src/sim/types';

const civWith = (made: number, served: number, asked: number): Civ => {
  const civ = { acc: { prod: [] as number[], use: [] as number[], want: [] as number[] } } as unknown as Civ;
  civ.acc.prod[Good.ENERGY] = made;
  civ.acc.use[Good.ENERGY] = served;
  civ.acc.want[Good.ENERGY] = asked;
  return civ;
};

describe('power urgency counts the demand, not the power served', () => {
  it('100 made and served of 1000 asked is the full urgency; of 100 asked it is half', () => {
    expect(powerUrgency(civWith(100, 100, 1000))).toBeCloseTo(BALANCE.powerUrgency, 9);
    expect(powerUrgency(civWith(100, 100, 100))).toBeCloseTo(BALANCE.powerUrgency * 0.5, 9);
  });
});
