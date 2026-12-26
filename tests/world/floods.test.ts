/** Round 11 disasters: water follows the land. Floods fill low ground, tsunamis come from the sea, and only towns that get wet lose people. */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { BALANCE } from '../../src/config/balance';
import { applyPower } from '../../src/powers/powers';
import { floodSite, floodTiles, waveTiles } from '../../src/world/floods';
import { climateMonthly, triggerDisaster } from '../../src/world/environment';
import { TileMap } from '../../src/world/tilemap';
import { T } from '../../src/world/terrain';
import type { Simulation } from '../../src/sim/simulation';

/** A 24 x 24 plain at height 0.1 with the sea in the four western columns, a ridge of hills at x = 14 and high ground behind it. */
function plain(): TileMap {
  const m = new TileMap(24, 24);
  for (let i = 0; i < m.n; i++) {
    const x = m.xOf(i);
    m.terrain[i] = x < 4 ? T.SHALLOW : x === 14 ? T.HILLS : T.GRASS;
    m.elev[i] = x < 4 ? -0.05 : x > 14 ? 0.5 : 0.02 + x * 0.01;
  }
  return m;
}
const high = (m: TileMap, i: number) => m.terrain[i] === T.HILLS || m.terrain[i] === T.MOUNTAIN;
const empty = (seed: string, size = 64) => makeSim(seed, size, (c) => { c.settings.startCivs = 0; });

describe('floods', () => {
  it('cover only joined low land: no hill, no mountain, no water, nothing above the bank', () => {
    const sim = empty('flood-rule'), m = sim.w.map;
    let seen = 0;
    for (let i = 0; i < m.n; i += 7) {
      if (!m.isLand(i) || high(m, i)) continue;
      const wet = floodTiles(m, m.xOf(i), m.yOf(i), 5);
      expect(wet.has(i)).toBe(true);
      for (const j of wet) expect(m.isLand(j) && !high(m, j) && m.elev[j] <= m.elev[i] + BALANCE.floodBankHeight + 1e-6).toBe(true);
      seen += wet.size;
    }
    expect(seen).toBeGreaterThan(200);
    const p = plain(), wet = [...floodTiles(p, 12, 12, 6)];
    expect(wet.some((i) => p.xOf(i) > 14), 'water does not jump a ridge').toBe(false);
  });

  it('refuse high ground with a reason, and fill the low land around a tapped lake or river mouth', () => {
    const sim = empty('flood-power'), m = sim.w.map, peak = m.terrain.findIndex((_, i) => high(m, i));
    expect(applyPower(sim, 'dis_flood', m.xOf(peak), m.yOf(peak), 2, { selectedCiv: 0 })).toBe('This ground is too high to flood');
    expect(sim.fx.length).toBe(0);
    const shore = m.terrain.findIndex((_, i) => !m.isLand(i) && floodTiles(m, m.xOf(i), m.yOf(i), 3).size > 0);
    expect(shore).toBeGreaterThanOrEqual(0);
    expect(applyPower(sim, 'dis_flood', m.xOf(shore), m.yOf(shore), 2, { selectedCiv: 0 })).toBeNull();
  });

  it('start by themselves at a river in a wet region, and nowhere else', () => {
    const sim = empty('flood-rate-1', 96), m = sim.w.map, c = sim.w.climate;
    c.rain.fill(0);
    expect(floodSite(sim)).toBe(-1);
    c.rain.fill(0.6);
    for (let k = 0; k < 20; k++) { const i = floodSite(sim); expect(m.isRiver(i) && !high(m, i)).toBe(true); }
    const river = m.river.findIndex((_, i) => m.isRiver(i) && !high(m, i)), cell = ((m.yOf(river) / c.cellSize) | 0) * c.cellsX + ((m.xOf(river) / c.cellSize) | 0);
    c.rain.fill(0);
    c.rain[cell] = 0.6;
    const at = floodSite(sim);
    expect(((m.yOf(at) / c.cellSize) | 0) * c.cellsX + ((m.xOf(at) / c.cellSize) | 0)).toBe(cell);
  });

  it('come about as often as earthquakes where the land is wet', () => {
    const count: Record<string, number> = {};
    for (const seed of ['flood-rate-1', 'flood-rate-2']) {
      const sim = empty(seed, 128);
      sim.w.meta.settings.disasterFrequency = 5;
      for (let month = 0; month < 12 * 200; month++) {
        sim.fx.length = 0;
        climateMonthly(sim);
        for (const f of sim.fx) count[f.kind] = (count[f.kind] ?? 0) + 1;
      }
    }
    expect(count['dis.quake']).toBeGreaterThan(30);
    expect(count['dis.flood'] / count['dis.quake']).toBeGreaterThan(0.5);
    expect(count['dis.flood'] / count['dis.quake']).toBeLessThan(1.5);
  });
});

