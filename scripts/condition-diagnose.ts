/**
 * Round 11 building-condition diagnosis (fix round 2 of Task 6). Read-only: it observes the audit's worlds and
 * changes no rule. For each Observer world of one start era it prints the condition trajectory, the starting
 * cohort, infrastructure budgets against defaultInfraShare, repair throughput, the rushed share, and the
 * distribution of rush propensity and pressure at planning checks (with what-if thresholds 0.5 and 0.75).
 *   npx tsx scripts/condition-diagnose.ts [startEra=7] [years=150] [worlds=6] [size=128]
 */
import { defaultConfig, presetByKey, eraPeopleDefault } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import type { Simulation } from '../src/sim/simulation';
import { BLDF } from '../src/world/tilemap';
import { BALANCE } from '../src/config/balance';
import { rushPropensity, rushPressure, hasCondition, worstBuilding, condFactor } from '../src/civilizations/condition';

const START = Number(process.argv[2] ?? 7);
const YEARS = Number(process.argv[3] ?? 150);
const WORLDS = Number(process.argv[4] ?? 6);
const SIZE = Number(process.argv[5] ?? 128);
const TAG = START === 1 ? '' : `-era${START}`;

function config(k: number) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = START;
  c.settings.startCivs = eraPeopleDefault('observer', START);
  c.name = 'Diagnose';
  c.gen.seed = `cond${TAG}-${'abcdef'[k % 6]}`;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return c;
}

