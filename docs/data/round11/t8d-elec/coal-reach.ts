/** Round 11 Task 8d step (e): owned coal tiles, their distance to the owning town and whether each is mined (year 20, era-10 space race world). */
import { configFor } from '../../../../scripts/mode-audit';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { Deposit, DEPOSITS } from '../../../../src/world/resources';
import { B } from '../../../../src/civilizations/buildingTypes';
const sim = createSimulation(configFor('space_race', process.argv[2] ?? 'audit-space_race-3'));
sim.runYears(Number(process.argv[3] ?? 20));
const w = sim.w, m = w.map;
for (const c of [...w.civs.values()].filter((x) => x.alive)) {
  const coal = [...Array(m.n).keys()].filter((i) => m.owner[i] === c.id && m.dep[i] === Deposit.COAL);
  if (!coal.length) continue;
  console.log(`${c.name}: coal tiles ${coal.length}`);
  for (const i of coal) {
    const s = w.settlements.get(m.settle[i]);
    if (!s) { console.log(`   tile ${m.xOf(i)},${m.yOf(i)} no town (settle ${m.settle[i]}) mined ${m.bld[i] === B.MINE ? 'yes' : 'no'}`); continue; }
    const d = Math.hypot(m.xOf(i) - s.x, m.yOf(i) - s.y);
    console.log(`   tile ${m.xOf(i)},${m.yOf(i)} town ${s.name} dist ${d.toFixed(1)} radius ${s.radius.toFixed(1)} mined ${m.bld[i] === B.MINE ? 'yes' : 'no'} built ${m.bld[i] ? 'bld ' + m.bld[i] : 'empty'} deposit ${DEPOSITS[m.dep[i]].name} amount ${m.depAmt[i].toFixed(0)}`);
  }
}
