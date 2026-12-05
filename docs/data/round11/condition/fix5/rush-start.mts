// Round 11 condition fix 5: how many developed-start cities would rush their first project at year 0 (read-only).
// Rush decision = rushPropensity(civ) * rushPressure(sim, s) >= 1 (civilizations/condition.ts). Usage: ROOT=<tree> npx tsx rush-start.mts
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { rushPropensity, rushPressure } = await imp('src/civilizations/condition.ts');
for (const [seed, size] of [['cond-era7-d', 96], ['famine-1', 128]] as const) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = 7;
  c.settings.startCivs = eraPeopleDefault('observer', 7);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  const sim = createSimulation(c);
  let cities = 0, homeless = 0, wouldRush = 0, pressureSum = 0;
  for (const s of sim.w.settlements.values()) {
    const civ = sim.w.civs.get(s.civId)!;
    cities++;
    if (s.pop > s.housing) homeless++;
    const p = rushPressure(sim, s);
    pressureSum += p;
    if (rushPropensity(civ) * p >= 1) wouldRush++;
  }
  console.log(`START\t${seed}\tsize ${size}\tcities ${cities}\thomeless ${homeless}\twouldRushFirstProject ${wouldRush}\tmeanPressure ${(pressureSum / Math.max(1, cities)).toFixed(2)}`);
}
