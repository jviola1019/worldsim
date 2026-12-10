/**
 * Round 11: CO2 conversion. Only the airborne share of emitted carbon stays in the atmosphere
 * (GCB 2024: about 44-48 %, BALANCE.airborneFraction); the rest is taken up by ocean and land.
 * Also: the real climate step still drives the tipping point and the finite feedback store.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { climateYearly } from '../../src/world/environment';
import { BALANCE } from '../../src/config/balance';

describe('CO2 airborne fraction', () => {
  // Source range: Global Carbon Budget 2024 (Friedlingstein et al., ESSD 17:965), 1960-2023 about 44 %, 2014-2023 about 48 %.
  it('the airborne fraction is inside the Global Carbon Budget 2024 range (0.44-0.48)', () => {
    expect(BALANCE.airborneFraction).toBeGreaterThanOrEqual(0.44);
    expect(BALANCE.airborneFraction).toBeLessThanOrEqual(0.48);
  });

  it('a fixed emission adds the hand-computed ppm delta (64x64 map, no decay, no warming)', () => {
    // Hand computation: E = 1e6 units, airborneFraction 0.45, emissionToPpm 6.9e-12, map 64x64 so
    // areaScale = 16384 / 4096 = 4, and the climate module's 1e6 factor:
    // 1e6 x 0.45 x 6.9e-12 x 4 x 1e6 = 4.5e5 x 6.9e-12 x 4e6 = 3.105e-6 x 4e6 = 12.42 ppm.
    const sim = makeSim('r11-airborne', 64, (c) => { c.settings.startEra = 10; });
    const w = sim.w;
    w.laws.climateChange = true;
    // one living emitter, no capture; CO2 at baseline (no decay term) and anomaly 0 (no feedback store)
    let first = true;
    for (const civ of w.civs.values()) {
      civ.alive = first;
      civ.caps.carbonCapture = 0;
      civ.econ.emissions = first ? 1e6 : 0;
      first = false;
    }
    w.climate.co2 = w.climate.baseCo2;
    w.climate.anomaly = 0;
    const before = w.climate.co2;
    climateYearly(sim);
    expect(w.climate.co2 - before).toBeCloseTo(12.42, 6);
  });
});

describe('CO2 slow decay (owner 2026-12-10: the 0.004 term double-counted the sink)', () => {
  // Joos et al. 2013 (ACP 13:2793) Table 5: multi-model mean CO2 impulse response, slowest decaying mode tau1 = 394.4 yr.
  it('the decay rate is 1 / 394.4 per year', () => {
    expect(BALANCE.co2SlowDecay).toBeCloseTo(1 / 394.4, 12);
  });
  it('with no emissions, an excess of 100 ppm falls by 100 / 394.4 ppm in a year', () => {
    const sim = makeSim('r11-co2-decay', 64, (c) => { c.settings.startEra = 10; });
    const w = sim.w;
    w.laws.climateChange = true;
    for (const civ of w.civs.values()) { civ.econ.emissions = 0; civ.caps.carbonCapture = 0; }
    w.climate.co2 = w.climate.baseCo2 + 100;
    w.climate.anomaly = 0;
    climateYearly(sim);
    expect(w.climate.co2 - w.climate.baseCo2).toBeCloseTo(100 - 100 / 394.4, 6);
  });
});

describe('CO2 tipping through the real climate step', () => {
  it('sustained emissions push the anomaly past the tipping point: the feedback store fills (finite, capped) and climate_tipping is logged', () => {
    const sim = makeSim('r11-tipping', 64, (c) => { c.settings.startEra = 10; });
    const w = sim.w;
    w.laws.climateChange = true;
    const civs = [...w.civs.values()];
    const lead = civs[0];
    for (const civ of civs.slice(1)) civ.alive = false;
    lead.alive = true;
    lead.caps.carbonCapture = 0;
    // 64x64 map: 1 emission unit adds 0.45 x 6.9e-12 x 4 x 1e6 = 1.242e-5 ppm, so 1e8 units is 1242 ppm/yr.
    // Nothing sets the anomaly: only emissions go in, and climateYearly does the rest.
    let years = 0;
    while (w.climate.anomaly <= 3 && years < 300) {
      lead.econ.emissions = 1e8;
      climateYearly(sim);
      years++;
    }
    expect(w.climate.anomaly).toBeGreaterThan(3);
    for (let y = 0; y < 20; y++) {
      lead.econ.emissions = 1e8;
      climateYearly(sim);
    }
    const fb = w.climate.feedback ?? 0;
    expect(Number.isFinite(fb)).toBe(true);
    expect(fb).toBeGreaterThan(0);
    expect(fb).toBeLessThanOrEqual(BALANCE.feedbackPoolPpm + 1e-6);
    expect(w.milestones['climate_tipping']).toBeDefined();
    expect(w.events.some((e) => e.type === 'climate_tipping')).toBe(true);
  });
});
