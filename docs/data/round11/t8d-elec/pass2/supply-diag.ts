/**
 * Round 11 Task 8d pass 2: supply-side diagnostic. Per living nation at a given year of the Space Race audit worlds:
 * owned fuel tiles, fuel tiles mined, power buildings by type, power caps and uranium access, and the power sites
 * (solar/wind/hydro as the planner counts them). Run: npx tsx <this file> [years=25] [seeds=2]
 */
import { configFor } from '../../../../../scripts/mode-audit';
import { createSimulation } from '../../../../../src/sim/bootstrap';
import { Good, Deposit } from '../../../../../src/world/resources';
import { BUILDINGS } from '../../../../../src/civilizations/buildings';
import { B } from '../../../../../src/civilizations/buildingTypes';
import { BALANCE } from '../../../../../src/config/balance';
import { householdDemand } from '../../../../../src/economy/production';

// OVR as in measure.ts (a coefficient probe); unset for the committed coefficients
for (const [path, v] of Object.entries(JSON.parse(process.env.OVR ?? '{}') as Record<string, number>)) {
  const [root, k, field] = path.split('.');
  if (root === 'BALANCE') (BALANCE as any)[k] = v;
  else throw new Error(`OVR in this diagnostic: BALANCE only (${path})`);
}
const years = Number(process.argv[2] ?? 25);
const seeds = Number(process.argv[3] ?? 2);
const POWER = B.POWER_FOSSIL;
for (let k = 0; k < seeds; k++) {
  const sim = createSimulation(configFor('space_race', `audit-space_race-${k}`));
  sim.runYears(years);
  const m = sim.w.map;
  for (const c of sim.w.civs.values()) {
    if (!c.alive || !c.settlements.length) continue;
    const setl = c.settlements.map((sid) => sim.w.settlements.get(sid)).filter(Boolean) as any[];
    const cnt = (b: number) => setl.reduce((n, s) => n + (s.bld[b] ?? 0), 0);
    const tiles = { coal: 0, oil: 0, gas: 0, uran: 0, fish: 0 };
    for (let i = 0; i < m.n; i++) {
      if (m.owner[i] !== c.id) continue;
      const d = m.dep[i];
      if (d === Deposit.COAL) tiles.coal++;
      else if (d === Deposit.OIL) tiles.oil++;
      else if (d === Deposit.GAS) tiles.gas++;
      else if (d === Deposit.URANIUM) tiles.uran++;
    }
    const sites = setl.reduce((a, s) => ({ solar: a.solar + (s.sites?.solar ?? 0), wind: a.wind + (s.sites?.wind ?? 0), hydro: a.hydro + (s.sites?.hydro ?? 0) }), { solar: 0, wind: 0, hydro: 0 });
    const hh = householdDemand(c)[Good.ENERGY];
    console.log(`s${k} ${c.name.slice(0, 22).padEnd(22)} pop ${Math.round(c.population)} tiles coal ${tiles.coal} oil ${tiles.oil} gas ${tiles.gas} uran ${tiles.uran} | ` +
      `bld fossil ${cnt(POWER)} nuc ${cnt(B.POWER_NUCLEAR)} solar ${cnt(B.SOLAR)} wind ${cnt(B.WIND)} hydro ${cnt(B.HYDRO)} mine ${cnt(B.MINE)} well ${cnt(B.OIL_WELL)} | ` +
      `caps renew ${c.caps.renewables.toFixed(2)} nuc ${c.caps.nuclearPower} electr ${c.caps.electrification.toFixed(2)} indus ${c.caps.industry.toFixed(2)} mining ${c.caps.mining.toFixed(2)} deep ${c.caps.deepMining} | ` +
      `uranAccess ${(c.access[Good.URANIUM] ?? 0).toFixed(2)} | sites solar ${sites.solar.toFixed(1)} wind ${sites.wind.toFixed(1)} hydro ${sites.hydro.toFixed(1)} | hhDemand/cap ${hh.toFixed(2)} | ` +
      `stock coal ${Math.round(c.stock[Good.COAL])} oil ${Math.round(c.stock[Good.OIL])} gas ${Math.round(c.stock[Good.GAS])} uran ${Math.round(c.stock[Good.URANIUM])}`);
  }
}
void BUILDINGS; void BALANCE;
