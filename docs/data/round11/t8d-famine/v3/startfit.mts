// Round 11 famine v3 (a): per nation per year, in-sim staffed food production vs consumption, pool/need, and the year-0
// ownFoodYear prediction that fitNationToLand uses. Read-only probe.
// usage: ROOT=<tree> npx tsx startfit.mts <years> preset:era:seed ...
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { getSites } = await imp('src/economy/production.ts');
const { Good } = await imp('src/world/resources.ts');
const years = Number(process.argv[2]);
for (const spec of process.argv.slice(3)) {
  const [preset, eraS, seed] = spec.split(':');
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = 128; c.gen.height = 128;
  c.settings.startEra = Number(eraS);
  c.settings.startCivs = eraPeopleDefault(preset as any, Number(eraS));
  const sim = createSimulation(c);
  const w = sim.w;
  const tag = `${preset}-e${eraS}-${seed}`;
  // year-0 prediction, as fitNationToLand computes it (ownFoodYear and townFoodTarget, nation level)
  const predict = new Map<number, { have: number; target: number; pop: number }>();
  for (const civ of w.civs.values()) {
    if (!civ.alive) continue;
    const bonus = Math.max(0, civ.caps.farming - 1) + civ.caps.biotech * 0.4 + civ.caps.irrigation * 0.15;
    let have = 0, target = 0, pop = 0;
    for (const sid of civ.settlements) {
      const s = w.settlements.get(sid)!;
      const st = getSites(sim, s);
      have += st.farmPot * BALANCE.farmYield * (1 + bonus) + st.forage;
      target += s.pop * BALANCE.foodNeedPerCapita * (1 + BALANCE.foodReserveYears);
      pop += s.pop;
    }
    predict.set(civ.id, { have, target, pop });
  }
  // per-tick accumulation of the civ's food counters (acc resets once a year at its own day; add the drop)
  const lastP = new Map<number, number>(), lastU = new Map<number, number>(), lastN = new Map<number, number>();
  const yr = new Map<string, { prod: number; use: number; need: number }>();
  const pools: string[] = [];
  console.log(`# ${tag} predicted at year 0 (ownFoodYear vs target incl reserve), per nation:`);
  for (const [id, p] of predict) console.log(`#  civ${id} pop ${Math.round(p.pop)} ownFoodYear ${Math.round(p.have)} target ${Math.round(p.target)} cover ${(p.have / Math.max(1, p.target)).toFixed(3)} (no-reserve cover ${(p.have / Math.max(1, p.target / (1 + BALANCE.foodReserveYears))).toFixed(3)})`);
  for (let y = 0; y <= years; y++) {
    if (y > 0) {
      for (let t = 0; t < TICKS_PER_YEAR; t++) {
        sim.runTicks(1);
        for (const civ of w.civs.values()) {
          if (!civ.alive) continue;
          const cur = { p: civ.acc.prod[Good.FOOD], u: civ.acc.use[Good.FOOD], n: civ.acc.foodNeed };
          const lp = lastP.get(civ.id) ?? 0, lu = lastU.get(civ.id) ?? 0, ln = lastN.get(civ.id) ?? 0;
          const k = `${civ.id}:${y}`;
          const a = yr.get(k) ?? { prod: 0, use: 0, need: 0 };
          a.prod += cur.p >= lp ? cur.p - lp : cur.p;
          a.use += cur.u >= lu ? cur.u - lu : cur.u;
          a.need += cur.n >= ln ? cur.n - ln : cur.n;
          yr.set(k, a);
          lastP.set(civ.id, cur.p); lastU.set(civ.id, cur.u); lastN.set(civ.id, cur.n);
        }
      }
    } else {
      for (const civ of w.civs.values()) { lastP.set(civ.id, civ.acc.prod[Good.FOOD]); lastU.set(civ.id, civ.acc.use[Good.FOOD]); lastN.set(civ.id, civ.acc.foodNeed); }
    }
    for (const civ of w.civs.values()) {
      if (!civ.alive) continue;
      const pop = [...civ.settlements].reduce((a, sid) => a + (w.settlements.get(sid)?.pop ?? 0), 0);
      const need = pop * BALANCE.foodNeedPerCapita;
      const a = yr.get(`${civ.id}:${y}`) ?? { prod: 0, use: 0, need: 0 };
      const pool = civ.stock[Good.FOOD];
      pools.push(`${tag}\tyear ${y}\tciv${civ.id}\tpop ${Math.round(pop)}\tstaffedProd ${Math.round(a.prod)}\tconsumed ${Math.round(a.use)}\tfoodNeedAcc ${Math.round(a.need)}\tpopNeed ${Math.round(need)}\tprodOverNeed ${(a.prod / Math.max(1, need)).toFixed(3)}\tpoolOverNeed ${(pool / Math.max(1, need)).toFixed(3)}`);
    }
  }
  console.log(pools.join('\n'));
}
