/** Round 11 disasters: a tornado strikes the tiles it passes over, and nothing else. */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import { POWERS, applyPower } from '../../src/powers/powers';
import { climateMonthly, triggerDisaster } from '../../src/world/environment';
import { isTornadoSite, tornadoPath } from '../../src/world/tornado';
import { T } from '../../src/world/terrain';
import { placesOf } from '../../src/rendering/disasters/stage';
import { tornadoAt } from '../../src/rendering/disasters/weather';
import { TILE } from '../../src/rendering/camera';

const world = (seed: string, civs = 0, size = 64) => makeSim(seed, size, (c) => { c.settings.startCivs = civs; });
/** A mild plain everywhere, without buildings, rivers or towns' marks. */
function plain(seed: string) {
  const sim = world(seed), m = sim.w.map;
  m.terrain.fill(T.GRASS); m.elev.fill(0.1); m.temp.fill(14); m.veg.fill(100); m.bld.fill(0); m.settle.fill(0);
  return { sim, m };
}

describe('the path of a tornado', () => {
  it('is joined, on land, and at least three tiles long on an open plain; it runs east and towards the pole', () => {
    const { sim, m } = plain('twist');
    for (const [y, pole] of [[10, -1], [54, 1]]) for (let n = 0; n < 20; n++) {
      const p = tornadoPath(sim, 20, y, 8);
      expect(p.length).toBe(8);
      expect(new Set(p).size).toBe(8);
      for (let k = 1; k < p.length; k++) {
        const dx = m.xOf(p[k]) - m.xOf(p[k - 1]), dy = m.yOf(p[k]) - m.yOf(p[k - 1]);
        expect(Math.max(Math.abs(dx), Math.abs(dy))).toBe(1);
        expect(dx >= 0 && dy * pole >= 0).toBe(true);
      }
    }
  });

  it('stops at the sea, at mountains and at the edge of the map', () => {
    const { sim, m } = plain('twist-2');
    for (let y = 0; y < 64; y++) { m.terrain[m.idx(30, y)] = T.SHALLOW; m.terrain[m.idx(10, y)] = T.MOUNTAIN; }
    for (let n = 0; n < 20; n++) {
      for (const [x, stop] of [[27, 30], [7, 10], [61, 64]]) for (const i of tornadoPath(sim, x, 32, 10)) expect(m.xOf(i)).toBeLessThan(stop);
    }
    expect(tornadoPath(sim, 30, 32, 10)).toEqual([]);
    expect(tornadoPath(sim, 10, 32, 10)).toEqual([]);
  });

  it('starts by itself only on flat, mild land', () => {
    const { m } = plain('twist-3'), i = m.idx(20, 20);
    expect(isTornadoSite(m, i)).toBe(true);
    m.temp[i] = 2; expect(isTornadoSite(m, i)).toBe(false);
    m.temp[i] = 27; expect(isTornadoSite(m, i)).toBe(false);
    m.temp[i] = 14;
    for (const t of [T.HILLS, T.MOUNTAIN, T.SHALLOW]) { m.terrain[i] = t; expect(isTornadoSite(m, i)).toBe(false); }
  });
});

