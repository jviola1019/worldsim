/**
 * Owner 2026-12-14: are colonies still a safe haven? Runs developed worlds (era 10) and reports, every 50 years: colonies,
 * their people, independent colonies, colonies a pandemic reached (Colony.diseases), and colonies whose owner is dead
 * (orphans; should be 0 after the handover fix).
 *   npx tsx scripts/colony-audit.ts [worlds=3] [years=300] [size=128]
 */
import { defaultConfig } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';

const WORLDS = Number(process.argv[2] ?? 3);
const YEARS = Number(process.argv[3] ?? 300);
const SIZE = Number(process.argv[4] ?? 128);
for (let k = 0; k < WORLDS; k++) {
  const cfg = defaultConfig();
  cfg.name = 'Colonies';
  cfg.gen.seed = `colony-${'abcdef'[k]}`;
  cfg.gen.width = SIZE;
  cfg.gen.height = SIZE;
  cfg.settings.startEra = 10;
  cfg.settings.startCivs = 8;
  const sim = createSimulation(cfg);
  for (let y = 50; y <= YEARS; y += 50) {
    sim.runYears(50);
    const w = sim.w;
    let n = 0, pop = 0, indep = 0, struck = 0, orphans = 0, maxPop = 0;
    for (const c of w.colonies.values()) {
      n++;
      pop += c.pop;
      maxPop = Math.max(maxPop, c.pop);
      if (c.independentCiv) indep++;
      if ((c as { diseases?: number[] }).diseases?.length) struck++;
      if (!w.civs.get(c.civId)?.alive) orphans++;
    }
    const pandemics = [...w.diseases.values()].filter((d) => d.pandemic || d.engineered).length;
    console.log(`${cfg.gen.seed} y${y}: colonies ${n} people ${(pop / 1e6).toFixed(2)}M max ${(maxPop / 1e6).toFixed(2)}M independent ${indep} struck-by-pandemic ${struck} orphaned ${orphans} | pandemics so far ${pandemics} | world ${(([...w.settlements.values()].reduce((a, s) => a + s.pop, 0)) / 1e6).toFixed(1)}M`);
  }
}
