// Round 11 famine v4 diagnosis (read-only): natural era-1 starts, per year: bands vs towns population, per-nation food
// deficit over the year (prod vs use vs need), and per-town pool factor / stock cover / population.
// usage: ROOT=<tree> npx tsx diag.mts <years> <size> preset:era:seed ...
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { Good } = await imp('src/world/resources.ts');
const years = Number(process.argv[2]), size = Number(process.argv[3]);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
for (const spec of process.argv.slice(4)) {
  const [preset, eraS, seed] = spec.split(':');
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  c.settings.startEra = Number(eraS); c.settings.startCivs = eraPeopleDefault(preset as any, Number(eraS));
  const sim: any = createSimulation(c);
  const w = sim.w;
  const tag = `${preset}-e${eraS}-${seed}`;
  const lastP = new Map<number, number>(), lastU = new Map<number, number>(), lastN = new Map<number, number>();
  for (let y = 0; y <= years; y++) {
    const acc = new Map<number, { prod: number; use: number; need: number }>();
    if (y > 0) {
      for (let t = 0; t < TICKS_PER_YEAR; t++) {
        sim.runTicks(1);
        for (const civ of w.civs.values()) {
          if (!civ.alive) continue;
          const p = civ.acc.prod[Good.FOOD], u = civ.acc.use[Good.FOOD], n = civ.acc.foodNeed;
          const a = acc.get(civ.id) ?? { prod: 0, use: 0, need: 0 };
          const lp = lastP.get(civ.id) ?? 0, lu = lastU.get(civ.id) ?? 0, ln = lastN.get(civ.id) ?? 0;
          a.prod += p >= lp ? p - lp : p; a.use += u >= lu ? u - lu : u; a.need += n >= ln ? n - ln : n;
          acc.set(civ.id, a); lastP.set(civ.id, p); lastU.set(civ.id, u); lastN.set(civ.id, n);
        }
      }
    } else for (const civ of w.civs.values()) { lastP.set(civ.id, civ.acc.prod[Good.FOOD]); lastU.set(civ.id, civ.acc.use[Good.FOOD]); lastN.set(civ.id, civ.acc.foodNeed); }
    for (const civ of w.civs.values()) {
      if (!civ.alive) continue;
      const bandPop = civ.bands.reduce((a: number, id: number) => a + (w.bands.get(id)?.members.length ?? 0), 0);
      const towns = civ.settlements.map((sid: number) => w.settlements.get(sid)!).filter(Boolean);
      const townPop = towns.reduce((a: number, s: any) => a + s.pop, 0);
      const need = (bandPop + townPop) * BALANCE.foodNeedPerCapita;
      const reserve = civ.population * BALANCE.foodNeedPerCapita * BALANCE.foodReserveYears;
      const a = acc.get(civ.id) ?? { prod: 0, use: 0, need: 0 };
      const pool = civ.stock[Good.FOOD];
      const poolF = reserve > 0 ? BALANCE.growthFloor + (1 - BALANCE.growthFloor) * clamp01(pool / (reserve * BALANCE.growthReserveShare)) : 0;
      const deficit = a.prod < a.use ? 1 : 0;
      console.log(`ROW\t${tag}\tyear ${y}\tciv${civ.id}\tbandPop ${Math.round(bandPop)}\ttownPop ${Math.round(townPop)}\tnTowns ${towns.length}\tnBands ${civ.bands.length}\tyrProd ${Math.round(a.prod)}\tyrUse ${Math.round(a.use)}\tyrNeed ${Math.round(a.need)}\tdeficit ${deficit}\tpool/reserve ${(pool / Math.max(1, reserve)).toFixed(3)}\tpoolFactor ${poolF.toFixed(3)}`);
      for (const s of towns) {
        const tn = s.pop * BALANCE.foodNeedPerCapita;
        console.log(`TOWN\t${tag}\tyear ${y}\tciv${civ.id}\tsettlement${s.id}\tpop ${Math.round(s.pop)}\tfoodStock ${Math.round(s.food ?? 0)}\tcover ${(((s.food ?? 0)) / Math.max(1, tn)).toFixed(3)}\tflowsBirths ${Math.round(s.flows?.births ?? 0)}\tflowsDeaths ${Math.round(s.flows?.deaths ?? 0)}\tflowsFamine ${Math.round(s.flows?.famine ?? 0)}\tunrest ${(s.unrest ?? 0).toFixed(2)}`);
      }
    }
  }
}
