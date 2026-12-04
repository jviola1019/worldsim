// Round 11 condition fix 5: why causal #4 "war costs lives" has no pair at peace (read-only diagnostic).
// Mirrors tests/integration/causal.test.ts #4. Usage: ROOT=<tree> npx tsx causal-diag.mts
import { pathToFileURL } from 'node:url';
const ROOT = process.env.ROOT!;
const imp = (p: string) => import(pathToFileURL(`${ROOT}/${p}`).href);
const { makeSim } = await imp('tests/helpers.ts');
const { encodeWorld, decodeWorld } = await imp('src/persistence/serialize.ts');
const { Simulation } = await imp('src/sim/simulation.ts');

const clone = (sim: any) => { sim.syncRng(); return new Simulation(decodeWorld(encodeWorld(sim.w))); };
const alive = (sim: any) => [...sim.w.civs.values()].filter((c: any) => c.alive && c.settlements.length > 0);
const fought = (s: any, a: number, b: number) => [...s.w.wars.values()].some((w: any) => (w.attackers.includes(a) && w.defenders.includes(b)) || (w.attackers.includes(b) && w.defenders.includes(a)));

const kbase: any = makeSim('int-war', 96, (c: any) => { c.settings.startEra = 4; });
kbase.runYears(30);
const probe = clone(kbase);
probe.runYears(8);
const civs = alive(kbase);
let pairs = 0, known = 0, knownPeaceBase = 0, knownPeaceProbe = 0;
const lines: string[] = [];
for (const a of civs) for (const b of civs) {
  if (a.id >= b.id) continue;
  pairs++;
  const k = a.knownCivs.includes(b.id);
  if (k) known++;
  const wb = fought(kbase, a.id, b.id), wp = fought(probe, a.id, b.id);
  if (k && !wb && !wp) knownPeaceProbe++;
  if (k && !wb) knownPeaceBase++;
  lines.push(`PAIR\tciv${a.id}\tciv${b.id}\tknown ${k}\twarAtBase ${wb}\twarIn8 ${wp}`);
}
console.log(`CAUSAL\tcivsAlive ${civs.length}\tpairs ${pairs}\tknown ${known}\tknownNoWarAtBase ${knownPeaceBase}\tknownNoWarAfter8 ${knownPeaceProbe}\twarsTotalProbe ${probe.w.wars.size}`);
for (const l of lines) console.log(l);
// the wars of the base world at year 30 and by year 38 (start year, goal, causes with weight)
for (const [tag, s] of [['base30', kbase], ['probe38', probe]] as const) {
  for (const w of (s as any).w.wars.values()) {
    const cs = (w.causes ?? []).map((c: any) => `${c.label}=${Number(c.weight).toFixed(2)}`).join('; ');
    console.log(`WAR\t${tag}\tid${w.id}\tstart ${w.start}\tend ${w.end ?? '-'}\tatk ${w.attackers}\tdef ${w.defenders}\tgoal ${w.goal}\tcauses ${cs}`);
  }
}
