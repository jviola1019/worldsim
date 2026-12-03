// Year-0 housing-to-pop and jobs-to-free-labour over the 12 famine worlds (read-only). ROOT=<tree>
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { BUILDINGS } = await imp('src/civilizations/buildings.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { workforceFromCohorts } = await imp('src/population/demography.ts');
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const freeLabour = (sim: any, s: any, civ: any) => { const ind = civ.caps.industry >= 0.5; const hours = ind ? 1 - clamp(BALANCE.hoursPerAutomation * civ.caps.automation + 0.08 * clamp(civ.caps.welfare, 0, 1), 0, 0.45) : 1; return Math.max(0, workforceFromCohorts(s.cohorts, ind ? 0.05 : 0.45) * hours - s.garrison); };
const worlds = ['observer:10:famine-1', 'observer:10:famine-2', 'observer:10:famine-3', 'observer:10:famine-4', 'realistic:10:famine-1', 'realistic:10:famine-2', 'realistic:10:famine-3', 'realistic:10:famine-4', 'observer:7:famine-1', 'observer:7:famine-2', 'realistic:7:famine-1', 'realistic:7:famine-2'];
for (const run of worlds) {
  const [preset, eraS, seed] = run.split(':');
  const ERA = Number(eraS);
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = 128; c.gen.height = 128;
  c.settings.startEra = ERA;
  c.settings.startCivs = eraPeopleDefault(preset as any, ERA);
  const sim = createSimulation(c);
  let pop = 0, housing = 0, jobs = 0, free = 0;
  for (const civ of sim.w.civs.values()) {
    if (!civ.alive) continue;
    for (const sid of civ.settlements) {
      const s = sim.w.settlements.get(sid)!;
      if (!s || s.mode !== 'cohort') continue;
      pop += s.pop; housing += s.housing;
      let j = 0;
      for (let t = 0; t < s.bld.length; t++) if (s.bld[t] && BUILDINGS[t]?.jobs) j += BUILDINGS[t].jobs * s.bld[t];
      jobs += j; free += freeLabour(sim, s, civ);
    }
  }
  console.log(`${run}\tpop ${Math.round(pop)}\thousing/pop ${(housing / pop).toFixed(3)}\tjobs/freeLabour ${(jobs / free).toFixed(3)}`);
}
