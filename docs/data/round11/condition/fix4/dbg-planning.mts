// Debug probe for planning.test.ts 'keeps access': reproduces the test's setup and prints what it checks.
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { makeSim } = await imp('tests/helpers.ts');
const { keepsAccess, findSite } = await imp('src/civilizations/urban.ts');
const { B } = await imp('src/civilizations/buildingTypes.ts');
const { BUILDINGS } = await imp('src/civilizations/buildings.ts');
const seed = process.env.SEED ?? 'plan-1';
const size = Number(process.env.SIZE ?? 96);
const years = Number(process.env.YEARS ?? 40);
const sim = makeSim(seed, size, (c: any) => { c.settings.startEra = 6; });
sim.runYears(years);
let checked = 0, nullSites = 0, bad = 0;
const big = [...sim.w.settlements.values()].filter((s: any) => s.pop >= 2000);
console.log(`civs=${sim.w.civs.size} settlements=${sim.w.settlements.size} big2000=${big.length}`);
for (const s of sim.w.settlements.values() as any) {
  const row: string[] = [];
  for (const b of [B.HOUSE, B.APARTMENT, B.MARKET, B.SCHOOL, B.TEMPLE, B.HOSPITAL]) {
    if (s.pop < 2000) break;
    const def = BUILDINGS[b];
    const tile = findSite(sim, s, def);
    if (tile === null) { nullSites++; row.push(`${def.key}:null`); continue; }
    checked++;
    const ok = keepsAccess(sim, tile);
    if (!ok) bad++;
    row.push(`${def.key}@${tile}${ok ? '' : '!BAD'}`);
  }
  console.log(`${s.id} pop=${s.pop} ${s.name ?? ''} civ=${s.civId} ${row.join(' ')}`);
}
console.log(`RESULT checked=${checked} nullSites=${nullSites} bad=${bad}`);
