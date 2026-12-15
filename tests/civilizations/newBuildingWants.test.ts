/**
 * Art sub-project 2, Task 3 fix round 1: the seven planner wants are pinned. A changed coefficient or gate fails here.
 * The formulas are the brief's (art plan, Task 3 interfaces); the helper newTypeWants is what the planner calls.
 */
import { describe, it, expect } from 'vitest';
import { newTypeWants, type NewTypeWantInput } from '../../src/civilizations/urban';
import { B } from '../../src/civilizations/buildingTypes';

const base: NewTypeWantInput = {
  pop: 0, unrest: 0, fireStations: 0, policeStations: 0, crafts: 0,
  largestCity: false, capital: false, nationHasExchange: false, nationHasMint: false,
  harbourOrFishery: false, parkGap: 0,
};
const wantOf = (input: Partial<NewTypeWantInput>, type: number) => newTypeWants({ ...base, ...input }).find((w) => w.type === type)?.score;

describe('planner wants for the seven new building types (the brief\'s formulas)', () => {
  it('fire station: 1 + pop / 50000 - built * 0.9', () => {
    expect(wantOf({ pop: 0 }, B.FIRE_STATION)).toBeCloseTo(1, 10);
    expect(wantOf({ pop: 100000 }, B.FIRE_STATION)).toBeCloseTo(3, 10);
    expect(wantOf({ pop: 100000, fireStations: 1 }, B.FIRE_STATION)).toBeCloseTo(2.1, 10);
  });

  it('police station: 1 + unrest * 4 - built * 0.9', () => {
    expect(wantOf({ unrest: 0 }, B.POLICE_STATION)).toBeCloseTo(1, 10);
    expect(wantOf({ unrest: 0.25 }, B.POLICE_STATION)).toBeCloseTo(2, 10);
    expect(wantOf({ unrest: 0.25, policeStations: 1 }, B.POLICE_STATION)).toBeCloseTo(1.1, 10);
  });

  it('guild hall: 1 + crafts', () => {
    expect(wantOf({ crafts: 0.5 }, B.GUILD_HALL)).toBeCloseTo(1.5, 10);
  });

  it('stock exchange: 1.5 only in the largest city, and only when the nation has none', () => {
    expect(wantOf({ largestCity: true }, B.STOCK_EXCHANGE)).toBe(1.5);
    expect(wantOf({ largestCity: false }, B.STOCK_EXCHANGE)).toBeUndefined();
    expect(wantOf({ largestCity: true, nationHasExchange: true }, B.STOCK_EXCHANGE)).toBeUndefined();
  });

  it('mint: 1.5 only in the capital, and only when the nation has none', () => {
    expect(wantOf({ capital: true }, B.MINT)).toBe(1.5);
    expect(wantOf({ capital: false }, B.MINT)).toBeUndefined();
    expect(wantOf({ capital: true, nationHasMint: true }, B.MINT)).toBeUndefined();
  });

  it('plaza: 1 + park gap', () => {
    expect(wantOf({ parkGap: 0 }, B.PLAZA)).toBeCloseTo(1, 10);
    expect(wantOf({ parkGap: 0.25 }, B.PLAZA)).toBeCloseTo(1.25, 10);
  });

  it('lighthouse: 1.2 when the city has a harbour or a fishery, otherwise none', () => {
    expect(wantOf({ harbourOrFishery: true }, B.LIGHTHOUSE)).toBe(1.2);
    expect(wantOf({ harbourOrFishery: false }, B.LIGHTHOUSE)).toBeUndefined();
  });

  it('emits the always-on wants (fire, police, guild hall, plaza) for a bare city', () => {
    const types = newTypeWants(base).map((w) => w.type).sort((a, b) => a - b);
    expect(types).toEqual([B.FIRE_STATION, B.POLICE_STATION, B.GUILD_HALL, B.PLAZA].sort((a, b) => a - b));
  });
});
