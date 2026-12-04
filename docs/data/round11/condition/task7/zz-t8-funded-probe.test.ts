import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../src/config/laws';
import { createSimulation } from '../../src/sim/bootstrap';
import { BALANCE } from '../../src/config/balance';
import { TICKS_PER_YEAR } from '../../src/core/time';

// Task 7 fix round 1 probe (temporary): the fundedCondition arms with the share pinned every tick, values only.
function run(share: number, years: number): { mean: number; minShare: number; maxShare: number; settlements: number } {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = 7;
  c.settings.startCivs = eraPeopleDefault('observer', 7);
  c.name = 'Funded';
  c.gen.seed = 'b5-a';
  c.gen.width = 96;
  c.gen.height = 96;
  const sim = createSimulation(c);
  let minShare = Infinity, maxShare = -Infinity;
  for (let t = 0; t < years * TICKS_PER_YEAR; t++) {
    for (const civ of sim.w.civs.values()) civ.budget.infrastructure = share;
    sim.runTicks(1);
    for (const civ of sim.w.civs.values()) {
      if (!civ.alive) continue;
      minShare = Math.min(minShare, civ.budget.infrastructure);
      maxShare = Math.max(maxShare, civ.budget.infrastructure);
    }
  }
  const ss = [...sim.w.settlements.values()];
  return { mean: ss.reduce((a, s) => a + (s.cond ?? 1), 0) / ss.length, minShare, maxShare, settlements: ss.length };
}

it('PROBE fundedCondition arms', () => {
  const broke = run(0, 150);
  const funded = run(BALANCE.defaultInfraShare, 150);
  writeFileSync(
    'C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/t8-funded-values.txt',
    `broke (share 0, per-tick pin): mean ${broke.mean.toFixed(4)} settlements ${broke.settlements} share range ${broke.minShare}..${broke.maxShare}\n` +
      `funded (default ${BALANCE.defaultInfraShare}, per-tick pin): mean ${funded.mean.toFixed(4)} settlements ${funded.settlements} share range ${funded.minShare}..${funded.maxShare}\n`,
  );
}, 600000);
