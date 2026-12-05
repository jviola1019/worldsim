/**
 * Round 11 determinism probe (building-condition Task 6). For three seeds, builds the default Observer world at
 * era 1, then prints the sha256 of encodeWorld at year 0 and year 2, with meta.createdAt zeroed (wall clock).
 * Same code and seed must print the same lines.
 *   npx tsx docs/data/round11/condition/hash-probe.ts
 */
import { createHash } from 'node:crypto';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { encodeWorld } from '../../../../src/persistence/serialize';

const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

for (const seed of ['hash-a', 'hash-b', 'hash-c']) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = 1;
  c.settings.startCivs = eraPeopleDefault('observer', 1);
  c.name = 'Hash';
  c.gen.seed = seed;
  const sim = createSimulation(c);
  sim.w.meta.createdAt = 0;
  console.log(`${seed} year ${sim.year} sha256 ${hash(encodeWorld(sim.w))}`);
  sim.runYears(2);
  sim.w.meta.createdAt = 0;
  console.log(`${seed} year ${sim.year} sha256 ${hash(encodeWorld(sim.w))}`);
}
