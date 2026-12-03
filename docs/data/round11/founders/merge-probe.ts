/**
 * Founders (round 11, Task 2): Observer regression probe. Builds the default Observer world at era 1 (the same
 * settings scripts/mode-audit.ts configFor uses for 'observer') for three seeds, then prints the sha256 of the
 * encoded world (meta.createdAt zeroed) at year 0 and year 2, and the world population at year 50.
 * Run: node_modules/.bin/tsx docs/data/round11/founders/merge-probe.ts
 */
import { createHash } from 'node:crypto';
import { defaultConfig, presetByKey } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { encodeWorld } from '../../../../src/persistence/serialize';
import { boundaryPopulation } from '../../../../src/population/ledger';
import { mergeStats } from '../../../../src/population/bands';
import { endingStats } from '../../../../src/civilizations/civ';
import type { Simulation } from '../../../../src/sim/simulation';

function observerSim(seed: string): Simulation {
  const c = defaultConfig();
  c.name = 'Probe';
  c.gen.seed = seed;
  c.gen.width = 128;
  c.gen.height = 128;
  presetByKey('observer')!.apply(c);
  c.gen.width = 128;
  c.gen.height = 128;
  return createSimulation(c);
}

function hashOf(sim: Simulation): string {
  sim.w.meta.createdAt = 0;
  return createHash('sha256').update(encodeWorld(sim.w)).digest('hex');
}

for (const seed of ['hash-a', 'hash-b', 'hash-c']) {
  mergeStats.merges = 0;
  endingStats.warsEnded = 0;
  const sim = observerSim(seed);
  const year0 = hashOf(sim);
  sim.runYears(2);
  const year2 = hashOf(sim);
  sim.runYears(48);
  console.log(`${seed} year0 ${year0} year2 ${year2} pop50 ${boundaryPopulation(sim)} merges ${mergeStats.merges} warsEndedByDeath ${endingStats.warsEnded}`);
}
