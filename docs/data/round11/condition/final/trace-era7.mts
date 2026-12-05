// Decision trace for the era-7 observer probe (seed hash-a): one line per tick where any settlement's
// construction project or rush flag changes, then the year-2 hash. ROOT=<tree> npx tsx trace-era7.mts
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { encodeWorld } = await imp('src/persistence/serialize.ts');
const seed = process.env.SEED ?? 'hash-a';
const c = defaultConfig();
presetByKey('observer')!.apply(c);
c.settings.startEra = 7;
c.settings.startCivs = eraPeopleDefault('observer', 7);
c.name = 'Hash';
c.gen.seed = seed;
const sim = createSimulation(c);
const sig = () => [...sim.w.settlements.values()].map((s: any) => {
  const j = s.construction;
  return `${s.id}:${j ? [j.type, j.tile, j.upgrade ? 1 : 0, j.repair ? 1 : 0, j.rush ? 1 : 0].join(',') : '-'}:${s.rushing ? 1 : 0}`;
}).join(' | ');
let prev = sig();
console.log(`start ${sim.w.tick} ${prev}`);
const end = sim.w.tick + 2 * TICKS_PER_YEAR;
while (sim.w.tick < end) {
  sim.runTicks(1);
  const cur = sig();
  if (cur !== prev) { console.log(`t${sim.w.tick} y${sim.year} ${cur}`); prev = cur; }
}
sim.w.meta.createdAt = 0;
console.log(`year ${sim.year} sha256 ${createHash('sha256').update(encodeWorld(sim.w)).digest('hex')}`);
