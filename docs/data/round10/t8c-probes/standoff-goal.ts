/**
 * Task 8 Part C review (F11): the Long Standoff goal itself, not the probe's own founding test. For each audit world
 * (scripts/mode-audit.ts configFor) it runs the scenario objective 'org' (src/scenarios/scenarios.ts) year by year and
 * reports the first year it holds, out to the horizon. The goal is `some org that is not atStart`, which is what
 * tests/politics/startDiplomacy.test.ts checks.
 *
 *   npx tsx docs/data/round10/t8c-probes/standoff-goal.ts [worlds=6] [years=110]
 */
import { configFor } from '../../../../scripts/mode-audit';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { scenarioObjectives } from '../../../../src/scenarios/scenarios';

const worlds = Number(process.argv[2] ?? 6), years = Number(process.argv[3] ?? 110);
const goal = scenarioObjectives('standoff').find((o) => o.id === 'org')!;
let met = 0;
for (let k = 0; k < worlds; k++) {
  const sim = createSimulation(configFor('standoff', `audit-standoff-${k}`));
  const atStart = goal.check(sim);
  let first = -1;
  for (let y = 1; y <= years && first < 0; y++) { sim.runYears(1); if (goal.check(sim)) first = y; }
  if (first >= 0) met++;
  console.log(`audit-standoff-${k}: goal at start ${atStart} · first met after ${first < 0 ? 'none' : first} years (horizon ${years})`);
}
console.log(`goal met within ${years} years: ${met}/${worlds}`);
