// What is a grown town made of, by distance from its centre? (era 3 and 10, seed city-blocks, year 40)
import { makeSim } from '../../../../../tests/helpers.ts';
import { BUILDINGS } from '../../../../../src/civilizations/buildings.ts';
for (const startEra of [3, 6, 10]) {
  const sim: any = makeSim('city-blocks', 192, (c: any) => { c.settings.startEra = startEra; }); sim.runYears(40);
  const m = sim.w.map; const s: any = [...sim.w.settlements.values()].sort((a: any, b: any) => b.pop - a.pop)[0];
  const rings: Record<string, number>[] = [{}, {}, {}, {}]; const tierBy: number[][] = [[], [], [], []];
  let tiles = 0, roads = 0; const near: number[] = [];
  for (let i = 0; i < m.bld.length; i++) if (m.settle[i] === s.id && m.bld[i]) {
    const d = Math.hypot(m.xOf(i) - s.x, m.yOf(i) - s.y), r = Math.min(3, Math.floor(d / Math.max(2, s.radius / 3))); const def = BUILDINGS[m.bld[i]];
    rings[r][def.key ?? def.name] = (rings[r][def.key ?? def.name] ?? 0) + 1; tiles++; if (m.roadTier(i) > 0) roads++; tierBy[r].push(m.bldFlags[i] & 7);
  }
  console.log(`\nstart era ${startEra}: ${s.name} pop ${Math.round(s.pop)} radius ${s.radius} building tiles ${tiles}, tiles with a road ${roads}`);
  rings.forEach((r, n) => { const t = Object.values(r).reduce((a, b) => a + b, 0); if (t) console.log(`  ring ${n} (${t}): ` + Object.entries(r).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k} ${(100 * v / t).toFixed(0)}%`).join(', ')); });
}
