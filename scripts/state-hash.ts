/**
 * Round 11 follow-ups: a world-state hash probe. Runs fixed seeds for a fixed number of years and hashes the
 * natural history (herds, settlements, civilizations, event titles), so a change to the sim shows as a changed hash.
 *   npx tsx scripts/state-hash.ts [years]        (default 120)
 */
import { createHash } from 'node:crypto';
import { createSimulation } from '../src/sim/bootstrap';
import { defaultConfig } from '../src/config/laws';

const years = Number(process.argv[2] ?? 120);
const seeds = ['probe-a', 'probe-b', 'probe-c'];
for (const seed of seeds) {
  const cfg = defaultConfig();
  cfg.name = 'Probe';
  cfg.gen.seed = seed;
  cfg.gen.width = 64;
  cfg.gen.height = 64;
  cfg.settings.startEra = 4;
  cfg.settings.startCivs = 4;
  const sim = createSimulation(cfg);
  sim.runYears(years);
  const w = sim.w;
  const state = {
    herds: [...w.herds.values()].map((h) => [h.id, h.species, +h.count.toFixed(6), +h.x.toFixed(3), +h.y.toFixed(3)]),
    settlements: [...w.settlements.values()].map((s) => [s.id, +s.pop.toFixed(4)]),
    civs: [...w.civs.values()].map((c) => [c.id, c.alive, +c.population.toFixed(4)]),
    events: w.events.map((e) => `${e.year}:${e.title}`),
  };
  const hash = createHash('sha256').update(JSON.stringify(state)).digest('hex').slice(0, 16);
  console.log(`${seed} y${sim.year} herds=${w.herds.size} settlements=${w.settlements.size} events=${w.events.length} hash=${hash}`);
}
