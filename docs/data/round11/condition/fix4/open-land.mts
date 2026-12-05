import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { makeSim } = await imp('tests/helpers.ts');
const { isOpenTile, keepsAccess } = await imp('src/civilizations/urban.ts');
const sim: any = makeSim('plan-1', 96, (c: any) => { c.settings.startEra = 6; });
sim.runYears(40);
const m = sim.w.map;
for (const s of sim.w.settlements.values() as any) {
  if (s.pop < 2000) continue;
  let land = 0, open = 0, accessOk = 0;
  for (let i = 0; i < m.n; i++) {
    if (m.settle[i] !== s.id || !m.isLand(i)) continue;
    land++;
    if (!m.bld[i]) { open++; if (keepsAccess(sim, i)) accessOk++; }
  }
  console.log(`${s.id} pop=${Math.round(s.pop)} tiles=${land} unbuilt=${open} unbuiltKeepsAccess=${accessOk} housing=${s.housing} constr=${s.construction ? 'yes' : 'no'}`);
}
