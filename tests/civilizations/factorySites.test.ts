/**
 * Owner, 2026-12-23: factories "Yes, at the edge". Industry stands together in the outer part of a town, workshops and
 * smithies stay nearer the centre, and fields keep out of the inner third.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { findSite } from '../../src/civilizations/urban';
import { B } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import { T } from '../../src/world/terrain';
import type { Settlement } from '../../src/sim/types';

const X = 32, Y = 32, R = 8;
/** An empty round town of radius 8 on even, fertile grass, far from any water. */
function town() {
  const sim = makeSim('factory-sites', 64, (c) => { c.settings.startEra = 6; }), m = sim.w.map; // a start that has towns
  const s = [...sim.w.settlements.values()][0] as Settlement;
  m.settle.fill(0); m.bld.fill(0); m.bldFlags.fill(0); m.dep.fill(0); m.river.fill(0); m.fire.fill(0);
  m.terrain.fill(T.GRASS); m.elev.fill(0.5); m.fert.fill(200); m.temp.fill(16); m.moist.fill(150);
  s.x = X; s.y = Y; s.radius = R;
  for (let i = 0; i < m.n; i++) if (Math.hypot(m.xOf(i) - X, m.yOf(i) - Y) <= R) { m.settle[i] = s.id; m.owner[i] = s.civId; }
  const far = (i: number) => Math.hypot(m.xOf(i) - X, m.yOf(i) - Y);
  /** Place `n` buildings one after the other, as the planner would, and return how far from the centre each went. */
  const put = (type: number, n: number): number[] => Array.from({ length: n }, () => {
    sim.w.tick++; // the own-tile memo is per tick
    const i = findSite(sim, s, BUILDINGS[type]);
    expect(i, BUILDINGS[type].key).not.toBeNull();
    m.bld[i!] = type;
    return far(i!);
  });
  return { sim, m, s, put, far };
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

describe('where a town puts its works and fields', () => {
  for (const type of [B.MILL, B.FACTORY, B.STEEL_MILL, B.REFINERY, B.CHIP_FAB, B.ROBOT_FACTORY]) {
    it(`${BUILDINGS[type].name}: in the outer half when a site is free there`, () => {
      for (const d of town().put(type, 6)) expect(d).toBeGreaterThan(R / 2);
    });
  }

  it('factories stand together', () => {
    const t = town();
    t.put(B.FACTORY, 6);
    const m = t.m, alone = [...m.bld].filter((b, i) => b === B.FACTORY && ![1, -1, m.w, -m.w].some((o) => m.bld[i + o] === B.FACTORY)).length;
    expect(alone).toBe(0);
  });

  it('workshops and smithies stay nearer the centre than factories, and homes nearer still', () => {
    const shops = mean([...town().put(B.WORKSHOP, 3), ...town().put(B.SMITHY, 3)]);
    expect(shops).toBeLessThan(mean(town().put(B.FACTORY, 6)));
    expect(mean(town().put(B.HOUSE, 6))).toBeLessThan(shops);
  });

  it('works leave good soil to the farms: they take the poor side of the town', () => {
    const t = town();
    for (let i = 0; i < t.m.n; i++) if (t.m.xOf(i) > X) t.m.fert[i] = 10;
    t.put(B.FACTORY, 6);
    for (let i = 0; i < t.m.n; i++) if (t.m.bld[i] === B.FACTORY) expect(t.m.xOf(i)).toBeGreaterThan(X);
  });
  it('a factory still finds a site when only the centre is free', () => {
    const t = town();
    for (let i = 0; i < t.m.n; i++) if (t.m.settle[i] && t.far(i) > 2) t.m.bld[i] = B.HOUSE;
    expect(t.put(B.FACTORY, 1)[0]).toBeLessThanOrEqual(2);
  });

  it('a field keeps out of the inner third, unless nothing else is left', () => {
    const t = town();
    for (const d of t.put(B.FARM, 120)) expect(d).toBeGreaterThan(R / 3);
    for (let i = 0; i < t.m.n; i++) if (t.m.settle[i] && !t.m.bld[i] && t.far(i) > R / 3) t.m.bld[i] = B.HOUSE;
    expect(t.put(B.FARM, 1)[0]).toBeLessThanOrEqual(R / 3);
  });
});
