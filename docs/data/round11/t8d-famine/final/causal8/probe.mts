// causal2 #8 root-cause probe (read-only; mirrors tests/integration/causal2.test.ts #8 exactly). ROOT=<tree> npx tsx probe.mts
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { makeSim } = await imp('tests/helpers.ts');
const { encodeWorld, decodeWorld } = await imp('src/persistence/serialize.ts');
const { Simulation } = await imp('src/sim/simulation.ts');
const { makeTreaty } = await imp('src/politics/diplomacy.ts');
const { GOODS, Good } = await imp('src/world/resources.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { researchYearly } = await imp('src/technology/research.ts');
const clone = (s: any) => { s.syncRng(); return new Simulation(decodeWorld(encodeWorld(s.w))); };
const seeds = process.env.SEED ? [process.env.SEED] : ['int-trade', 'int-trade-2', 'int-trade-3', 'int-trade-4', 'int-trade-5', 'int-trade-6', 'int-trade-7', 'int-trade-8', 'int-trade-9', 'int-trade-10'];
let pick: any = null; let base: any = null; let pickSeed = '';
for (const seed of seeds) {
  base = makeSim(seed, 96, (c: any) => { c.settings.startEra = 4; });
  base.runYears(40);
  const probe: any = clone(base);
  const keeps = new Map<number, number>();
  for (let y = 0; y < 3; y++) { probe.runYears(1); for (const r of probe.w.routes.values()) if (r.active && r.volume > 0) keeps.set(r.id, (keeps.get(r.id) ?? 0) + 1); }
  for (const r of base.w.routes.values()) {
    if (!r.active || r.volume <= 0 || (keeps.get(r.id) ?? 0) < 3) continue;
    r.flows.forEach((f: number, g: number) => {
      if (!f || g === Good.GOLD || g === Good.LUXURY) return;
      const importer = f > 0 ? r.civB : r.civA;
      const exporter = f > 0 ? r.civA : r.civB;
      const imp2 = base.w.civs.get(importer)!;
      const dep = Math.abs(f) / (Math.abs(f) + imp2.acc.prod[g] + 1e-9);
      if (!pick || dep > pick.dep) { pick = { route: r.id, good: g, importer, exporter, dep, seed }; pickSeed = seed; }
    });
  }
  if (pick && (pick.dep > 0.5 || process.env.SEED)) break;
  pick = null;
}
console.log(`PICK ${JSON.stringify(pick)}`);
if (pick) { const ic0 = base.w.civs.get(pick.importer)!; console.log(`PICKDETAIL good ${GOODS[pick.good].key} flow ${base.w.routes.get(pick.route)?.flows[pick.good]} importerAccProd ${ic0.acc.prod[pick.good]} importerAccProdFood ${ic0.acc.prod[Good.FOOD]} year ${base.year} tick ${(base as any).tick ?? 'n/a'}`); }
if (!pick) process.exit(0);
const p = pick;
const A: any = clone(base), B: any = clone(base);
B.w.civs.get(p.importer)!; // same instant
makeTreaty(B, B.w.civs.get(p.importer)!, B.w.civs.get(p.exporter)!, 'embargo', 30, true);
const G = GOODS.length;
const hadA = new Array(G).fill(0), hadB = new Array(G).fill(0), delivered = new Array(G).fill(0);
const prodA = new Array(G).fill(0), prodB = new Array(G).fill(0);
const lastA = new Array(G).fill(0), lastB = new Array(G).fill(0);
let carriedA = 0, carriedB = 0;
const mon = { A: { short: 0, n: 0, stock: 0, expUse: 0, expoStock: 0 }, B: { short: 0, n: 0, stock: 0, expUse: 0, expoStock: 0 } };
const rec = (tag: 'A'|'B', sim: any) => { const ic = sim.w.civs.get(p.importer)!; const ec = sim.w.civs.get(p.exporter)!; const need = ic.population * BALANCE.foodNeedPerCapita; mon[tag].n++; if (ic.stock[Good.FOOD] < need * 0.33) mon[tag].short++; mon[tag].stock += ic.stock[Good.FOOD]; mon[tag].useSum = (mon[tag].useSum ?? 0) + ic.acc.use[Good.FOOD]; mon[tag].delivSum = (mon[tag].delivSum ?? 0); mon[tag].eatSum = (mon[tag].eatSum ?? 0); mon[tag].expoStock += ec.stock[Good.FOOD]; };
const sampleProd = (civ: any, last: number[], acc: number[]) => { for (let g = 0; g < G; g++) { const cur = civ.acc.prod[g]; acc[g] += cur >= last[g] ? cur - last[g] : cur; last[g] = cur; } };
for (let k = 0; k < 36; k++) {
  A.runTicks(10); B.runTicks(10);
  const ia0 = A.w.civs.get(p.importer)!, ib0 = B.w.civs.get(p.importer)!;
  const rA = A.w.routes.get(p.route);
  for (let g = 0; g < G; g++) {
    hadA[g] += ia0.stock[g] + ia0.acc.use[g];
    hadB[g] += ib0.stock[g] + ib0.acc.use[g];
    const f = rA?.flows[g] ?? 0;
    if ((f > 0 && rA!.civB === p.importer) || (f < 0 && rA!.civA === p.importer)) delivered[g] += Math.abs(f);
  }
  sampleProd(ia0, lastA, prodA); sampleProd(ib0, lastB, prodB);
  rec('A', A); rec('B', B);
  carriedA += A.w.routes.get(p.route)?.volume ?? 0;
  if (k >= 12) carriedB += B.w.routes.get(p.route)?.volume ?? 0;
}
const ia = A.w.civs.get(p.importer)!, ib = B.w.civs.get(p.importer)!;
for (const t of ['A','B'] as const) console.log(`MONTHLY ${t} importer short-mode samples ${mon[t].short}/${mon[t].n} meanFoodStock ${(mon[t].stock/mon[t].n).toFixed(0)} exporterMeanFoodStock ${(mon[t].expoStock/mon[t].n).toFixed(0)} useSumYTD ${(mon[t].useSum ?? 0).toFixed(0)} totalFoodMinusStockSample ${(mon[t].stock).toFixed(0)}`);
console.log(`ROUTE ${p.route} importer ${p.importer} exporter ${p.exporter} seed ${p.seed} dep ${p.dep.toFixed(3)}`);
console.log(`CARRIED A ${carriedA.toFixed(1)} B ${carriedB.toFixed(1)} route volume B ${B.w.routes.get(p.route)?.volume}`);
for (let g = 0; g < G; g++) {
  if (!delivered[g] && !hadA[g]) continue;
  console.log(`GOOD ${GOODS[g].key} delivered ${delivered[g].toFixed(0)} hadA ${hadA[g].toFixed(0)} hadB ${hadB[g].toFixed(0)} prodA ${prodA[g].toFixed(0)} prodB ${prodB[g].toFixed(0)} pricesA ${ia.prices[g]?.toFixed(3)} pricesB ${ib.prices[g]?.toFixed(3)}`);
}
const basePrice = (had: number[]) => GOODS.reduce((a: number, _: unknown, g: number) => a + had[g] * GOODS[g].basePrice, 0);
console.log(`VALUE goods-with-delivery hadA ${hadA.reduce((a, v, g) => a + (delivered[g] > 0 ? v * GOODS[g].basePrice : 0), 0).toFixed(0)} hadB ${hadB.reduce((a, v, g) => a + (delivered[g] > 0 ? v * GOODS[g].basePrice : 0), 0).toFixed(0)}`);
