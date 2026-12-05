/**
 * Round 11 Part 1.3: the world each events-audit mode starts from, shared by scripts/events-audit.ts and
 * tests/modes/realEvents.test.ts so the test checks the same build the audit runs.
 *
 *   empty  Realistic from one placed band (startEra 1, no nations seeded, one band of 20 on the first land tile
 *          at or after the map's middle index). 6 worlds x 1,000 years.
 *   era10  Realistic started at era 10 with 6 nations. 6 worlds x 300 years.
 */
import { defaultConfig, PRESETS } from '../../src/config/laws';
import { createSimulation } from '../../src/sim/bootstrap';
import type { Simulation } from '../../src/sim/simulation';
import { spawnBand } from '../../src/population/bands';

export type EventsMode = 'empty' | 'era10';

export const EVENTS_MODES: Record<EventsMode, { worlds: number; years: number; startEra: number; startCivs: number; placeBand: boolean }> = {
  empty: { worlds: 6, years: 1000, startEra: 1, startCivs: 0, placeBand: true },
  era10: { worlds: 6, years: 300, startEra: 10, startCivs: 6, placeBand: false },
};

export type EventsSpec = Pick<(typeof EVENTS_MODES)[EventsMode], 'startEra' | 'startCivs' | 'placeBand'>;

export function buildEventsWorld(mode: EventsMode, seed: string, size: number): Simulation {
  return buildEventsSpec(EVENTS_MODES[mode], seed, size);
}

export function buildEventsSpec(spec: EventsSpec, seed: string, size: number): Simulation {
  const c = defaultConfig();
  PRESETS.find((p) => p.key === 'realistic')!.apply(c);
  c.name = 'Events audit';
  c.gen.seed = seed;
  c.gen.width = size;
  c.gen.height = size;
  c.settings.startEra = spec.startEra;
  c.settings.startCivs = spec.startCivs;
  const sim = createSimulation(c);
  if (spec.placeBand) {
    const m = sim.w.map;
    for (let i = Math.floor(m.n / 2); i < m.n; i++) {
      if (!m.isLand(i)) continue;
      spawnBand(sim, m.xOf(i), m.yOf(i), 'human', 20);
      break;
    }
  }
  return sim;
}
