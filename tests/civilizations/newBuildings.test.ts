/**
 * Art sub-project 2, Task 3: the seven new building types (ids 65-71). Each has the definition, tier list, unlock tech
 * and mid-tier sprites from the plan's table; an adopted unlock tech puts it in civ.unlocked, an absent one does not.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B, BUILDING_COUNT, BUILDING_KEYS, type BuildingKey } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { TECHS } from '../../src/technology/techData';
import { computeCaps, techState } from '../../src/technology/research';
import { ALL_SPRITES } from '../../src/rendering/art/index';

const NEW: { key: BuildingKey; id: number; category: string; placement: string; minPop: number; max: number; tiers: number[]; tech: string }[] = [
  { key: 'FIRE_STATION', id: 65, category: 'civic', placement: 'urban', minPop: 5000, max: 2, tiers: [5, 6, 7], tech: 'sanitation' },
  { key: 'POLICE_STATION', id: 66, category: 'civic', placement: 'urban', minPop: 5000, max: 2, tiers: [5, 6, 7], tech: 'telegraph' },
  { key: 'LIGHTHOUSE', id: 67, category: 'transport', placement: 'coast', minPop: 500, max: 1, tiers: [2, 4, 5, 6], tech: 'shipbuilding' },
  { key: 'GUILD_HALL', id: 68, category: 'commerce', placement: 'center', minPop: 2000, max: 1, tiers: [3, 4], tech: 'guilds' },
  { key: 'STOCK_EXCHANGE', id: 69, category: 'commerce', placement: 'center', minPop: 20000, max: 1, tiers: [4, 5, 6, 7], tech: 'joint_stock' },
  { key: 'MINT', id: 70, category: 'commerce', placement: 'center', minPop: 2000, max: 1, tiers: [2, 3, 4, 5, 6], tech: 'coinage' },
  { key: 'PLAZA', id: 71, category: 'civic', placement: 'center', minPop: 1000, max: 2, tiers: [1, 3, 5, 6], tech: 'urban_planning' },
];

describe('the seven new building types', () => {
  it('ids 65-71 are added and BUILDING_COUNT is 72', () => {
    expect(BUILDING_COUNT).toBe(72);
    expect(BUILDING_KEYS.length).toBe(72);
    for (const n of NEW) expect(B[n.key], n.key).toBe(n.id);
  });

  it.each(NEW.map((n) => [n.key, n] as const))('%s has the table definition', (key, n) => {
    const def = BUILDINGS[B[key]];
    expect(def.key).toBe(key);
    expect(def.category).toBe(n.category);
    expect(def.placement).toBe(n.placement);
    expect(def.minPop).toBe(n.minPop);
    expect(def.max).toBe(n.max);
    expect(def.tiers).toEqual(n.tiers);
    expect(def.footprint).toBe(1);
  });

  it.each(NEW.map((n) => [n.key, n] as const))('%s is unlocked by its tech (%s) and by no other', (key, n) => {
    const unlockers = TECHS.filter((t) => t.unlocks?.buildings?.includes(key)).map((t) => t.id);
    expect(unlockers).toEqual([n.tech]);
  });

  it.each(NEW.map((n) => [n.key, n] as const))('%s is in civ.unlocked only once its tech is adopted (>= 0.25)', (key, n) => {
    const sim = makeSim('newb-unlock', 64);
    const civ = [...sim.w.civs.values()][0];
    civ.techs = {};
    techState(civ, n.tech).known = true;
    techState(civ, n.tech).adoption = 1;
    computeCaps(civ);
    expect(civ.unlocked).toContain(B[key]);

    civ.techs = {};
    techState(civ, n.tech).known = true;
    techState(civ, n.tech).adoption = 0.1;
    computeCaps(civ);
    expect(civ.unlocked).not.toContain(B[key]);

    civ.techs = {};
    computeCaps(civ);
    expect(civ.unlocked).not.toContain(B[key]);
  });

  it.each(NEW.map((n) => [n.key, n] as const))('%s has a mid-tier sprite at every tier in its list (8 x 8, no outline)', (key, n) => {
    for (const t of n.tiers) {
      const id = `bld.${key}.${t}`;
      const def = ALL_SPRITES[id];
      expect(def, id).toBeDefined();
      expect(def.w, id).toBe(8);
      expect(def.h, id).toBe(8);
      // S() pads short rows with transparency, so check the authored rows directly
      for (const frame of def.frames) {
        expect(frame.length, id).toBe(8);
        for (const row of frame) {
          expect(row.length, `${id} row "${row}"`).toBe(8);
          // the mid tier has no outlines (style bible section 6): the outline key 0 is never used
          expect(row.includes('0'), id).toBe(false);
        }
      }
    }
  });
});