const quantile = (xs: number[], q: number) => {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const pct = (x: number, y: number) => (y ? ((100 * x) / y).toFixed(2) : 'n/a');

function standing(sim: Simulation): number[] {
  const m = sim.w.map;
  const out: number[] = [];
  for (let i = 0; i < m.n; i++) if (hasCondition(m, i)) out.push(i);
  return out;
}

function report(k: number): { worstShare: number; products: number[]; props: number[]; press: number[] } {
  const sim = createSimulation(config(k));
  const m = sim.w.map;
  const start = standing(sim);
  const startCond = start.map((i) => m.cond[i]);
  const hist = new Map<number, number>();
  for (const c of startCond) hist.set(Math.floor(c / 32), (hist.get(Math.floor(c / 32)) ?? 0) + 1);
  console.log(`\n== world ${k} (${sim.w.meta.seed}), start era ${START}, ${YEARS} years`);
  console.log(`year 0: ${start.length} standing buildings; cond histogram (bins of 32): ${[...hist].sort((a, b) => a[0] - b[0]).map(([b, n]) => `${b * 32}:${n}`).join(' ')}`);
  let prev = new Map<number, number>(start.map((i) => [i, m.cond[i]]));
  const cohort = new Set(start);
  const products: number[] = [];
  const props: number[] = [];
  const press: number[] = [];
  let rushedYears = 0, standYears = 0, repairsTotal = 0, eligibleYears = 0, settleYears = 0, repairChosen = 0, failingSettleYears = 0;
  let cohortFirstBelowPoor = -1;
  const traj: string[] = [];
  const infraRows: string[] = [];
  let worstHousing = 0;
  const repairsStart = new Map<number, number>([...sim.w.settlements.values()].map((s) => [s.id, s.works?.repaired ?? 0]));
  for (let y = 1; y <= YEARS; y++) {
    sim.runYears(1);
    const st = standing(sim);
    const cur = new Map<number, number>(st.map((i) => [i, m.cond[i]]));
    // repair proxy: a standing tile whose condition rose by > 50 since last year (repairs restore to 0.9 × 255)
    let jumps = 0;
    for (const [i, c] of cur) { const p = prev.get(i); if (p !== undefined && c - p > 50) jumps++; }
    repairsTotal += jumps;
    let rushed = 0, eligible = 0, poorC = 0, sumC = 0, cohortAlive = 0, cohortPoor = 0;
    for (const i of st) {
      if (m.bldFlags[i] & BLDF.RUSHED) rushed++;
      if (m.cond[i] < BALANCE.condRepair * 255) eligible++;
      sumC += m.cond[i];
      if (m.cond[i] < BALANCE.condPoor * 255) poorC++;
      if (cohort.has(i)) { cohortAlive++; if (m.cond[i] < BALANCE.condPoor * 255) cohortPoor++; }
    }
    rushedYears += rushed; standYears += st.length; eligibleYears += eligible;
    if (cohortFirstBelowPoor < 0 && cohortAlive && cohortPoor / cohortAlive >= 0.5) cohortFirstBelowPoor = y;
    // planning state per settlement at year end
    let failing = 0, repairing = 0;
    for (const s of sim.w.settlements.values()) {
      const civ = sim.w.civs.get(s.civId);
      if (!civ) continue;
      settleYears++;
      const p = rushPropensity(civ), q = rushPressure(sim, s);
      props.push(p); press.push(q); products.push(p * q);
      if (worstBuilding(sim, s) !== null) { failing++; failingSettleYears++; }
      if (s.construction?.repair) repairing++;
    }
    repairChosen += repairing;
    if (y % 25 === 0 || y === YEARS) {
      const mean = st.length ? sumC / st.length : NaN;
      traj.push(`y${String(y).padStart(3)}: standing ${String(st.length).padStart(5)}, mean cond ${(mean / 255).toFixed(3)}, poor ${pct(poorC, st.length)} %, below repair ${pct(eligible, st.length)} %, rushed ${pct(rushed, st.length)} %, cohort alive ${cohortAlive}/${start.length} (poor ${pct(cohortPoor, cohortAlive)} %)`);
    }
    // worst housing loss from condFactor this year (as the audit measures it)
    let hNow = 0, hFull = 0;
    for (const s of sim.w.settlements.values()) { const cf = condFactor(s); hNow += s.housing; hFull += cf > 0 ? s.housing / cf : 0; }
    if (hFull > 0) worstHousing = Math.max(worstHousing, 1 - hNow / hFull);
    prev = cur;
  }
  console.log('trajectory:');
  for (const t of traj) console.log('  ' + t);
  console.log(`cohort (buildings standing at year 0) first reaches half poor: ${cohortFirstBelowPoor < 0 ? 'never' : `year ${cohortFirstBelowPoor}`}`);
  // infrastructure budgets of the nations in this world
  for (const civ of sim.w.civs.values()) {
    if (!civ.alive || !civ.settlements.length) continue;
    const share = civ.budget.infrastructure;
    const mult = Math.max(0.75, Math.min(1.5, 1.5 - (share / BALANCE.defaultInfraShare) * 0.5));
    infraRows.push(`  ${civ.id} ${civ.govForm}: infra ${(share * 100).toFixed(1)} % vs default ${(BALANCE.defaultInfraShare * 100).toFixed(0)} % → wear ×${mult.toFixed(2)}, settlements ${civ.settlements.length}`);
  }
  console.log('nations (end):');
  for (const r of infraRows) console.log(r);
  const rep = [...sim.w.settlements.values()].reduce((a, s) => a + ((s.works?.repaired ?? 0) - (repairsStart.get(s.id) ?? 0)), 0);
  console.log(`rushed share of standing building-years: ${pct(rushedYears, standYears)} %`);
  console.log(`repairs (rise > 50 in a year, tile proxy): ${repairsTotal}; works.repaired counter: ${rep}; below-repair building-years: ${eligibleYears}; settlement-years with a failing building: ${failingSettleYears}; of which repairing: ${repairChosen} (chosen repair projects in progress at year end)`);
  console.log(`worst housing loss to condFactor this run: ${(worstHousing * 100).toFixed(2)} %`);
  console.log(`planning state (settlement-years ${settleYears}): propensity median ${quantile(props, 0.5).toFixed(3)}, p90 ${quantile(props, 0.9).toFixed(3)}, max ${Math.max(...props).toFixed(3)}; pressure median ${quantile(press, 0.5).toFixed(3)}, p90 ${quantile(press, 0.9).toFixed(3)}, max ${Math.max(...press).toFixed(3)}; product median ${quantile(products, 0.5).toFixed(3)}, p90 ${quantile(products, 0.9).toFixed(3)}, max ${Math.max(...products).toFixed(3)}`);
  return { worstShare: worstHousing, products, props, press };
}

const all = { products: [] as number[], props: [] as number[], press: [] as number[], worst: 0, worstWorld: -1 };
for (let k = 0; k < WORLDS; k++) {
  const r = report(k);
  all.products.push(...r.products);
  all.props.push(...r.props);
  all.press.push(...r.press);
  if (r.worstShare > all.worst) { all.worst = r.worstShare; all.worstWorld = k; }
}
console.log(`\n== all worlds (${WORLDS}): planning decisions ${all.products.length}; propensity median ${quantile(all.props, 0.5).toFixed(3)}, p90 ${quantile(all.props, 0.9).toFixed(3)}, max ${Math.max(...all.props).toFixed(3)}; pressure median ${quantile(all.press, 0.5).toFixed(3)}, p90 ${quantile(all.press, 0.9).toFixed(3)}, max ${Math.max(...all.press).toFixed(3)}; product median ${quantile(all.products, 0.5).toFixed(3)}, p90 ${quantile(all.products, 0.9).toFixed(3)}, max ${Math.max(...all.products).toFixed(3)}`);
for (const t of [1, 0.75, 0.5]) {
  const n = all.products.filter((x) => x >= t).length;
  console.log(`what-if threshold product >= ${t}: ${pct(n, all.products.length)} % of planning decisions would rush (rule is 1)`);
}
console.log(`worst housing world: ${all.worstWorld} at ${(all.worst * 100).toFixed(2)} %`);
