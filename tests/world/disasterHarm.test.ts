/** Owner 2026-12-25: every disaster does something, says what it did, and reaches the news. */
import { describe, it, expect } from 'vitest';
import { makeSim, twin } from '../helpers';
import { BUILDINGS, isPlaceholder } from '../../src/civilizations/buildings';
import { BLDF } from '../../src/world/tilemap';
import { buildFeed } from '../../src/history/feed';
import { mediumOf } from '../../src/media/medium';
import { POWERS, applyPower } from '../../src/powers/powers';
import { asteroidImpact, eruption, gammaRayBurst, solarStorm } from '../../src/world/catastrophes';
import { waveTiles } from '../../src/world/floods';
import { climateMonthly } from '../../src/world/environment';
import type { Simulation } from '../../src/sim/simulation';

const base = makeSim('harm', 64, (c) => { c.settings.startEra = 8; });
base.w.laws.disasters = false;
base.w.laws.advancedWeapons = true;
base.runYears(1);
const m0 = base.w.map, towns = [...base.w.settlements.values()].sort((a, b) => b.pop - a.pop), town = towns[0];
/** The coast tile where a wave reaches most buildings (a long stretch of a town's coast is empty). */
const shore = (() => {
  let best = -1, most = 0;
  for (let i = 0; i < m0.n; i++) if (m0.settle[i] && m0.isLand(i) && m0.isCoastal(i)) {
    const n = [...waveTiles(m0, m0.xOf(i), m0.yOf(i), 6)].filter((k) => m0.bld[k] && m0.settle[k]).length;
    if (n > most) { most = n; best = i; }
  }
  return [m0.xOf(best), m0.yOf(best)] as const;
})();
const people = (s: Simulation) => [...s.w.settlements.values()].reduce((a, t) => a + (t.mode === 'cohort' ? t.cohorts.reduce((x, y) => x + y, 0) : t.members.length), 0);
const built = (s: Simulation) => { let n = 0; for (let i = 0; i < m0.n; i++) { const m = s.w.map, b = m.bld[i]; if (b && m.settle[i] && !(m.bldFlags[i] & BLDF.PART) && !isPlaceholder(b) && BUILDINGS[b].category !== 'food') n++; } return n; };
const trees = (s: Simulation) => s.w.map.veg.reduce((a, b) => a + b, 0);
const burning = (s: Simulation) => s.w.map.fire.reduce((a, b) => a + (b ? 1 : 0), 0);
const cast = (id: string, at: readonly [number, number] = [town.x, town.y]) => {
  const sim = twin(base), from = sim.w.ids.event;
  expect(applyPower(sim, id, at[0], at[1], 2, { selectedCiv: 0 }), id).toBeNull();
  return { sim, told: sim.w.events.filter((e) => e.id > from) };
};
const gdp = (s: Simulation) => [...s.w.civs.values()].reduce((a, c) => a + c.econ.gdp, 0);

