// Natural-start hash probe: encodeWorld at t0 and after 2 years, createdAt zeroed (sha256 hex).
// usage: ROOT=<tree> npx tsx hash.mts <size> <label>:<preset|default>:<era>:<seed> ...
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { encodeWorld } = await imp('src/persistence/serialize.ts');
const size = Number(process.argv[2]);
const hashOf = (sim: any) => {
  sim.w.meta.createdAt = 0;
  return createHash('sha256').update(encodeWorld(sim.w)).digest('hex');
};
for (const spec of process.argv.slice(3)) {
  const [label, preset, eraS, seed] = spec.split(':');
  const c = defaultConfig();
  if (preset !== 'default') presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  if (eraS) c.settings.startEra = Number(eraS);
  const sim = createSimulation(c);
  const t0 = hashOf(sim);
  sim.runYears(2);
  console.log(`${label} t0=${t0} y2=${hashOf(sim)}`);
}
