/**
 * Round 11: CO2 conversion. Only the airborne share of emitted carbon stays in the atmosphere
 * (GCB 2024: about 44-48 %, BALANCE.airborneFraction); the rest is taken up by ocean and land.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { climateYearly } from '../../src/world/environment';
import { BALANCE } from '../../src/config/balance';

describe('CO2 airborne fraction', () => {
  it('the airborne fraction sits in the Global Carbon Budget 2024 range (0.44-0.48)', () => {
    expect(BALANCE.airborneFraction).toBeGreaterThanOrEqual(0.44);
    expect(BALANCE.airborneFraction).toBeLessThanOrEqual(0.48);
  });

  it('a fixed emission E adds E x airborneFraction x unit ppm before decay', () => {
    const sim = makeSim('r11-airborne', 64, (c) => { c.settings.startEra = 10; });
    const w = sim.w;
    w.laws.climateChange = true;
    // one living emitter, no capture, CO2 at baseline (no decay term), no warming (no feedback store)
    const E = 1e6;
    let first = true;
    for (const civ of w.civs.values()) {
      civ.alive = first;
      civ.caps.carbonCapture = 0;
      civ.econ.emissions = first ? E : 0;
      first = false;
    }
    w.climate.co2 = w.climate.baseCo2;
    w.climate.anomaly = 0;
    const before = w.climate.co2;
    climateYearly(sim);
    const areaScale = 16384 / (w.map.w * w.map.h);
    const expected = E * BALANCE.airborneFraction * BALANCE.emissionToPpm * areaScale * 1e6;
    expect(w.climate.co2 - before).toBeCloseTo(expected, 6);
  });
});
