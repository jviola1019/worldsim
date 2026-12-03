// Round 11 famine v4 step 3 (read-only): per nation, every 5 years: population, towns, bands, and the cumulative
// population ledger (births, deaths, famine, disease, emigration, destroyed, lost, ...) plus food stock and yearly food.
// usage: ROOT=<tree> npx tsx ledger.mts <years> <size> preset:era:seed ...
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { Good } = await imp('src/world/resources.ts');
const years = Number(process.argv[2]), size = Number(process.argv[3]);
for (const spec of process.argv.slice(4)) {
  const [preset, eraS, seed] = spec.split(':');
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  c.settings.startEra = Number(eraS); c.settings.startCivs = eraPeopleDefault(preset as any, Number(eraS));
  const sim: any = createSimulation(c);
  const w = sim.w;
  for (let y = 0; y <= years; y++) {
    if (y > 0) sim.runYears(1);
    if (y % 5 && y !== years) continue;
    for (const civ of w.civs.values()) {
      if (!civ.alive || civ.id === 0) continue;
      const towns = civ.settlements.map((sid: number) => w.settlements.get(sid)).filter(Boolean);
      const townPop = towns.reduce((a: number, s: any) => a + s.pop, 0);
      const bandPop = civ.bands.reduce((a: number, id: number) => a + (w.bands.get(id)?.members.length ?? 0), 0);
      const L = civ.ledger ?? {};
      const led = Object.entries(L).filter(([, v]) => v).map(([k, v]) => `${k}=${Math.round(v as number)}`).join(' ');
      console.log(`LEDGER\t${spec}\tyear ${y}\tciv${civ.id}\tpopulation ${civ.population}\ttownPop ${Math.round(townPop)}\tbandPop ${Math.round(bandPop)}\tnTowns ${towns.length}\tfoodStock ${Math.round(civ.stock[Good.FOOD])}\tcapital ${towns.some((s: any) => s.capital) ? 1 : 0}\t${led}`);
    }
  }
}
