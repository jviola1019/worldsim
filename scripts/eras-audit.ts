/**
 * Does a world unfold? (disasters and late eras, 2026-12-26.) Grows a world from its first tribes until the last era, or starts one at a
 * given era, writes down the year of each new era and counts every natural disaster by kind; optionally keeps a save of each era
 * for the pictures.
 *   npx tsx scripts/eras-audit.ts grow:<seed> <out dir> [max years=4000] [saves dir]
 *   npx tsx scripts/eras-audit.ts start:<era> <out dir> [years=30] [saves dir]
 * The rules are in docs/data/round11/disasters/README.md.
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { DEFAULT_OPTIONS, toConfig } from '../src/config/options';
import { ENGINE_VERSION } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import { packWorld } from '../src/persistence/serialize';
import { countPeoples } from '../src/sim/peoples';
import { ERA_NAMES } from '../src/technology/techData';

const [job, out, limit, saves] = process.argv.slice(2);
const [kind, arg] = job.split(':');
const start = kind === 'start' ? Number(arg) : 1;
mkdirSync(out, { recursive: true });
const sim = createSimulation(toConfig({ ...DEFAULT_OPTIONS, start: 'god', size: 'small', era: start, seed: kind === 'start' ? 'era-look' : arg }));
const t0 = Date.now(), found: Record<string, number> = {};
const log = (s: string) => { console.log(s); appendFileSync(`${out}/${job.replace(':', '-')}.txt`, s + '\n'); };
const top = () => Math.max(1, ...[...sim.w.civs.values()].filter((c) => c.alive).map((c) => c.era));
const line = () => { const c = countPeoples(sim.w); return `year ${Math.floor(sim.year)}, era ${top()} ${ERA_NAMES[top()]}: ${Math.round(c.people)} people, ${c.nations} nations, ${c.tribes} tribes, ${sim.w.settlements.size} towns`; };
const save = async (e: number) => { if (saves) writeFileSync(`${saves}/${job.replace(':', '-')}-e${String(e).padStart(2, '0')}.epoch`, await packWorld(sim.w)); };
sim.onEvent((e) => {
  if (e.cat !== 'disaster' || e.causes?.some((c) => c.label === 'Divine intervention')) return;
  const name = e.type === 'disaster' ? e.title.replace(/ (struck|shook) .*/, '') : e.type;
  found[name] = (found[name] ?? 0) + 1;
});
log(`engine ${ENGINE_VERSION}, ${job}`);
if (kind === 'start') { sim.runYears(Number(limit ?? 30)); await save(start); }
else {
  const due = new Map<number, number>();
  let best = 0;
  while (sim.year < Number(limit ?? 4000) && (best < 15 || due.size)) {
    sim.runYears(1);
    for (const t = top(); best < t; ) { best++; log(`reached era ${best} | ${line()}`); due.set(best, sim.year + 12); }
    for (const [e, y] of due) if (sim.year >= y) { due.delete(e); await save(e); }
  }
}
const years = Math.max(1, Math.floor(sim.year));
log(`end | ${line()}`);
log(`natural disasters in ${years} years | ${Object.entries(found).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n} (${((n / years) * 1000).toFixed(1)} per 1,000 years)`).join(', ') || 'none'}`);
log(`${Math.round((Date.now() - t0) / 1000)} s`);
