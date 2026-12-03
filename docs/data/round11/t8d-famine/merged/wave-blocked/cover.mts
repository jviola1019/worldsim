// Nation food coverage after seedLife: staffed own food vs target, and raw potential (ignoring labour). ROOT=<tree>
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { makeSim } = await imp('tests/helpers.ts');
const { ownFoodYear, townFoodTarget } = await imp('src/sim/bootstrap.ts');
const { getSites } = await imp('src/economy/production.ts');
const { BALANCE } = await imp('src/config/balance.ts');
for (const era of [7, 10]) for (const seed of ['fam-a', 'fam-b', 'fam-c']) {
  const sim = makeSim(`${seed}-${era}`, 96, (c: any) => { c.settings.startEra = era; c.settings.startCivs = 6; });
  for (const civ of sim.w.civs.values()) {
    if (!civ.alive || !civ.settlements.length) continue;
    const towns = [...civ.settlements].map((id: number) => sim.w.settlements.get(id)!).filter((s: any) => s.mode === 'cohort');
    const have = towns.reduce((a: number, s: any) => a + ownFoodYear(sim, civ, s), 0);
    const need = towns.reduce((a: number, s: any) => a + townFoodTarget(s.pop), 0);
    const raw = towns.reduce((a: number, s: any) => { const st = getSites(sim, s); const bonus = Math.max(0, civ.caps.farming - 1) + civ.caps.biotech * 0.4 + civ.caps.irrigation * 0.15; return a + st.farmPot * BALANCE.farmYield * (1 + bonus) + st.forage; }, 0);
    const farms = towns.reduce((a: number, s: any) => a + getSites(sim, s).farms, 0);
    console.log(`era${era} ${seed} civ${civ.id}\tcover ${(have / need).toFixed(3)}\trawCover ${(raw / need).toFixed(3)}\ttowns ${towns.length}\tfarms ${farms}\tcapital-share ${(() => { const c = towns.find((s: any) => s.capital); return c ? (c.pop / towns.reduce((a: number, s: any) => a + s.pop, 0)).toFixed(2) : 'NA'; })()}`);
  }
}