describe('what a tornado does', () => {
  it('only the tiles on its path lose buildings and trees, and the picture runs along them', () => {
    const { sim, m } = plain('twist-4');
    m.bld.fill(B.FARM);
    triggerDisaster(sim, 'tornado', 20, 32, 8);
    const f = sim.fx[0], path = new Set<number>();
    expect([f.kind, f.label]).toEqual(['dis.tornado', 'Tornado']);
    for (let k = 0; k < f.path!.length; k += 2) path.add(m.idx(f.path![k], f.path![k + 1]));
    let lost = 0, thinned = 0;
    for (let i = 0; i < m.n; i++) {
      if (m.bld[i] !== B.FARM) { lost++; expect(path.has(i)).toBe(true); }
      if (m.veg[i] !== 100) { thinned++; expect(path.has(i)).toBe(true); }
    }
    expect(lost).toBeGreaterThan(0);
    expect(thinned).toBe(path.size);
    const drawn = placesOf(f, m)[0].path!;
    for (let p = 0; p <= 1; p += 0.05) {
      const at = tornadoAt(drawn, p), near = [...path].some((i) => Math.hypot(m.xOf(i) * TILE + TILE / 2 - at.x, m.yOf(i) * TILE + TILE / 2 - at.y) <= TILE);
      expect(near, `the funnel at ${p.toFixed(2)}`).toBe(true);
    }
  });

  it('strikes its whole path, however far a diagonal one runs', () => {
    const { sim, m } = plain('twist-5');
    let farthest = 0;
    for (let n = 0; n < 40; n++) {
      m.veg.fill(100); sim.fx.length = 0;
      triggerDisaster(sim, 'tornado', 20, 40, 10);
      const p = sim.fx[0].path!;
      for (let k = 0; k < p.length; k += 2) {
        farthest = Math.max(farthest, Math.hypot(p[k] - 20, p[k + 1] - 40));
        expect(m.veg[m.idx(p[k], p[k + 1])], `tile ${k / 2} of strike ${n}`).toBeLessThan(100);
      }
    }
    expect(farthest).toBeGreaterThan(10); // some of them did run farther than their number of tiles
  });

  it('people die only in towns it passes through', () => {
    const run = (dx: number) => {
      const sim = makeSim('twist-town', 64, (c) => { c.settings.startEra = 4; }), m = sim.w.map, s = [...sim.w.settlements.values()].filter((o) => o.mode === 'cohort').sort((a, b) => b.pop - a.pop)[0];
      for (const o of [...sim.w.settlements.values()]) if (o !== s) sim.w.settlements.delete(o.id);
      m.terrain.fill(T.GRASS);
      s.x = 32; s.y = 32; s.radius = 3;
      for (let i = 0; i < m.n; i++) m.settle[i] = Math.hypot(m.xOf(i) - 32, m.yOf(i) - 32) <= 3 ? s.id : 0;
      const people = () => s.cohorts.reduce((a, b) => a + b, 0), before = people();
      triggerDisaster(sim, 'tornado', 30 + dx, 32, 8);
      return { dead: before - people(), title: sim.w.events.at(-1)!.title, name: s.name };
    };
    const through = run(0), past = run(8);
    expect(through.dead).toBeGreaterThan(0);
    expect(through.title).toContain(`A tornado struck ${through.name}`);
    expect(past.dead).toBe(0);
    expect(past.title).toBe('A tornado struck uninhabited land');
  });
});

describe('tornadoes among the other disasters', () => {
  it('are offered as a power beside the storm, with a reason where they cannot be', () => {
    const p = POWERS.find((q) => q.id === 'dis_tornado')!, storm = POWERS.find((q) => q.id === 'dis_storm')!;
    expect([p.cat, p.grounded, p.kind, p.destructive]).toEqual([storm.cat, storm.grounded, storm.kind, storm.destructive]);
    const { sim, m } = plain('twist-5');
    expect(applyPower(sim, 'dis_tornado', 20, 32, 2, { selectedCiv: 0 })).toBeNull();
    expect(sim.fx[0].path!.length).toBeGreaterThanOrEqual(6);
    m.terrain.fill(T.MOUNTAIN);
    expect(applyPower(sim, 'dis_tornado', 20, 32, 2, { selectedCiv: 0 })).toBe('A tornado needs open, flat land');
  });

  it('come as often as earthquakes, which come as often as before', () => {
    const count: Record<string, number> = {}, years = 1200, freq = 5;
    for (const seed of ['flood-rate-1', 'flood-rate-2', 'flood-rate-3']) {
      const sim = world(seed, 0, 128);
      sim.w.meta.settings.disasterFrequency = freq;
      for (let month = 0; month < 12 * years / 3; month++) {
        sim.fx.length = 0;
        climateMonthly(sim);
        for (const f of sim.fx) count[f.kind] = (count[f.kind] ?? 0) + 1;
      }
    }
    const due = years * 12 * 0.012 * freq / 4; // each kind's share before the tornado was added: 216
    expect(Math.abs(count['dis.quake'] / due - 1)).toBeLessThan(0.2);
    expect(Math.abs(count['dis.tornado'] / due - 1)).toBeLessThan(0.2);
  });
});
