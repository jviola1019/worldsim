/**
 * What does each disaster do? Every disaster power, the solar storms and a natural airburst strike the largest town of one world, and
 * the world is compared with a twin that was spared: at once (dead, buildings), after half a year (food grown within 10 tiles,
 * buildings) and after a year (output, people). The last column is what the news says.
 *   npx tsx scripts/harm-audit.ts <start era> > <out.txt>
 */
import { B } from '../src/civilizations/buildingTypes';
import { ENGINE_VERSION } from '../src/config/laws';
import { applyPower, POWERS } from '../src/powers/powers';
import type { Sim } from '../src/sim/context';
import { asteroidImpact } from '../src/world/catastrophes';
import { makeSim, twin } from '../tests/helpers';

const era = Number(process.argv[2] ?? 8);
const base = makeSim('harm', 96, (c) => { c.settings.startEra = era; });
base.runYears(3);
base.w.laws.disasters = false;                                           // nothing else may strike either twin
base.w.laws.advancedWeapons = true;
const map = base.w.map;
const town = [...base.w.settlements.values()].sort((a, b) => b.pop - a.pop)[0];
let coast: [number, number] = [town.x, town.y], best = Infinity;
for (let i = 0; i < map.n; i++) {
  if (!map.isLand(i) || !map.isCoastal(i) || !map.settle[i]) continue;
  const d = Math.hypot(map.xOf(i) - town.x, map.yOf(i) - town.y);
  if (d < best) { best = d; coast = [map.xOf(i), map.yOf(i)]; }
}

const people = (s: Sim) => [...s.w.settlements.values()].reduce((n, t) => n + (t.mode === 'cohort' ? t.cohorts.reduce((a, b) => a + b, 0) : t.members.length), 0);
const built = (s: Sim) => { let n = 0; for (const b of s.w.map.bld) if (b && b !== B.RUINS && b !== B.CRATER) n++; return n; };
const food = (s: Sim) => [...s.w.settlements.values()].reduce((n, t) => n + (Math.hypot(t.x - town.x, t.y - town.y) < 10 ? t.output[0] : 0), 0);
const output = (s: Sim) => [...s.w.civs.values()].reduce((n, c) => n + c.econ.gdp, 0);
const change = (a: number, b: number) => `${((a / b - 1) * 100).toFixed(1)} %`;

console.log(`engine ${ENGINE_VERSION}, start era ${era}, ${Math.round(people(base))} people, ${built(base)} buildings, struck: ${town.name} (${Math.round(town.pop)})`);
function strike(name: string, cast: (s: Sim) => unknown): void {
  const hit = twin(base), spared = twin(base), seen = hit.w.events.length;
  cast(hit);
  const dead = people(spared) - people(hit), lost = built(spared) - built(hit), told = hit.w.events.slice(seen).map((e) => e.title).join(' / ');
  hit.runTicks(60); spared.runTicks(60);
  const half = `food ${change(food(hit), food(spared))}, buildings ${built(hit) - built(spared)}`;
  hit.runTicks(60); spared.runTicks(60);
  console.log(`${name.padEnd(14)} dead ${Math.round(dead)} (${(dead / people(base) * 100).toFixed(2)} %), buildings lost ${lost} | half a year: ${half} | a year: output ${change(output(hit), output(spared))}, people ${change(people(hit), people(spared))} | ${told}`);
}
for (const p of POWERS) {
  if (p.cat !== 'disaster' && !['emp', 'superflare', 'climate_warm', 'climate_cool'].includes(p.id)) continue;
  strike(p.id, (s) => applyPower(s, p.id, ...(p.id === 'dis_tsunami' ? coast : [town.x, town.y] as [number, number]), 2, { selectedCiv: 0 }));
}
strike('(airburst)', (s) => asteroidImpact(s, town.x, town.y, 'airburst'));
