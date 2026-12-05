// Scratch probe (not committed): funded (default infra share) against a low share, mean settlement condition over time.
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../src/config/laws';
import { createSimulation } from '../../src/sim/bootstrap';
import { BALANCE } from '../../src/config/balance';

if (process.env.RS) (BALANCE as any).repairScore = Number(process.env.RS);
const share = Number(process.argv[2] ?? BALANCE.defaultInfraShare);
const years = Number(process.argv[3] ?? 150);
const seeds = (process.argv[4] ?? 'b5-a,b5-b').split(',');
const era = Number(process.argv[5] ?? 7);
for (const seed of seeds) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = era;
  c.settings.startCivs = eraPeopleDefault('observer', era);
  c.name = 'B5';
  c.gen.seed = seed;
  c.gen.width = 96;
  c.gen.height = 96;
  const sim = createSimulation(c);
  const row: string[] = [];
  for (let y = 1; y <= years; y++) {
    for (const civ of sim.w.civs.values()) civ.budget.infrastructure = share;
    sim.runYears(1);
    if (y % 25 === 0 || y === years) {
      const ss = [...sim.w.settlements.values()];
      const mean = ss.length ? ss.reduce((a, s) => a + (s.cond ?? 1), 0) / ss.length : NaN;
      row.push(`y${y}: n=${ss.length} mean=${mean.toFixed(3)}`);
    }
  }
  console.log(`${seed} share=${share} ${row.join(' | ')}`);
}
