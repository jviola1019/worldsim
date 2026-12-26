/** Round 11 disasters: natural eruptions. Before 0.7.0 one was drawn often but hardly ever found its volcano (once in about 7,000 years). */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { BALANCE } from '../../src/config/balance';
import { climateMonthly } from '../../src/world/environment';
import { T } from '../../src/world/terrain';
import { HAZARD } from '../../src/world/tilemap';

/** Natural eruptions and earthquakes in `years` years of a hilly land with volcanoes at `vents`. */
function eruptions(vents: [number, number][], years = 1200, freq = 5) {
  const sim = makeSim('volcanoes', 64, (c) => { c.settings.startCivs = 0; }), m = sim.w.map;
  m.terrain.fill(T.HILLS);
  for (let i = 0; i < m.n; i++) m.hazard[i] &= ~HAZARD.VENT;
  for (const [x, y] of vents) m.hazard[m.idx(x, y)] |= HAZARD.VENT;
  sim.w.meta.settings.disasterFrequency = freq;
  const at: string[] = [];
  let quakes = 0;
  for (let month = 0; month < 12 * years; month++) {
    sim.fx.length = 0;
    climateMonthly(sim);
    for (const f of sim.fx) if (f.kind === 'dis.eruption') at.push(`${f.x},${f.y}`); else if (f.kind === 'dis.quake') quakes++;
  }
  return { at, quakes, due: (years * freq) / BALANCE.eruptionYears };
}

describe('natural eruptions', () => {
  it('come from the volcanoes only, each about once in eruptionYears', () => {
    const { at, due } = eruptions([[12, 12], [50, 40]]);
    expect(Math.abs(at.length / (2 * due) - 1)).toBeLessThan(0.25);
    expect(new Set(at)).toEqual(new Set(['12,12', '50,40']));
  });

  it('never happen in a world without a volcano', () => {
    expect(eruptions([], 400).at).toEqual([]);
  });

  it('are at most as frequent as earthquakes, however many volcanoes there are', () => {
    const { at, quakes } = eruptions(Array.from({ length: 12 }, (_, k): [number, number] => [4 + k * 5, 30]));
    expect(Math.abs(at.length / quakes - 1)).toBeLessThan(0.25);
  });
});
