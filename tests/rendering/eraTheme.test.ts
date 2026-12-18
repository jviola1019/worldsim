// Style pass layer 2: the era group of a tile (the owning nation's era, eight groups; unowned land is wild).
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { ERA_GROUPS, eraGroupOf, tileEraGroup } from '../../src/rendering/art/eraTheme';

describe('eraGroupOf maps the 16 eras to 8 groups', () => {
  const want: Record<number, string> = {
    0: 'wild', 1: 'wild', 2: 'farmland', 3: 'farmland', 4: 'classical', 5: 'medieval', 6: 'medieval',
    7: 'industrial', 8: 'industrial', 9: 'modern', 10: 'modern', 11: 'digital', 12: 'digital',
    13: 'future', 14: 'future', 15: 'future',
  };
  it('gives the brief mapping for every era from 0 to 15', () => {
    for (let e = 0; e <= 15; e++) expect(eraGroupOf(e), `era ${e}`).toBe(want[e]);
  });
  it('lists the eight groups in order', () => {
    expect([...ERA_GROUPS]).toEqual(['wild', 'farmland', 'classical', 'medieval', 'industrial', 'modern', 'digital', 'future']);
  });
});

describe('tileEraGroup', () => {
  it('is wild for an unowned tile, whatever the era of any nation', () => {
    const sim = makeSim('era-theme', 64);
    const i = 5 * sim.w.map.w + 5;
    expect(sim.w.map.owner[i]).toBe(0);
    expect(tileEraGroup(sim, i)).toBe('wild');
  });
  it("gives the owner's group for an owned tile", () => {
    const sim = makeSim('era-theme-owned', 64);
    const civ = [...sim.w.civs.values()][0];
    const i = 5 * sim.w.map.w + 5;
    sim.w.map.owner[i] = civ.id;
    civ.era = 7;
    expect(tileEraGroup(sim, i)).toBe('industrial');
    civ.era = 13;
    expect(tileEraGroup(sim, i)).toBe('future');
  });
});
