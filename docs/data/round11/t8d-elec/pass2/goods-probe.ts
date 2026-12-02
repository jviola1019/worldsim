/**
 * Round 11 pass 2: goodsPerCap and spare labour in the elder-care world (r9-care2, era 13 start, 96^2, as in
 * tests/rendering/closeup.test.ts), at year 10. Prints, per settlement: population, goodsPerCap, unemployed, services.
 * Run: npx tsx docs/data/round11/t8d-elec/pass2/goods-probe.ts [years=10]
 */
import { makeSim } from '../../../../../tests/helpers';
import { SECTOR } from '../../../../../src/civilizations/buildings';

const years = Number(process.argv[2] ?? 10);
const sim = makeSim('r9-care2', 96, (c) => { c.settings.startEra = 13; });
sim.runYears(years);
let spare = 0, n = 0, gSum = 0;
const rows: string[] = [];
for (const c of sim.w.civs.values()) {
  if (!c.alive) continue;
  for (const sid of c.settlements) {
    const s = sim.w.settlements.get(sid);
    if (!s || s.pop < 200) continue;
    n++;
    gSum += s.goodsPerCap ?? 0;
    const un = s.employment?.[SECTOR.UNEMPLOYED] ?? 0;
    if (un > 1) spare++;
    rows.push(`  ${c.name.slice(0, 24).padEnd(24)} ${s.name.slice(0, 16).padEnd(16)} pop ${s.pop} goodsPerCap ${(s.goodsPerCap ?? 0).toFixed(2)} unemployed ${un.toFixed(0)} services ${(s.employment?.[SECTOR.SERVICES] ?? 0).toFixed(0)}`);
  }
}
console.log(`year ${years}: towns ${n}, mean goodsPerCap ${(gSum / Math.max(1, n)).toFixed(2)}, towns with spare labour (unemployed > 1) ${spare}`);
for (const r of rows.slice(0, 40)) console.log(r);
