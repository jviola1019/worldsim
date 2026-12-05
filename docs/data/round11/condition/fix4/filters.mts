import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { makeSim } = await imp('tests/helpers.ts');
const { keepsAccessBlock } = await imp('src/civilizations/urban.ts');
const { TERRAIN } = await imp('src/world/terrain.ts');
const { isWaterTerrain } = await imp('src/world/terrain.ts');
const { B } = await imp('src/civilizations/buildingTypes.ts');
const { BUILDINGS } = await imp('src/civilizations/buildings.ts');
const sim: any = makeSim('plan-1', 96, (c: any) => { c.settings.startEra = 6; });
sim.runYears(40);
const m = sim.w.map;
const def = BUILDINGS[B.HOUSE];
console.log('HOUSE placement', def.placement, 'footprint', def.footprint);
for (const s of sim.w.settlements.values() as any) {
  if (s.pop < 2000) continue;
  const r = Math.max(2, s.radius + 0.5);
  let inR = 0, buildable = 0, access = 0;
  for (let i = 0; i < m.n; i++) {
    if (m.settle[i] !== s.id) continue;
    const d = Math.hypot(m.xOf(i) - s.x, m.yOf(i) - s.y);
    if (d > r) continue;
    inR++;
    if (m.bld[i] || isWaterTerrain(m.terrain[i]) || !TERRAIN[m.terrain[i]].buildable || m.fire[i]) continue;
    buildable++;
    if (keepsAccessBlock(sim, [i])) access++;
  }
  console.log(`${s.id} pop=${Math.round(s.pop)} radius=${s.radius.toFixed(1)} inRadius=${inR} buildable=${buildable} buildableAndAccess=${access}`);
}
