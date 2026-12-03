// where does one nation's population go? per year: pop, towns, and per-tick deltas of births, deaths, famine, emigration, immigration
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const [preset, eraS, seed, civId, years] = process.argv.slice(2);
const c = defaultConfig();
presetByKey(preset as any)!.apply(c);
c.gen.seed = seed; c.gen.width = 128; c.gen.height = 128;
c.settings.startEra = Number(eraS);
c.settings.startCivs = eraPeopleDefault(preset as any, Number(eraS));
const sim = createSimulation(c);
const w = sim.w;
const cid = Number(civId);
const keys = ['births', 'deaths', 'famine', 'emigration', 'immigration'] as const;
const last = new Map<string, number>();
const pop = () => [...w.civs.get(cid)!.settlements].reduce((a, sid) => a + (w.settlements.get(sid)?.pop ?? 0), 0);
const nset = () => w.civs.get(cid)!.settlements.length;
console.log(`year 0\tpop ${Math.round(pop())}\ttowns ${nset()}`);
for (let y = 1; y <= Number(years); y++) {
  const acc: Record<string, number> = {};
  for (const k of keys) acc[k] = 0;
  let destroyed = 0, transfer = 0;
  const before = new Set(w.civs.get(cid)!.settlements);
  for (let t = 0; t < TICKS_PER_YEAR; t++) {
    sim.runTicks(1);
    for (const s of w.settlements.values()) {
      if (s.civId !== cid && !before.has(s.id)) continue;
      for (const k of keys) {
        const cur = (s.flows as any)[k] as number, id = `${s.id}:${k}`;
        const prev = last.get(id) ?? 0;
        acc[k] += cur >= prev ? cur - prev : cur;
        last.set(id, cur);
      }
    }
  }
  const after = new Set(w.civs.get(cid)!.settlements);
  for (const sid of before) if (!after.has(sid)) { const s = w.settlements.get(sid); if (!s) destroyed++; else if (s.civId !== cid) transfer++; }
  console.log(`year ${y}\tpop ${Math.round(pop())}\ttowns ${nset()}\tbirths ${Math.round(acc.births)}\tdeaths ${Math.round(acc.deaths)}\tfamine ${Math.round(acc.famine)}\temigr ${Math.round(acc.emigration)}\timmig ${Math.round(acc.immigration)}\tlostTownsDestroyed ${destroyed} transferred ${transfer}`);
}
