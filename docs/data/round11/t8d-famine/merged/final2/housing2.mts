// Year-0 start population, housing-to-pop and jobs-to-labour: summed, and per nation (median and worst). ROOT=<tree>
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { BUILDINGS } = await imp('src/civilizations/buildings.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { workforceFromCohorts } = await imp('src/population/demography.ts');
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const freeLabour = (s: any, civ: any) => { const ind = civ.caps.industry >= 0.5; const hours = ind ? 1 - clamp(BALANCE.hoursPerAutomation * civ.caps.automation + 0.08 * clamp(civ.caps.welfare, 0, 1), 0, 0.45) : 1; return Math.max(0, workforceFromCohorts(s.cohorts, ind ? 0.05 : 0.45) * hours - s.garrison); };
const worlds = [['observer', 10, 'famine-1'], ['observer', 10, 'famine-2'], ['observer', 10, 'famine-3'], ['observer', 10, 'famine-4'], ['realistic', 10, 'famine-1'], ['realistic', 10, 'famine-2'], ['realistic', 10, 'famine-3'], ['realistic', 10, 'famine-4'], ['observer', 7, 'famine-1'], ['observer', 7, 'famine-2'], ['realistic', 7, 'famine-1'], ['realistic', 7, 'famine-2']] as const;
const group: Record<string, { pop: number; housing: number; jobs: number; labour: number; hp: number[]; jl: number[] }> = {};
for (const [preset, era, seed] of worlds) {
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = 128; c.gen.height = 128;
  c.settings.startEra = era;
  c.settings.startCivs = eraPeopleDefault(preset as any, era);
  const sim = createSimulation(c);
  const g = (group[`${preset}-e${era}`] ??= { pop: 0, housing: 0, jobs: 0, labour: 0, hp: [], jl: [] });
  for (const civ of sim.w.civs.values() as any) {
    if (!civ.alive) continue;
    let pop = 0, housing = 0, jobs = 0, labour = 0;
    for (const sid of civ.settlements) {
      const s: any = sim.w.settlements.get(sid);
      if (!s || s.mode !== 'cohort') continue;
      pop += s.pop; housing += s.housing;
      for (let t = 0; t < s.bld.length; t++) if (s.bld[t] && BUILDINGS[t]?.jobs) jobs += BUILDINGS[t].jobs * s.bld[t];
      labour += freeLabour(s, civ);
    }
    if (pop <= 0) continue;
    g.pop += pop; g.housing += housing; g.jobs += jobs; g.labour += labour;
    g.hp.push(housing / pop); g.jl.push(jobs / Math.max(1, labour));
  }
}
const med = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
for (const [k, g] of Object.entries(group)) {
  console.log(`${k}\tpop ${Math.round(g.pop)}\thousing/pop sum ${(g.housing / g.pop).toFixed(3)} median ${med(g.hp).toFixed(3)} worst(min) ${Math.min(...g.hp).toFixed(3)}\tjobs/labour sum ${(g.jobs / g.labour).toFixed(3)} median ${med(g.jl).toFixed(3)} worst(min) ${Math.min(...g.jl).toFixed(3)}\tnations ${g.hp.length}`);
}
