// Worst-nation diagnostic (civ 7, observer e7 famine-1): per year greenhouse counts, cut, elecShare, pool draws, shortage. ROOT=<tree>
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { Good } = await imp('src/world/resources.ts');
const CIV = Number(process.env.DBG_CIV ?? 7);
const c = defaultConfig();
presetByKey('observer' as any)!.apply(c);
c.gen.seed = 'famine-1'; c.gen.width = 128; c.gen.height = 128;
c.settings.startEra = 7;
c.settings.startCivs = eraPeopleDefault('observer' as any, 7);
const sim = createSimulation(c);
const rows: any[] = [];
(globalThis as any).__dbg = rows;
const civ = () => sim.w.civs.get(CIV)!;
console.log(`year\tcivAlive\tpop\ttowns\tgreenhouses\tcutFoodSum\tmeanServed\tmeanElecShare\tpoolDrawSum\tshortMonths\tstockFoodEnd\tfoodShortYear/needYear`);
for (let y = 0; y < 20; y++) {
  const start = rows.length;
  const shortBefore = civ()?.acc.foodShort ?? 0;
  sim.runYears(1);
  const c2 = civ();
  if (!c2) { console.log(`${y + 1}\tgone`); continue; }
  const yr = rows.slice(start);
  const cut = yr.reduce((a, r) => a + r.cut, 0);
  const served = yr.filter((r) => r.greenNeed > 0);
  const meanServed = served.length ? served.reduce((a, r) => a + r.served, 0) / served.length : NaN;
  const meanShare = yr.length ? yr.reduce((a, r) => a + r.elecShare, 0) / yr.length : NaN;
  const draws = yr.reduce((a, r) => a + r.draw, 0);
  const shortMonths = yr.filter((r) => r.nationalShort).length;
  const gh = c2.settlements.reduce((a: number, sid: number) => a + (sim.w.settlements.get(sid)?.bld[14] ?? 0), 0);
  console.log(`${y + 1}\t${c2.alive}\t${Math.round(c2.population)}\t${c2.settlements.length}\t${gh}\t${cut.toFixed(0)}\t${meanServed.toFixed(3)}\t${meanShare.toFixed(3)}\t${draws.toFixed(0)}\t${shortMonths}\t${Math.round(c2.stock[Good.FOOD])}\t${((c2.acc.foodShort - 0) / Math.max(1, c2.acc.foodNeed)).toFixed(3)}`);
  void shortBefore;
}
