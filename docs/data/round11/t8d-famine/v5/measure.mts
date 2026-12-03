// Round 11 task 8d famine v2 probe (read-only). Runs one or more developed starts for N years and prints one TSV row per
// run plus one row per starting nation (year 0). Usage (from the tree under test, with ROOT set to that tree):
//   ROOT=<tree> npx tsx measure.mts <years> <size> preset:era:seed [preset:era:seed ...]
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { getSites } = await imp('src/economy/production.ts');
const { coolingYieldMult } = await imp('src/civilizations/endings.ts');
const { clamp } = await imp('src/core/math.ts');
const { cohortTotal } = await imp('src/population/demography.ts');
const { Good } = await imp('src/world/resources.ts');

const years = Number(process.argv[2] ?? 50);
const size = Number(process.argv[3] ?? 128);
const runs = process.argv.slice(4);

/** Annual own-land food of a town, as the developed-food test measures it (no reserve, no pool). */
function ownCapacity(sim: any, s: any): number {
  const w = sim.w;
  const civ = w.civs.get(s.civId);
  const caps = civ.caps;
  const st = getSites(sim, s);
  const cell = ((s.y / w.climate.cellSize) | 0) * w.climate.cellsX + ((s.x / w.climate.cellSize) | 0);
  const rain = w.climate.rain[cell] ?? 0;
  const winter = coolingYieldMult(sim);
  const t = w.map.temp[w.map.idx(s.x, s.y)];
  const heat = t > 30 ? Math.max(0.4, 1 - (t - 30) * 0.06) : 1;
  const bonus = Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15;
  const climateMult = clamp(1 + 0.75 * rain, 0.15, 1.25) * heat * winter;
  let y = 0;
  if (st.farms > 0 && caps.farming > 0) y += st.farmPot * BALANCE.farmYield * (1 + bonus) * climateMult;
  if (st.pastures > 0 && caps.herding > 0) y += st.pastures * BALANCE.pastureYield * (1 + Math.max(0, caps.herding - 1)) * (0.45 + st.pastureVeg / st.pastures / 255) * clamp(1 + 0.5 * rain, 0.3, 1.2) * winter;
  if (st.fisheries > 0) y += st.fishPot * BALANCE.fisheryYield * (1 + caps.fishing);
  y += st.forage * (1 + caps.forage * 0.5) * clamp(1 + 0.4 * rain, 0.4, 1.2) * winter;
  return y;
}

const slope = (pops: number[]) => {
  const xs = pops.map((_, i) => Math.log(i + 1));
  const ys = pops.map((p) => Math.log(Math.max(1, p)));
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  return den > 0 ? num / den : NaN;
};
const median = (a: number[]) => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };

