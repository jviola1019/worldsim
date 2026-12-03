// Round 11 famine v7 step 5 (read-only, numbers only): per starting nation, how many people exceed what the nation's own land
// feeds at STAFFED capacity (farm labour per tile, the same staffing^0.85 rule as production.ts). Year 0, no sim run.
// usage: ROOT=<tree> npx tsx landfit.mts <size> preset:era:seed ...
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { getSites } = await imp('src/economy/production.ts');
const { coolingYieldMult } = await imp('src/civilizations/endings.ts');
const { clamp } = await imp('src/core/math.ts');
const { workforceFromCohorts, cohortTotal } = await imp('src/population/demography.ts');
const size = Number(process.argv[2] ?? 128);
const runs = process.argv.slice(3);
for (const run of runs) {
  const [preset, eraS, seed] = run.split(':');
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  c.settings.startEra = Number(eraS);
  c.settings.startCivs = eraPeopleDefault(preset as any, Number(eraS));
  const sim: any = createSimulation(c);
  const w = sim.w;
  const perNation: string[] = [];
  let tot = { pop: 0, exN: 0, exT: 0, exNR: 0, exTR: 0 };
  for (const civ of w.civs.values()) {
    const towns = [...civ.settlements].map((id: number) => w.settlements.get(id)!).filter((s: any) => s.mode === 'cohort');
    if (!towns.length) continue;
    const caps = civ.caps;
    const bonus = Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15;
    const mech = clamp(caps.farmMechanization, 0, 0.97);
    const labourPerTile = BALANCE.farmLabor * Math.max(0.03, 1 - mech);
    let pop = 0, fedN = 0, fedNR = 0, exT = 0, exTR = 0;
    for (const s of towns) {
      const st = getSites(sim, s);
      const cell = ((s.y / w.climate.cellSize) | 0) * w.climate.cellsX + ((s.x / w.climate.cellSize) | 0);
      const rain = w.climate.rain[cell] ?? 0;
      const t = w.map.temp[w.map.idx(s.x, s.y)];
      const heat = t > 30 ? Math.max(0.4, 1 - (t - 30) * 0.06) : 1;
      const winter = coolingYieldMult(sim);
      const climateMult = clamp(1 + 0.75 * rain, 0.15, 1.25) * heat * winter;
      const wf = workforceFromCohorts(s.cohorts, caps.industry >= 0.5 ? 0.05 : 0.45);
      const labour = st.farms * labourPerTile;
      const staffing = labour > 0 ? Math.min(1, wf / labour) : 1;
      const farm = st.farms > 0 && caps.farming > 0 ? st.farmPot * BALANCE.farmYield * (1 + bonus) * climateMult * Math.pow(staffing, 0.85) : 0;
      const forage = st.forage * (1 + caps.forage * 0.5) * clamp(1 + 0.4 * rain, 0.4, 1.2) * winter;
      const own = farm + forage;
      const p = cohortTotal(s.cohorts);
      const fed = own / (BALANCE.foodNeedPerCapita);
      const fedR = own / (BALANCE.foodNeedPerCapita * (1 + BALANCE.foodReserveYears));
      pop += p; fedN += fed; fedNR += fedR;
      exT += Math.max(0, p - fed); exTR += Math.max(0, p - fedR);
    }
    tot.pop += pop; tot.exN += Math.max(0, pop - fedN); tot.exT += exT; tot.exNR += Math.max(0, pop - fedNR); tot.exTR += exTR;
    perNation.push(`${run}\tciv${civ.id}\ttowns ${towns.length}\tpop ${Math.round(pop)}\texcessNation(need) ${Math.round(Math.max(0, pop - fedN))}\texcessTown(need) ${Math.round(exT)}\texcessNation(reserve) ${Math.round(Math.max(0, pop - fedNR))}\texcessTown(reserve) ${Math.round(exTR)}`);
  }
  console.log(perNation.join('\n'));
  console.log(`TOTAL\t${run}\tpop ${Math.round(tot.pop)}\texcessNation(need) ${Math.round(tot.exN)}\texcessTown(need) ${Math.round(tot.exT)}\texcessNation(reserve) ${Math.round(tot.exNR)}\texcessTown(reserve) ${Math.round(tot.exTR)}`);
}