describe('each disaster does its harm', () => {
  it.each(['meteor', 'earthquake', 'volcano', 'flood', 'storm', 'tornado', 'tsunami', 'blizzard'])('%s: people die at once, and the news says how many', (k) => {
    const { sim, told } = cast('dis_' + k, k === 'tsunami' ? shore : undefined), dead = people(base) - people(sim);
    expect(dead).toBeGreaterThan(1);
    const e = told.find((x) => x.cat === 'disaster')!;
    const said = Number(/\(([\d,]+) dead/.exec(e.title)![1].replace(/,/g, ''));
    expect(Math.abs(said - dead)).toBeLessThanOrEqual(1);
  });

  it.each(['meteor', 'earthquake', 'volcano', 'flood', 'storm', 'tornado', 'tsunami'])('%s: buildings fall, as many as the news says', (k) => {
    let lost = 0;
    for (let n = 0; n < 6; n++) {
      const sim = twin(base);
      for (let j = 0; j <= n; j++) sim.rng.float(); // another throw of the dice
      const before = built(sim), from = sim.w.ids.event, [x, y] = k === 'tsunami' ? shore : [town.x, town.y];
      applyPower(sim, 'dis_' + k, x, y, 2, { selectedCiv: 0 });
      const gone = before - built(sim), title = sim.w.events.find((e) => e.id > from)!.title;
      if (gone) expect(title).toMatch(new RegExp(`${gone} buildings? lost\\)$`));
      lost += gone;
    }
    expect(lost).toBeGreaterThan(0);
  });

  it('storms, blizzards, tornadoes and eruptions strip trees; lightning and fire set the town alight and say so', () => {
    for (const k of ['storm', 'blizzard', 'tornado', 'volcano']) expect(trees(cast('dis_' + k).sim), k).toBeLessThan(trees(base));
    for (const k of ['lightning', 'fire']) {
      const { sim, told } = cast('dis_' + k);
      expect(burning(sim), k).toBeGreaterThan(burning(base));
      expect(told.map((e) => e.title).join(), k).toContain(town.name);
    }
  });

  it('a drought keeps the region dry for more than a year and cuts its harvest by a third or more; rain ends it', () => {
    const { sim } = cast('dis_drought'), calm = twin(base), c = sim.w.climate;
    const cell = ((town.y / c.cellSize) | 0) * c.cellsX + ((town.x / c.cellSize) | 0);
    const farms = (s: Simulation) => s.w.settlements.get(town.id)!.output[0];
    for (let month = 0; month < 14; month++) { sim.runTicks(10); calm.runTicks(10); expect(c.rain[cell]).toBeLessThan(-0.6); }
    expect(farms(sim) / farms(calm)).toBeLessThan(0.67);
    applyPower(sim, 'rain', town.x, town.y, 1, { selectedCiv: 0 });
    climateMonthly(sim);
    expect(c.rain[cell]).toBeGreaterThan(0.3);
  });

  it('a plague infects the town and kills within half a year', () => {
    const { sim } = cast('dis_plague'), calm = twin(base), id = sim.w.ids.disease;
    sim.runTicks(60); calm.runTicks(60);
    expect(sim.w.diseases.get(id)!.totalDeaths).toBeGreaterThan(10);
  });

  it('a solar storm costs a year of output, a superflare more, and each says how many nations lost power', () => {
    const calm = twin(base); calm.runYears(1);
    const after = (id: string) => { const { sim, told } = cast(id); expect(told[0].title).toMatch(/power grids in \d+ nations?/); sim.runYears(1); return gdp(sim) / gdp(calm); };
    const storm = after('emp'), flare = after('superflare');
    expect(storm).toBeLessThan(0.97);
    expect(flare).toBeLessThan(storm);
  });

  it('warming and cooling the world change its temperature and are told', () => {
    for (const [id, sign] of [['climate_warm', 1], ['climate_cool', -1]] as const) {
      const { sim, told } = cast(id);
      expect((sim.w.climate.anomaly - base.w.climate.anomaly) * sign).toBeCloseTo(1);
      expect(told.length, id).toBe(1);
    }
  });
});

describe('every disaster reaches the news', () => {
  const ids = POWERS.filter((p) => p.cat === 'disaster').map((p) => p.id).concat('nuke', 'asteroid', 'supervolcano', 'superflare', 'emp', 'gamma_burst', 'climate_warm');
  it.each(ids)('%s has a post in the world feed, told by a living nation', (id) => {
    const { sim, told } = cast(id, id === 'dis_tsunami' ? shore : undefined), posts = buildFeed(sim, 0, 10).filter((p) => told.some((e) => e.id === p.eventId));
    expect(posts.length).toBeGreaterThan(0);
    expect(sim.w.civs.get(posts[0].civId)?.alive).toBe(true);
    expect(posts[0].text.length).toBeGreaterThan(20);
    if (told[0].civs.length > 2) expect(posts[posts.length - 1].medium, 'the teller tells it in its own medium').toBe(mediumOf(sim.w.civs.get(posts[posts.length - 1].civId)));
  });

  it('so do the ones nature sends', () => {
    const runs: [string, (s: Simulation) => void][] = [
      ['airburst', (s) => asteroidImpact(s, town.x, town.y, 'airburst')], ['asteroid', (s) => asteroidImpact(s, town.x, town.y, 'major')], ['great eruption', (s) => eruption(s, 7, [town.x, town.y])],
      ['geomagnetic storm', (s) => solarStorm(s, false)], ['superflare', (s) => solarStorm(s, true)], ['gamma-ray burst', (s) => gammaRayBurst(s)],
    ];
    for (const [name, run] of runs) {
      const sim = twin(base), from = sim.w.ids.event;
      run(sim);
      for (const e of sim.w.events.filter((x) => x.id > from)) expect(buildFeed(sim, 0, 20).some((p) => p.eventId === e.id), `${name}: ${e.title}`).toBe(true);
    }
  });
});
