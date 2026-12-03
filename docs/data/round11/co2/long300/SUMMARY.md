# Era-10 starts over 300 years after the CO2 calibration (round 11, Part 1.2 re-measure)

**Command:** `npx tsx docs/data/round11/co2/probe.ts <realistic|observer> <k> 300 128 co2l`, k = 1-3. Run on round11 `e163597`: airborne fraction 0.45, `emissionToPpm` 6.9e-12, decay term 0.004 kept.
**Seeds:** `co2l-*`, new, used neither in the fit nor in the held-out check.
**Files:** `<start>-<k>.txt` (one row per year); the `.err` files are empty.

| World | pop y1 | pop y100 | pop y300 | change y1-300 | CO2 y100 | CO2 y300 | rate y1-10 | anomaly y100 | anomaly y300 | first year anomaly ≥ 3 °C |
|---|---|---|---|---|---|---|---|---|---|---|
| realistic-1 | 5,380,173 | 9,568,073 | 8,588,324 | +59.6 % | 572 | 1181 | 2.80 | 2.29 | 5.86 | 132 |
| realistic-2 | 5,408,284 | 8,789,885 | 8,423,348 | +55.7 % | 619 | 1265 | 2.45 | 2.54 | 6.19 | 119 |
| realistic-3 | 6,970,231 | 10,347,548 | 7,441,279 | +6.8 % | 661 | 1292 | 3.11 | 2.80 | 6.30 | 108 |
| observer-1 | 4,710,856 | 8,069,820 | 8,368,182 | +77.6 % | 504 | 914 | 2.15 | 1.87 | 4.74 | 166 |
| observer-2 | 4,208,549 | 7,885,019 | 8,980,010 | +113.4 % | 494 | 941 | 2.11 | 1.78 | 4.79 | 173 |
| observer-3 | 5,131,515 | 8,767,438 | 7,979,106 | +55.5 % | 650 | 1225 | 3.30 | 2.74 | 6.09 | 111 |

Rates are in ppm/yr, CO2 in ppm and anomalies in °C.

## What this shows

- **Population.** All 6 worlds are larger at year 300 than at year 1 (+6.8 % to +113 %). Round 10 found Realistic era-10 worlds shrinking 5-23 % over 300 years in 5 of 6 worlds (task-8 supplement, Part D). The seeds and code differ, so this is a before/after of the whole round-11 chain (electricity, famine, CO2), not of the CO2 change alone. 4 of 6 worlds peak early and then decline (peak year, fall from peak to year 300): realistic-1 140, 14.9 %; realistic-2 70, 5.8 %; realistic-3 58, 31.8 %; observer-3 63, 11.1 %. observer-1 and observer-2 are still near their peaks at year 300.
- **The first-decade rate holds.** Years 1-10 average 2.65 ppm/yr over these 6 worlds (range 2.11-3.30), against the 2.2-2.6 target. All 6 are inside NOAA's 2020-25 annual range of 1.84-3.33. These worlds were not used for the fit, but this table does not replace the held-out check in `../RESULT.md`.
- **Warming over 300 years is still large: 4.7-6.3 °C at year 300**, with CO2 at 914-1292 ppm.
  - Emissions keep growing: the airborne emissions term at year 300 is 2.3-5.1 ppm/yr, against about 1.1 at year 1. Mitigation does not stop that growth.
  - Every world passes 3 °C between year 108 and year 173.
- **The round-8 tipping feedback runs in real worlds now.** The feedback term turns positive the same year the anomaly reaches 3 °C, and adds 0.56-1.67 ppm/yr by year 300.

## Does the 0.004 decay term double-count the sink?

**Yes, structurally.** The airborne fraction (0.45, GCB 2024) is an observed ratio: atmospheric growth over emissions, measured while the ocean and land sinks responded to the CO2 excess of 1960-2023. The model removes 55 % of each year's emissions through that fraction. On top of that, it removes 0.4 % of the excess each year.

In years 1-10 the decay term is small (about 0.1 ppm/yr at an excess of 25 ppm), so the calibration window is barely affected. At year 300 it is large:

| World | emissions term y300 | decay term y300 | decay / emissions |
|---|---|---|---|
| realistic-1 | 4.06 | -3.60 | 0.89 |
| realistic-2 | 4.61 | -3.93 | 0.85 |
| realistic-3 | 5.06 | -4.04 | 0.80 |
| observer-1 | 2.34 | -2.53 | 1.08 |
| observer-2 | 3.06 | -2.63 | 0.86 |
| observer-3 | 4.26 | -3.78 | 0.89 |

Terms are in ppm/yr.

In the model, the effective airborne fraction therefore falls as the excess grows: the fixed 55 % removal plus a decay that scales with the excess. (No source was checked in this round for how real sinks behave at 900-1300 ppm.) **The double count makes high-CO2 futures milder than the airborne-fraction model alone would.** So the 4.7-6.3 °C figures above are probably on the low side of what this model's emissions imply, not the high side. That is an inference from the sink structure; no run without the decay term was made.

Status: recorded, not changed in this round. Removing or rescaling the term changes every long-run climate outcome, and the 300-year shape would need its own calibration target. That is listed as an open item in `docs/STATUS.md`.