describe('tsunamis', () => {
  it('come from the sea, stop at high ground and reach only a few tiles inland', () => {
    const m = plain(), wet = [...waveTiles(m, 5, 12, 6)];
    expect(wet.length).toBeGreaterThan(8);
    for (const i of wet) expect(m.xOf(i) >= 4 && m.xOf(i) < 4 + BALANCE.waveReach).toBe(true);
    for (let y = 0; y < 24; y++) m.elev[m.idx(5, y)] = 0.4; // a cliff behind the beach
    expect([...waveTiles(m, 5, 12, 6)].every((i) => m.xOf(i) === 4)).toBe(true);
    expect(waveTiles(m, 20, 12, 5).size, 'no sea in reach').toBe(0);
  });

  it('answer with a reason inland and far out at sea', () => {
    const sim = empty('wave-power'), m = sim.w.map;
    m.terrain.fill(T.GRASS); m.elev.fill(0.05);
    const go = (x: number, y: number) => applyPower(sim, 'dis_tsunami', x, y, 2, { selectedCiv: 0 });
    expect(go(32, 32)).toBe('Tap the sea or a coast');
    m.terrain.fill(T.OCEAN); m.elev.fill(-0.2);
    expect(go(32, 32)).toBe('No coast is close enough for the wave');
    for (let y = 0; y < 64; y++) for (let x = 36; x < 64; x++) { m.terrain[m.idx(x, y)] = T.GRASS; m.elev[m.idx(x, y)] = 0.03; }
    expect(sim.fx.length).toBe(0);
    expect(go(32, 32)).toBeNull();
    expect(sim.fx[0].tiles!.size).toBeGreaterThan(0);
  });
});

describe('deaths follow the water', () => {
  /** One town of 10,000 on a plain; `wet` is the share of its land lying low, on its western side. */
  function town(share: number): { sim: Simulation; dead: number } {
    const sim = makeSim('wet-town', 64, (c) => { c.settings.startEra = 4; }), m = sim.w.map, s = [...sim.w.settlements.values()].find((o) => o.mode === 'cohort')!, people = () => s.cohorts.reduce((a, b) => a + b, 0);
    for (const o of [...sim.w.settlements.values()]) if (o !== s) sim.w.settlements.delete(o.id);
    s.cohorts = s.cohorts.map((n) => n * 10000 / people()); s.pop = 10000; s.radius = 4;
    const land: number[] = [];
    for (let i = 0; i < m.n; i++) {
      m.terrain[i] = T.GRASS; m.elev[i] = 0.5; m.river[i] = 0; m.bld[i] = 0;
      const mine = Math.hypot(m.xOf(i) - s.x, m.yOf(i) - s.y) <= 4;
      m.settle[i] = mine ? s.id : 0;
      if (mine) land.push(i);
    }
    land.sort((a, b) => m.xOf(a) - m.xOf(b) || a - b).slice(0, Math.round(land.length * share)).forEach((i) => { m.elev[i] = 0.1; });
    if (!share) m.elev[m.idx(s.x > 32 ? s.x - 7 : s.x + 7, s.y)] = 0.1;
    const start = share ? land[0] : m.idx(s.x > 32 ? s.x - 7 : s.x + 7, s.y), before = people();
    triggerDisaster(sim, 'flood', m.xOf(start), m.yOf(start), 12);
    return { sim, dead: before - people() };
  }

  it('a dry town loses nobody, one half under water half as many as one wholly under water', () => {
    const none = town(0), half = town(0.5), all = town(1);
    expect(none.dead).toBe(0);
    expect(none.sim.w.events.at(-1)!.title).toBe('A great flood struck uninhabited land');
    expect(all.dead).toBeGreaterThan(50);
    expect(half.dead / all.dead).toBeGreaterThan(0.42);
    expect(half.dead / all.dead).toBeLessThan(0.58);
  });
});