for (const run of runs) {
  const [preset, eraS, seed] = run.split(':');
  const ERA = Number(eraS);
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  c.settings.startEra = ERA;
  c.settings.startCivs = eraPeopleDefault(preset as any, ERA);
  const sim = createSimulation(c);
  const w = sim.w;
  const TPY = TICKS_PER_YEAR;
  const tag = `${preset}-e${ERA}-${seed}`;

  // ---- year 0: nations, towns, capital share, rank-size slope, short share
  const nations: any[] = [];
  let shortPop = 0, totalPop = 0;
  for (const civ of w.civs.values()) {
    if (!civ.alive) continue;
    const towns = [...civ.settlements].map((id) => w.settlements.get(id)!).filter(Boolean);
    if (!towns.length) continue;
    const sorted = [...towns].sort((a, b) => b.pop - a.pop);
    const nPop = towns.reduce((a, s) => a + s.pop, 0);
    const cap = towns.find((s) => s.capital);
    for (const s of towns) { totalPop += s.pop; if (ownCapacity(sim, s) < s.pop * BALANCE.foodNeedPerCapita) shortPop += s.pop; }
    nations.push({ civ: civ.id, era: civ.era, towns: towns.length, nPop, capPop: cap?.pop ?? 0, capShare: cap ? cap.pop / nPop : NaN, capLargest: !!cap && cap.pop >= sorted[0].pop, minTown: sorted[sorted.length - 1].pop, slope: towns.length >= 3 ? slope(sorted.map((s) => s.pop)) : NaN });
  }
  const capLargest = nations.filter((n) => n.towns >= 2);
  const startRow = {
    tag, nations: nations.length, nationPop: nations.reduce((a, n) => a + n.nPop, 0), shortShare: totalPop ? shortPop / totalPop : 0,
    capShareMed: median(nations.map((n) => n.capShare)), capLargestFrac: capLargest.length ? capLargest.filter((n) => n.capLargest).length / capLargest.length : NaN,
    slopeMed: median(nations.map((n) => n.slope)), minTown: Math.min(...nations.map((n) => n.minTown)),
  };
  for (const n of nations) console.log(`NATION\t${tag}\tciv${n.civ}\te${n.era}\ttowns ${n.towns}\tpop ${Math.round(n.nPop)}\tcap ${Math.round(n.capPop)}\tcapShare ${n.capShare.toFixed(3)}\tcapLargest ${n.capLargest}\tminTown ${Math.round(n.minTown)}\tslope ${Number.isFinite(n.slope) ? n.slope.toFixed(3) : 'na'}`);

  const pop0 = new Map<number, number>();
  for (const civ of w.civs.values()) if (civ.alive) pop0.set(civ.id, [...civ.settlements].reduce((a, sid) => a + (w.settlements.get(sid)?.pop ?? 0), 0));
  let worst20 = Infinity, worst20Id = -1;
  // ---- famine: per-tick increments of settlement flows (flows reset at the year's first tick)
  const last = new Map<number, number>();
  const famByCivYear = new Map<string, number>();
  const popStart = new Map<number, number>();
  for (const cv of w.civs.values()) if (cv.alive) popStart.set(cv.id, cv.population);
  let total50 = 0, total10 = 0, firstYear = 0;
  const firstByCiv = new Map<number, number>();
  for (let y = 1; y <= years; y++) {
    for (let t = 0; t < TPY; t++) {
      sim.runTicks(1);
      for (const s of w.settlements.values()) {
        const cur = s.flows.famine;
        const prev = last.get(s.id) ?? 0;
        const d = cur >= prev ? cur - prev : cur; // a year's reset makes cur < prev
        last.set(s.id, cur);
        if (d > 0) {
          total50 += d; if (y <= 10) total10 += d;
          const k = `${s.civId}:${y}`;
          famByCivYear.set(k, (famByCivYear.get(k) ?? 0) + d);
        }
      }
    }
    for (const [k, v] of famByCivYear) {
      const [cid, yy] = k.split(':').map(Number);
      if (yy !== y || firstByCiv.has(cid)) continue;
      const p = popStart.get(cid) ?? 0;
      if (v > 0.01 * Math.max(1, p)) firstByCiv.set(cid, y);
    }
    for (const [k] of famByCivYear) if (Number(k.split(':')[1]) < y) famByCivYear.delete(k);
    if (!firstYear && firstByCiv.size) firstYear = Math.min(...firstByCiv.values());
    if (y === 20) for (const [cid, p0] of pop0) { if (p0 <= 0) continue; const c2 = w.civs.get(cid); // v5: starvation metric. People annexed to another nation are a transfer, not a loss: adjusted = pop20 - transferIn + transferOut
  const L: any = c2?.ledger ?? {}; const p20 = c2 && c2.alive ? [...c2.settlements].reduce((a, sid) => a + (w.settlements.get(sid)?.pop ?? 0), 0) : 0; const adj = p20 - (L.transferIn ?? 0) + (L.transferOut ?? 0); if (adj / p0 < worst20) { worst20 = adj / p0; worst20Id = cid; } }
  }
  let poolEnd = 0, needEnd = 0;
  for (const cv of w.civs.values()) if (cv.alive) { poolEnd += cv.stock[Good.FOOD]; needEnd += cv.population * BALANCE.foodNeedPerCapita; }
  console.log(`WORST20	${tag}	civ${worst20Id}	${worst20.toFixed(3)}`);
  const aliveAfter = [...w.civs.values()].filter((c) => c.alive && c.settlements.length).length;
  const worldPop = [...w.settlements.values()].reduce((a, s) => a + s.pop, 0);
  console.log(`RUN\t${tag}\tyears ${years}\tfamine50 ${Math.round(total50)}\tfamine1-10 ${Math.round(total10)}\tfirstFamine ${firstYear || 'none'}\tnations0 ${startRow.nations}\tnations_end ${aliveAfter}\tnationPop0 ${Math.round(startRow.nationPop)}\tshortShare0 ${startRow.shortShare.toFixed(4)}\tcapShareMed ${startRow.capShareMed.toFixed(3)}\tcapLargestFrac ${startRow.capLargestFrac.toFixed(3)}\tslopeMed ${startRow.slopeMed.toFixed(3)}\tminTown0 ${Math.round(startRow.minTown)}\tworldPop_end ${Math.round(worldPop)}	poolOverNeed_end ${(poolEnd / Math.max(1, needEnd)).toFixed(3)}`);
  void cohortTotal;
}
