// Round 11 famine v5 root cause (read-only). Per developed town, years 0-N: the start fit's farm basis (no climate, no
// staffing), the in-sim farm capacity with climate and the staffing that workforce allows, and the nation's in-sim food
// output (yearly, acc diff) against need. usage: ROOT=<tree> npx tsx labour.mts <years> <size> preset:era:seed ...
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { defaultConfig, presetByKey, eraPeopleDefault } = await imp('src/config/laws.ts');
const { createSimulation } = await imp('src/sim/bootstrap.ts');
const { TICKS_PER_YEAR } = await imp('src/core/time.ts');
const { BALANCE } = await imp('src/config/balance.ts');
const { getSites } = await imp('src/economy/production.ts');
const { Good } = await imp('src/world/resources.ts');
const { localHeat } = await imp('src/ecology/ecology.ts');
const { coolingYieldMult } = await imp('src/civilizations/endings.ts');
const { workforceFromCohorts } = await imp('src/population/demography.ts');
const years = Number(process.argv[2]), size = Number(process.argv[3]);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
for (const spec of process.argv.slice(4)) {
  const [preset, eraS, seed] = spec.split(':');
  const c = defaultConfig();
  presetByKey(preset as any)!.apply(c);
  c.gen.seed = seed; c.gen.width = size; c.gen.height = size;
  c.settings.startEra = Number(eraS); c.settings.startCivs = eraPeopleDefault(preset as any, Number(eraS));
  const sim: any = createSimulation(c);
  const w = sim.w;
  const tag = `${preset}-e${eraS}-${seed}`;
  const lastP = new Map<number, number>();
  for (let y = 0; y <= years; y++) {
    const yr = new Map<number, number>();
    if (y > 0) for (let t = 0; t < TICKS_PER_YEAR; t++) {
      sim.runTicks(1);
      for (const civ of w.civs.values()) {
        if (!civ.alive) continue;
        const p = civ.acc.prod[Good.FOOD]; const lp = lastP.get(civ.id) ?? 0;
        yr.set(civ.id, (yr.get(civ.id) ?? 0) + (p >= lp ? p - lp : p)); lastP.set(civ.id, p);
      }
    } else for (const civ of w.civs.values()) lastP.set(civ.id, civ.acc.prod[Good.FOOD]);
    for (const civ of w.civs.values()) {
      if (!civ.alive) continue;
      const towns = civ.settlements.map((sid: number) => w.settlements.get(sid)).filter(Boolean);
      const pop = towns.reduce((a: number, s: any) => a + s.pop, 0);
      const need = pop * BALANCE.foodNeedPerCapita;
      const prod = yr.get(civ.id) ?? 0;
      const sumCap = { farmBasis: 0, farmClimate: 0, labourNeed: 0, predStaffed: 0, wf: 0, forage: 0 };
      for (const s of towns) {
        const st = getSites(sim, s);
        const caps = civ.caps;
        const bonus = Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15;
        const mech = clamp(caps.farmMechanization ?? 0, 0, 0.97);
        const i0 = w.map.idx(s.x, s.y);
        const cell = ((s.y / w.climate.cellSize) | 0) * w.climate.cellsX + ((s.x / w.climate.cellSize) | 0);
        const rain = w.climate.rain[cell] ?? 0;
        const temp = w.map.temp[i0] + localHeat(sim, i0);
        const heat = temp > 30 ? Math.max(0.4, 1 - (temp - 30) * 0.06) : 1;
        const winter = coolingYieldMult(sim);
        const climateMult = clamp(1 + 0.75 * rain, 0.15, 1.25) * heat * winter;
        const farmBasis = st.farmPot * BALANCE.farmYield * (1 + bonus);
        const farmClimate = farmBasis * climateMult;
        const labourNeed = st.farms * BALANCE.farmLabor * Math.max(0.03, 1 - mech);
        const childLabor = caps.industry >= 0.5 ? 0.05 : 0.45;
        let wf = 0;
        if (s.mode === 'cohort') wf = workforceFromCohorts(s.cohorts, childLabor);
        else for (const id of s.members) { const p = w.persons.get(id); if (!p) continue; const age = sim.year - p.born; if (age >= 15 && age < 65) wf++; else if (age >= 10 && age < 15) wf += childLabor; }
        const staffing = labourNeed > 0 ? Math.min(1, Math.max(0, wf - (s.garrison ?? 0)) / labourNeed) : 0;
        sumCap.farmBasis += farmBasis; sumCap.farmClimate += farmClimate; sumCap.labourNeed += labourNeed;
        sumCap.predStaffed += farmClimate * Math.pow(staffing, 0.85); sumCap.wf += wf; sumCap.forage += st.forage;
      }
      const r = (x: number) => (x / Math.max(1, need)).toFixed(3);
      console.log(`PROBE\t${tag}\tyear ${y}\tciv${civ.id}\tpop ${Math.round(pop)}\tneed ${Math.round(need)}\tfarmBasis/need ${r(sumCap.farmBasis)}\tfarmClimate/need ${r(sumCap.farmClimate)}\tstaffedFarm/need ${r(sumCap.predStaffed)}\tforage/need ${r(sumCap.forage)}\tworkforce/pop ${(sumCap.wf / Math.max(1, pop)).toFixed(3)}\tlabourNeed ${Math.round(sumCap.labourNeed)}\tinSimProd/need ${r(prod)}`);
    }
  }
}
