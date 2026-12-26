/**
 * Do the people of a grown world have homes and food? Reads the saves of `scripts/eras-audit.ts grow:<seed>`.
 *   npx tsx scripts/homes-audit.ts <saves dir> <seed>...
 * For each saved era: towns without a single home and the share of the people who live there, people above the housing there is, ruins
 * among the buildings, vertical farms. Between two saves: the share of all deaths that famine and disasters caused.
 * Rules 6 and 7 are in docs/data/round11/disasters/README.md.
 */
import { existsSync, readFileSync } from 'node:fs';
import { B } from '../src/civilizations/buildingTypes';
import { emptyLedger } from '../src/population/ledger';
import { unpackWorld } from '../src/persistence/serialize';

const CAUSES = ['deaths', 'famine', 'disease', 'war', 'disaster'] as const;
const [dir, ...seeds] = process.argv.slice(2);
const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)} %`;
let bad = 0;
for (const seed of seeds) {
  const led = new Map<number, ReturnType<typeof emptyLedger>>();
  const share = (a: number, b: number, k: (typeof CAUSES)[number]) => { const d = (c: (typeof CAUSES)[number]) => led.get(b)![c] - led.get(a)![c]; return [d(k), CAUSES.reduce((n, c) => n + d(c), 0)] as const; };
  let last = 0;
  for (let era = 1; era <= 15; era++) {
    const f = `${dir}/grow-${seed}-e${String(era).padStart(2, '0')}.epoch`;
    if (!existsSync(f)) continue;
    const w = await unpackWorld(new Uint8Array(readFileSync(f)));
    const towns = [...w.settlements.values()], people = towns.reduce((a, s) => a + s.pop, 0);
    const bare = towns.filter((s) => s.housing < 1 && s.pop >= 1), there = bare.reduce((a, s) => a + s.pop, 0);
    const crowd = towns.reduce((a, s) => a + Math.max(0, s.pop - s.housing), 0);
    const count = (t: number) => towns.reduce((a, s) => a + (s.bld[t] ?? 0), 0), all = towns.reduce((a, s) => a + s.bld.reduce((x, y) => x + y, 0), 0);
    led.set(era, w.popLedger ?? emptyLedger());
    if (era >= 8 && there > 0.05 * people) bad++;
    console.log(`${seed} era ${era}: ${towns.length} towns, ${bare.length} without a home with ${pct(there, people)} of the people; ${pct(crowd, people)} more people than homes hold; ruins ${pct(count(B.RUINS), all)} of the buildings; vertical farms ${count(B.GREENHOUSE)}${last ? `; since the last save famine ${pct(...share(last, era, 'famine'))} and disasters ${pct(...share(last, era, 'disaster'))} of all deaths` : ''}`);
    last = era;
  }
  if (!led.has(12) || !led.has(15)) { console.log(`${seed}: no saves of eras 12 and 15`); bad++; continue; }
  const [hungry, dead] = share(12, 15, 'famine');
  if (hungry > 0.25 * dead) bad++;
  console.log(`${seed}: famine ${pct(hungry, dead)} of all deaths from era 12 to era 15 (rule 7: at most 25 %)`);
}
console.log(bad ? `FAIL: ${bad} misses` : 'rules 6 and 7 met');
process.exit(bad ? 1 : 0);
