// Round 11 condition fix 5 diagnostic (read-only). Per year, for one developed start: open buildable tiles in each city's
// radius, farms, project starts (all, farm, repair, rushed), civ food ratio, famine flow and mean city condition.
// Usage: ROOT=<tree> npx tsx diag.mts <years> <size> preset:era:seed [...]
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { B } = await imp('src/civilizations/buildingTypes.ts');
const { BLDF } = await imp('src/world/tilemap.ts');
const { eachOwnTile } = await imp('src/civilizations/territory.ts');
const { TERRAIN, isWaterTerrain } = await imp('src/world/terrain.ts');

const years = Number(process.argv[2] ?? 20);
const size = Number(process.argv[3] ?? 128);
const runs = process.argv.slice(4);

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
  const m = w.map;
  const tag = `${preset}-e${ERA}-${seed}`;
  const open = (s: any) => {
    let n = 0;
    eachOwnTile(sim, s, s.radius, (i: number) => {
      if (m.settle[i] !== s.id || m.bld[i]) return;
      const t = m.terrain[i];
      if (!isWaterTerrain(t) && TERRAIN[t].buildable && !m.fire[i]) n++;
    });
    return n;
  };
  const last = new Map<number, unknown>();
  const acc = new Map<number, { starts: number; farm: number; repair: number; rush: number; famine: number }>();
  const cnt = () => ({ starts: 0, farm: 0, repair: 0, rush: 0, famine: 0 });
  const lastFam = new Map<number, number>();
  const trackStarts = (y: number) => {
    const a = acc.get(y) ?? cnt();
    for (const s of w.settlements.values()) {
      const job = s.construction;
      if (job && job !== last.get(s.id)) {
        const cc = civOf(s.civId); cc.starts++; if (job.type === B.FARM) cc.farm++; if (job.repair) cc.repair++; if (job.rush) cc.rush++;
        a.starts++;
        if (job.type === B.FARM) a.farm++;
        if (job.repair) a.repair++;
        if (job.rush) a.rush++;
      }
      last.set(s.id, job);
      // famine flows reset at a year's first tick, so per-tick increments (as measure.mts) sum to the year's total
      const cur = s.flows.famine;
      const prev = lastFam.get(s.id) ?? 0;
      const inc = cur >= prev ? cur - prev : cur;
      a.famine += inc; civOf(s.civId).fam += inc;
      lastFam.set(s.id, cur);
    }
    acc.set(y, a);
  };
  const row = (y: number) => {
    let cities = 0, openSum = 0, open2 = 0, farms = 0, condSum = 0, shortSum = 0, needSum = 0, pop = 0;
    for (const s of w.settlements.values()) {
      cities++;
      const o = open(s); openSum += o; if (o <= 2) open2++;
      farms += s.bld[B.FARM];
      condSum += s.cond ?? 1;
      pop += s.pop;
    }
    for (const civ of w.civs.values()) if (civ.alive) { shortSum += civ.acc.foodShort; needSum += civ.acc.foodNeed; }
    const a = acc.get(y) ?? cnt();
    console.log(`YEAR\t${tag}\ty${y}\tcities ${cities}\tpop ${Math.round(pop)}\topenMean ${(openSum / Math.max(1, cities)).toFixed(2)}\tcities<=2open ${open2}\tfarms ${farms}\tfarmStarts ${a.farm}\tstarts ${a.starts}\trepairStarts ${a.repair}\trushStarts ${a.rush}\tfoodShortRatio ${(shortSum / Math.max(1, needSum)).toFixed(3)}\tfamine ${Math.round(a.famine)}\tmeanCond ${(condSum / Math.max(1, cities)).toFixed(3)}`);
  };
  const traceCiv = Number(process.env.CIVTRACE ?? -1);
  const traceRow = (y: number) => {
    for (const s of w.settlements.values()) {
      if (s.civId !== traceCiv) continue;
      const civ = w.civs.get(s.civId)!;
      console.log(`CITY	${tag}	y${y}	${s.name}	pop ${Math.round(s.pop)}	housing ${Math.round(s.housing)}	farms ${s.bld[B.FARM]}	open ${open(s)}	cond ${(s.cond ?? 1).toFixed(3)}	poorShare ${(s.poorShare ?? 0).toFixed(2)}	food ${s.food.toFixed(0)}	famineFlow ${Math.round(s.flows.famine)}	adequacy ${(s.econ?.adequacy ?? NaN).toFixed?.(3) ?? 'na'}	civFoodShort ${civ.acc.foodShort.toFixed(0)}/${civ.acc.foodNeed.toFixed(0)}	cons ${s.construction ? (s.construction.repair ? 'repair' : 'build') + ' t' + s.construction.type : '-'}	unrest ${s.unrest.toFixed(3)}`);
    }
  };
  const civTab = new Map<number, { pop0: number; fam: number; starts: number; farm: number; repair: number; rush: number }>();
  const civOf = (cid: number) => { if (!civTab.has(cid)) civTab.set(cid, { pop0: 0, fam: 0, starts: 0, farm: 0, repair: 0, rush: 0 }); return civTab.get(cid)!; };
  for (const cv of w.civs.values()) if (cv.alive) civOf(cv.id).pop0 = [...cv.settlements].reduce((a, sid) => a + (w.settlements.get(sid)?.pop ?? 0), 0);
  if (process.env.TICKTRACE) for (const s of w.settlements.values()) console.log(`BOOT	${s.id}	civ${s.civId}	pop ${s.pop.toFixed(3)}	housing ${s.housing.toFixed(2)}	bld ${m.bld.reduce((a: number, v: number, i: number) => (m.settle[i] === s.id && v ? a + (i * 31 + v) % 1000003 : a), 0)}	count ${s.bld.reduce((a: number, v: number) => a + v, 0)}	job ${s.construction ? s.construction.type + '@' + s.construction.tile : '-'}	depth ${JSON.stringify(s.bld.map((v: number, i: number) => v ? i + ':' + v : null).filter(Boolean))}`);
  trackStarts(0);
  row(0);
  for (let y = 1; y <= years; y++) {
    for (let t = 0; t < TICKS_PER_YEAR; t++) {
      sim.runTicks(1);
      trackStarts(y);
      if (process.env.TICKTRACE) {
        for (const s of w.settlements.values()) {
          const job = s.construction;
          console.log(`TICK	${w.tick}	${s.id}	civ${s.civId}	pop ${s.pop.toFixed(3)}	housing ${s.housing.toFixed(2)}	job ${job ? job.type + '@' + job.tile + ' p' + job.progress.toFixed(2) : '-'}	unrest ${s.unrest.toFixed(5)}	food ${s.food.toFixed(3)}`);
        }
      }
    }
    row(y);
    traceRow(y);
  }
  // per-nation table at the end (year = years): pop0, pop at end (transfers adjusted as the probe measure does), famine, starts
  for (const cv of w.civs.values()) {
    const cc = civOf(cv.id);
    if (!cc.pop0) continue;
    const L: any = cv.ledger ?? {};
    const pEnd = cv.alive ? [...cv.settlements].reduce((a, sid) => a + (w.settlements.get(sid)?.pop ?? 0), 0) : 0;
    const adj = pEnd - (L.transferIn ?? 0) + (L.transferOut ?? 0);
    const sets = [...cv.settlements].map((sid) => w.settlements.get(sid)!).filter(Boolean);
    const condMean = sets.length ? sets.reduce((a, s) => a + (s.cond ?? 1), 0) / sets.length : NaN;
    const openMean = sets.length ? sets.reduce((a, s) => a + open(s), 0) / sets.length : NaN;
    const farms = sets.reduce((a, s) => a + s.bld[B.FARM], 0);
    console.log(`CIV	${tag}	civ${cv.id}	alive ${cv.alive}	cities ${sets.length}	pop0 ${Math.round(cc.pop0)}	popEndAdj ${Math.round(adj)}	ratio ${(adj / cc.pop0).toFixed(3)}	famine ${Math.round(cc.fam)}	starts ${cc.starts}	farmStarts ${cc.farm}	repairStarts ${cc.repair}	rushStarts ${cc.rush}	condMean ${condMean.toFixed(3)}	openMean ${openMean.toFixed(2)}	farms ${farms}	transferIn ${Math.round(L.transferIn ?? 0)}	transferOut ${Math.round(L.transferOut ?? 0)}`);
  }
}
