# Round 11: CO2 calibration (era-10 starts)

Probe: `docs/data/round11/co2/probe.ts` (real `src`, no instrumentation). Era-10 start, 128x128 map, 60 years,
seeds `co2-realistic-1`, `co2-realistic-2`, `co2-observer-1`, `co2-observer-2`. Columns per year:
`co2_before`, `co2`, `dCO2`, `anom`, `E_int` (emissions the climate module integrated), `capture`,
`emitPpm` (emissions term in ppm), `decayPpm` (the 0.004 relaxation), `fbPpm` (residual: feedback store).
Raw output: `baseline-*.txt` (before) and `after-*.txt` (after).

## Changes

| Item | Before | After | Class |
|---|---|---|---|
| `BALANCE.airborneFraction` | (none) | 0.45 | [E] |
| `BALANCE.emissionToPpm` | 6e-11 | 6.9e-12 | [C] |
| `environment.ts` emissions term | `(E - capture) * emissionToPpm * areaScale * 1e6` | `(E - capture) * airborneFraction * emissionToPpm * areaScale * 1e6` | |
| 0.004 decay term | 0.004 | 0.004 (kept) | |

## Baseline (before) and after, same seeds

ppm/yr = mean of `dCO2` over the window.

| Run | y1-10 before | y1-10 after | y1-60 before | y1-60 after | anom@60 before | anom@60 after | pop@60 before | pop@60 after |
|---|---|---|---|---|---|---|---|---|
| realistic-1 | 35.85 | 1.82 | 49.46 | 2.09 | 6.91 | 0.92 | 6,057,522 | 6,200,674 |
| realistic-2 | 55.17 | 2.88 | 64.74 | 3.21 | 7.91 | 1.33 | 6,354,202 | 7,303,923 |
| observer-1 | 50.50 | 2.82 | 55.90 | 2.76 | 7.41 | 1.18 | 8,097,421 | 8,555,975 |
| observer-2 | 45.02 | 2.30 | 51.00 | 2.65 | 7.18 | 1.12 | 9,176,824 | 9,631,331 |
| **mean** | **46.64** | **2.455** | **55.28** | **2.68** | **7.35** | **1.14** | **7,421,492** | **7,922,976** |

CO2 at year 60: before 3,247 to 4,165 ppm; after 406 to 473 ppm.

Other measured columns:
- The feedback residual `fbPpm` was about 5.2 to 5.4 ppm/yr at year 60 before (the warming feedback store was active,
  anomaly above 3 C from about year 40). After, anomaly stays below 1.4 C and `fbPpm` is 0.00.
- The decay term at year 60 is -0.50 to -0.76 ppm/yr after, against -11.7 to -15.3 before.

## Fit arithmetic

- Baseline mean years 1-10 with airborne fraction 1 and unit 6e-11: 46.64 ppm/yr.
- Airborne fraction 0.45 alone: 46.64 x 0.45 = 20.99 ppm/yr.
- Target mean 2.4 ppm/yr (band 2.2-2.6; NOAA 2020-25 mean 2.56, GCB 2023 2.79): scale 2.4 / 20.99 = 0.114.
- Unit set to 6.9e-12, which is 0.115 x 6e-11. Measured after: 2.455 ppm/yr, which is 0.1176 of the airborne-only
  rate. The small gap is the economy responding to the new CO2 path.

## Sources

- Global Carbon Budget 2024, Friedlingstein et al., ESSD 17:965 (2025), https://essd.copernicus.org/articles/17/965/2025/:
  airborne fraction 1960-2023 about 44 %; 2014-2023 growth 5.2 GtC/yr against 10.8 GtC/yr total emissions (about 48 %);
  2023 total 11.1 GtC (40.6 GtCO2); 2023 growth 2.79 ppm.
- NOAA Mauna Loa annual increases 2020-25: 1.84-3.33 ppm/yr, mean 2.56 (as given in the round-11 brief; not re-fetched).

## Not in this measurement

- Only 4 seeds at 128x128. Per-world years 1-10 means range 1.82 to 2.88 ppm/yr: one world is below the band and one
  above; the 4-world mean is inside it. This is a mean-of-4 fit, not a per-world guarantee.
- The 0.004 decay term was kept. In years 1-10 its contribution is small (a few hundredths of a ppm/yr). At year 60 it
  is about 20 % of the net rise (-0.5 to -0.8 of about 2.3 ppm/yr emissions term). GCB's airborne fraction already
  reflects the observed sink response, so this term may partly double-count the sink over long runs. The target window
  (first decades) does not show it, so it was not changed. Revisit with a long-run (300-year) measurement.
- The population at year 60 is about 6.8 % higher after the change (7.92 M against 7.42 M mean). This is a
  consequence of less warming (anomaly 1.1 against 7.4 C), not a tuned target.

## Gate (this commit)

- `npx tsc --noEmit`: exit 0, no output.
- `npx vitest run --maxWorkers=8`: Test Files 81 passed (81), Tests 901 passed (901), exit 0.
- `npm run build` (tsc + vite build): built, exit 0.
- `node tools/param-registry.mjs`: 133 parameters (E 19, S 103, C 9, T 2); `docs/PARAMETERS.md` regenerated.
- `tests/world/co2-airborne.test.ts`: 2 tests (range 0.44-0.48; E x airborneFraction x unit ppm). Red before the change, green after.
