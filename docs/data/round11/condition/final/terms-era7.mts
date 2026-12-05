// Prints the rush inputs of every settlement at a given tick (seed hash-a, era 7). ROOT=<tree> TICK=117 npx tsx terms-era7.mts
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { rushPropensity, rushPressure } = await imp('src/civilizations/condition.ts');
const c = defaultConfig();
presetByKey('observer')!.apply(c);
c.settings.startEra = 7;
c.settings.startCivs = eraPeopleDefault('observer', 7);
c.name = 'Hash';
c.gen.seed = 'hash-a';
const sim = createSimulation(c);
const tick = Number(process.env.TICK ?? 117);
while (sim.w.tick < tick) sim.runTicks(1);
const s = sim.w.settlements.get(7)!;
const civ = sim.w.civs.get(s.civId)!;
const boom = s.capital && s.popYearAgo ? (s.pop / s.popYearAgo - 1) / 0.03 : 0;
console.log(JSON.stringify({ tick: sim.w.tick, capital: s.capital, pop: s.pop, popYearAgo: s.popYearAgo, housing: s.housing,
  boomRaw: boom, propensity: rushPropensity(civ), pressure: rushPressure(sim, s), product: rushPropensity(civ) * rushPressure(sim, s) }));
