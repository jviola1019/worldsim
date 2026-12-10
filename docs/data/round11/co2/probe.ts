// CO2 rate probe (round 11): era-10 start, real src (no instrumentation).
// Usage: tsx docs/data/round11/co2/probe.ts <realistic|god|observer> <seedIndex> [years=60] [size=128] [prefix=co2]
// Per year: CO2 before/after, anomaly, population, emissions integrated by the climate module,
// the carbon-capture offset, the decay term and the feedback residual (all in ppm).
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../../../src/config/laws';
import { createSimulation } from '../../../../src/sim/bootstrap';
import { boundaryPopulation } from '../../../../src/population/ledger';
import { BALANCE } from '../../../../src/config/balance';

const start = process.argv[2] ?? 'realistic';
const k = Number(process.argv[3] ?? 1);
const YEARS = Number(process.argv[4] ?? 60);
const SIZE = Number(process.argv[5] ?? 128);
const PREFIX = process.argv[6] ?? 'co2'; // seed prefix: 'co2' = fit set, 'co2v' = held out

const c = defaultConfig();
presetByKey(start)!.apply(c);
c.gen.seed = `${PREFIX}-${start}-${k}`;
c.gen.width = SIZE;
c.gen.height = SIZE;
c.settings.startEra = 10;
c.settings.startCivs = eraPeopleDefault(start as 'realistic' | 'god' | 'observer', 10);

const sim = createSimulation(c);
const w = sim.w;
const areaScale = 16384 / (w.map.w * w.map.h);
// ppm per emission unit: the same scale the climate module applies (airborne fraction read if present)
const af = (BALANCE as unknown as Record<string, number>).airborneFraction ?? 1;
const kPpm = BALANCE.emissionToPpm * areaScale * 1e6 * af;

const rows: string[] = [
  ['year', 'pop', 'co2_before', 'co2', 'dCO2', 'anom', 'E_int', 'capture', 'emitPpm', 'decayPpm', 'fbPpm'].join('\t'),
];
for (let y = 1; y <= YEARS; y++) {
  const e0 = w.climate.cumulativeEmissions;
  const before = w.climate.co2;
  let cap = 0;
  sim.runYears(1);
  for (const civ of w.civs.values()) if (civ.alive) cap += civ.caps.carbonCapture * civ.econ.emissions * 0.3;
  const E = w.climate.cumulativeEmissions - e0;
  const pop = boundaryPopulation(sim);
  const emitPpm = (E - cap) * kPpm;
  const decayPpm = -(before - w.climate.baseCo2) * ((BALANCE as unknown as Record<string, number>).co2SlowDecay ?? 0.004); // 2026-12-10: the rate the climate module uses
  const d = w.climate.co2 - before;
  rows.push([y, Math.round(pop), before.toFixed(2), w.climate.co2.toFixed(2), d.toFixed(3), w.climate.anomaly.toFixed(3), E.toExponential(4), cap.toExponential(4), emitPpm.toFixed(3), decayPpm.toFixed(3), (d - emitPpm - decayPpm).toFixed(3)].join('\t'));
}
console.log(`# start=${start} seed=${c.gen.seed} size=${SIZE} years=${YEARS} kPpm=${kPpm} airborneFraction=${af} emissionToPpm=${BALANCE.emissionToPpm} baseCo2=${w.climate.baseCo2}`);
console.log(rows.join('\n'));
