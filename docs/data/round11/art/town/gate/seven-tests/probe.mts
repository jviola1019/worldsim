// usage: node tsx probe.mts <root> <emit|nuke|steady|food> <seed...>; the seven failing tests on more seeds, on one version's source
import { pathToFileURL } from 'node:url';
const [root, what, ...seeds] = process.argv.slice(2);
const im = (p: string) => import(pathToFileURL(`${root}/${p}`).href) as Promise<any>;
const { defaultConfig, MAX_START_ERA, ENGINE_VERSION } = await im('src/config/laws.ts');
const { createSimulation, ownFoodYear, townFoodTarget, staffableFarms } = await im('src/sim/bootstrap.ts');
const { TECHS } = await im('src/technology/techData.ts');
const { techState, eraOf, techPermitted } = await im('src/technology/research.ts');
const { encodeWorld, decodeWorld } = await im('src/persistence/serialize.ts');
const { Simulation } = await im('src/sim/simulation.ts');
const { BALANCE } = await im('src/config/balance.ts');
const { B } = await im('src/civilizations/buildingTypes.ts');
const { BUILDINGS, SECTOR } = await im('src/civilizations/buildings.ts');
const { Good } = await im('src/world/resources.ts');
const { getSites } = await im('src/economy/production.ts');
const { findSite } = await im('src/civilizations/urban.ts');
const { civEconomyYearly } = await im('src/economy/market.ts');
const { forceExchange } = await im('src/military/nuclear.ts');
const { coolingYieldMult } = await im('src/civilizations/endings.ts');
function developTo(sim: any, era: number) { // tests/helpers.ts
  for (const civ of sim.w.civs.values()) {
    for (let guard = 0; guard < 400 && eraOf(civ) < era; guard++) {
      const ready = TECHS.filter((t: any) => t.era <= era && !civ.techs[t.id]?.known && techPermitted(sim, t) && !(t.advancedWeapon && !sim.w.laws.advancedWeapons) && t.prereqs.every((p: string) => civ.techs[p]?.known));
      if (!ready.length) break;
      const now = ready.filter((t: any) => t.era === era), t = (now.length ? now : ready)[0], st = techState(civ, t.id);
      st.known = true; st.year = 0; st.adoption = 1;
    }
    civ.era = eraOf(civ);
  }
}
const make = (seed: string, size: number, era: number, civs?: number) => {
  const cfg = defaultConfig(); cfg.name = 'Test'; cfg.gen.seed = seed; cfg.gen.width = cfg.gen.height = size; cfg.settings.startEra = era; if (civs) cfg.settings.startCivs = civs;
  const sim = createSimulation(cfg); if (era > MAX_START_ERA) developTo(sim, era); return sim;
};
const clone = (s: any) => { s.syncRng(); return new Simulation(decodeWorld(encodeWorld(s.w))); };
const living = (sim: any) => [...sim.w.civs.values()].filter((c: any) => c.alive && c.settlements.length > 0);
const v = ENGINE_VERSION, out = (s: string) => console.log(`${v} ${what} ${s}`);
for (const seed of seeds) {
  if (what === 'emit') {
    const base = make(seed, 96, 13); base.runYears(2); base.w.climate.anomaly = 3;
    const on = clone(base), off = clone(base), keep = { ...BALANCE }, a: number[] = [], b: number[] = [];
    const run = (sim: any, r: number[]) => { const c0 = sim.w.climate.cumulativeEmissions; for (let y = 0; y < 3; y++) { sim.runYears(1); r.push(sim.w.climate.cumulativeEmissions - c0); } };
    run(on, a); Object.assign(BALANCE, { steelGreenStrict: 0, steelGreenBasic: 0, steelGreenNone: 0, cleanPowerScore: 0, cleanPowerStrictBonus: 0 }); run(off, b); Object.assign(BALANCE, keep);
    const n = (sim: any, t: number) => [...sim.w.settlements.values()].reduce((x: number, s: any) => x + (s.bld[t] ?? 0), 0);
    const eco = (sim: any) => living(sim).reduce((x: number, c: any) => x + c.econ.gdp, 0); out(`${seed}: gdp ${(eco(on) / eco(off)).toFixed(3)} on/off after 1,2,3 years ${a.map((x, i) => (x / b[i]).toFixed(3)).join(' ')}; on ${Math.round(a[2])} off ${Math.round(b[2])}; fossil plants ${n(on, B.POWER_FOSSIL)}|${n(off, B.POWER_FOSSIL)} solar+wind ${n(on, B.SOLAR) + n(on, B.WIND)}|${n(off, B.SOLAR) + n(off, B.WIND)} steel mills ${n(on, B.STEEL_MILL)}|${n(off, B.STEEL_MILL)}`);
  } else if (what === 'nuke') {
    const base = make(seed, 64, 10); base.runYears(2);
    const A = clone(base), Bb = clone(base), [x, y] = living(Bb); if (!y) { out(`${seed}: one nation`); continue; }
    forceExchange(Bb, x, y, 6);
    const mult = [coolingYieldMult(A), coolingYieldMult(Bb)];
    const struck = new Set(Bb.w.events.filter((e: any) => e.type === 'nuclear_strike').flatMap((e: any) => e.settlements));
    const far = (S: any) => [...S.w.settlements.values()].filter((s: any) => [...struck].every((id: any) => { const t = Bb.w.settlements.get(id) ?? A.w.settlements.get(id); return !t || Math.hypot(t.x - s.x, t.y - s.y) > 8; }));
    A.runYears(1); Bb.runYears(1);
    const pw = (S: any) => { let f = 0, w = 0; for (const s of far(S)) { f += s.output[Good.FOOD]; w += s.employment[SECTOR.FOOD]; } return [f / Math.max(1, w), f, w, far(S).length]; };
    const pa = pw(A), pb = pw(Bb);
    out(`${seed}: per worker ${(pb[0] / pa[0]).toFixed(3)} (line 0.92); food ${(pb[1] / pa[1]).toFixed(3)} workers ${(pb[2] / pa[2]).toFixed(3)}; yield multiplier ${mult.map((q) => q.toFixed(3)).join(' -> ')}, a year later ${coolingYieldMult(Bb).toFixed(3)}; towns ${pa[3]}|${pb[3]}`);
  } else if (what === 'steady') {
    const run = (ex: boolean) => {
      const sim = make(seed, 96, 7); sim.runYears(2);
      const s: any = [...sim.w.settlements.values()].filter((q: any) => sim.w.civs.get(q.civId)?.alive).sort((p: any, q: any) => q.pop - p.pop)[0], civ = sim.w.civs.get(s.civId);
      for (const id of civ.settlements) { const o = sim.w.settlements.get(id); if (o) o.bld[B.STOCK_EXCHANGE] = 0; } if (ex) s.bld[B.STOCK_EXCHANGE] = 1;
      civ.caps.currency = Math.max(1, civ.caps.currency); civ.caps.finance = 0.5; let d = 0; const inf: number[] = [];
      for (let y = 0; y < 30; y++) { civ.acc.cons = 1000; civ.acc.inv = 500; civ.acc.services = 200; civ.acc.prod.fill(0); civ.acc.use.fill(0); civ.acc.want.fill(0); civ.crisis = 0; civ.debt = 0; civ.treasury = 1e9; const c = civ.credit; civEconomyYearly(sim, civ, 0, 0); d = civ.credit - c; inf.push(civ.inflation); if (y === 7) run8 = Math.sign(d); }
      return inf;
    }; let run8 = 0;
    const p = run(false), e = run(true);
    out(`${seed}: inflation gap (exchange - plain) in year 1,2,4,8,16,30: ${[0, 1, 3, 7, 15, 29].map((y) => (e[y] - p[y]).toFixed(5)).join(' ')}; plain ${p[7].toFixed(4)} at 8`);
  } else for (const era of [7, 10]) {
    const sim = make(`${seed}-${era}`, 96, era, 6); let towns = 0, short = 0; const gaps: string[] = [];
    for (const civ of living(sim)) for (const id of civ.settlements) {
      const s = sim.w.settlements.get(id); if (s.mode !== 'cohort') continue; towns++;
      const have = ownFoodYear(sim, civ, s), need = townFoodTarget(s.pop); if (have >= need) continue; short++;
      const farms = getSites(sim, s).farms, can = staffableFarms(sim, civ, s); if (farms >= can) continue;
      let hits = 0, tile = null; for (let k = 0; k < 20; k++) { const t = findSite(sim, s, BUILDINGS[B.FARM]); if (t !== null) { hits++; tile = t; } }
      if (hits) gaps.push(`civ ${civ.id} town ${s.id}: farms ${farms} of ${can}, food ${(have / need).toFixed(3)} of target, a site found in ${hits} of 20 tries${tile === null ? '' : ` at ${Math.hypot((tile as number) % 96 - s.x, ((tile as number) / 96 | 0) - s.y).toFixed(1)} of radius ${s.radius}`}`);
    }
    out(`${seed}-${era}: ${towns} towns, ${short} short, ${gaps.length} with free land ${gaps.length ? '| ' + gaps.join(' | ') : ''}`);
  }
}
