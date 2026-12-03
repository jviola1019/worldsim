# Round 11: CO2 calibration (era-10 starts)

## Header: long-run risk (read first)

- **Population at year 60 is +6.8 % against the baseline** (fit set: 7.92 M after against 7.42 M before). This is a
  consequence of less warming (anomaly 1.1 C against 7.4 C), not a tuned target. It has not been checked over long runs.
- **The 300-year era-10 re-measure is pending.** It will also check whether the 0.004 decay term double-counts the sink
  (the airborne fraction already reflects the observed sink response). Until then, the decay term is kept and its
  long-run share is reported below.
- **Tipping does not fire in 60-year era-10 starts** (year-60 anomaly 0.82 to 1.46 C over all 12 worlds, fit and held-out; the tipping point is 3 C). The
  tipping path is covered by a test that drives the real climate step (see below), not by these runs.

## Setup

Probe: `docs/data/round11/co2/probe.ts` (real `src`, no instrumentation). Era-10 start, 128x128 map, 60 years.
Columns per year: `co2_before`, `co2`, `dCO2`, `anom`, `E_int` (emissions the climate module integrated), `capture`,
`emitPpm` (emissions term in ppm), `decayPpm` (the 0.004 relaxation), `fbPpm` (residual: feedback store).

Two seed sets, kept apart:
- **Fit set** (used to choose `emissionToPpm`): `co2-realistic-1`, `co2-realistic-2`, `co2-observer-1`, `co2-observer-2`.
  Files: `baseline-*.txt` (before), `after-*.txt` (after).
- **Held-out set** (never used for the fit): `co2v-realistic-1..4`, `co2v-observer-1..4`. Files: `heldout-*.txt` (after).

## Changes

| Item | Before | After | Class |
|---|---|---|---|
| `BALANCE.airborneFraction` | (none) | 0.45 | [E] |
| `BALANCE.emissionToPpm` | 6e-11 | 6.9e-12 | [C] |
| `environment.ts` emissions term | `(E - capture) * emissionToPpm * areaScale * 1e6` | `(E - capture) * airborneFraction * emissionToPpm * areaScale * 1e6` | |
| 0.004 decay term | 0.004 | 0.004 (kept, see below) | |

## Fit set (4 seeds, fit): baseline and after

ppm/yr = mean of `dCO2` over the window.

| Run | y1-10 before | y1-10 after | y1-60 before | y1-60 after | anom@60 before / after | pop@60 before / after |
|---|---|---|---|---|---|---|
| realistic-1 | 35.85 | 1.82 | 49.46 | 2.09 | 6.91 / 0.92 | 6,057,522 / 6,200,674 |
| realistic-2 | 55.17 | 2.88 | 64.74 | 3.21 | 7.91 / 1.33 | 6,354,202 / 7,303,923 |
| observer-1 | 50.50 | 2.82 | 55.90 | 2.76 | 7.41 / 1.18 | 8,097,421 / 8,555,975 |
| observer-2 | 45.02 | 2.30 | 51.00 | 2.65 | 7.18 / 1.12 | 9,176,824 / 9,631,331 |
| **mean** | **46.64** | **2.455** | **55.28** | **2.68** | **7.35 / 1.14** | **7,421,492 / 7,922,976** |

The 2.2-2.6 target for the mean is met on the fit set (2.455). Per-world, realistic-1 (1.82) is below the 1.84 NOAA
floor and realistic-2 (2.88) is above the 2.6 target; the fit set was used to choose the unit, so this is not evidence.

## Held-out set (8 new seeds, not used for the fit): after-state

| Run | y1-10 | y1-60 | anom@60 | pop@60 | in 1.84-3.33? |
|---|---|---|---|---|---|
| held-out realistic-1 | 1.870 | 2.719 | 1.10 | 9,222,146 | yes |
| held-out realistic-2 | 2.437 | 3.262 | 1.29 | 8,236,940 | yes |
| held-out realistic-3 | 2.738 | 3.750 | 1.46 | 7,168,222 | yes |
| held-out realistic-4 | 2.619 | 3.236 | 1.30 | 8,006,732 | yes |
| held-out observer-1 | 2.155 | 2.457 | 1.03 | 7,213,489 | yes |
| held-out observer-2 | 1.840 | 1.865 | 0.82 | 8,544,662 | at the floor (1.8395-1.8405: `co2` is printed to 2 decimals) |
| held-out observer-3 | 1.823 | 2.223 | 0.94 | 9,321,518 | **no** (below 1.84) |
| held-out observer-4 | 1.917 | 2.384 | 1.01 | 8,594,014 | yes |
| **held-out mean** | **2.175** | | | | |

**Held-out verdict: the mean (2.175 ppm/yr, years 1-10) misses the 2.2-2.6 band by 0.025 ppm/yr.** Per world, 7 of 8
fall inside the NOAA annual range 1.84-3.33; observer-3 (1.823) falls outside it. The fit was not retuned on these
seeds. The miss is reported as it stands. A correction would need a new fit set and a new held-out check.

## Per-world check (all 12 worlds) and ruling

Years 1-10 rise, from `co2` before year 1 to `co2` at year 10 in each file: fit 2.824, 2.303, 1.823, 2.880; held-out
2.155, 1.840, 1.823, 1.917, 1.870, 2.436, 2.738, 2.619. Mean over all 12: 2.269 ppm/yr (this pools fit and held-out
worlds, so it is not an out-of-sample figure).

**Two of 12 worlds breach the per-world rule** (inside NOAA's 2020-25 annual range, 1.84-3.33): fit realistic-1 and
held-out observer-3, both 1.823, which is 0.017 below the floor. Held-out observer-2 sits at the floor.

Controller ruling (2026-12-03): accepted and recorded, no retune. The 1.84 floor is the lowest of six observed years,
not a physical bound. Both values lie inside NOAA's 2000-2025 observed range of annual increases (1.54-3.33; 2008 was
1.54), from the same file. Cost if wrong: about 1 in 6 era-10 worlds warms up to 30 % slower in its first decade than
the 2020-25 real-world mean.

## Year-60 emissions term against the decay term (after, fit set)

From `after-*.txt`, year-60 row (`emitPpm` column against `decayPpm` column):

| Run | emissions term (ppm/yr) | decay term (ppm/yr) | decay / emissions | dCO2 (ppm/yr) |
|---|---|---|---|---|
| realistic-1 | 2.335 | -0.495 | -0.212 | 1.840 |
| realistic-2 | 3.546 | -0.760 | -0.214 | 2.786 |
| observer-1 | 2.942 | -0.653 | -0.222 | 2.290 |
| observer-2 | 2.994 | -0.626 | -0.209 | 2.368 |

The decay term is about 21 % of the emissions term at year 60 and is small in years 1-10. Its effect on the target
window is a few hundredths of a ppm/yr. It was kept, as the brief asks. Whether it double-counts the sink is an open
question for the 300-year re-measure (see the header).

## Tipping and the feedback store

`tests/world/co2-airborne.test.ts` drives the real `climateYearly` step with sustained emissions (1e8 units per year on a
64x64 map, about 1242 ppm/yr) until the anomaly exceeds 3 C. It asserts that the feedback store is finite and above zero,
never above `feedbackPoolPpm`, that the `climate_tipping` milestone is set, and that a `climate_tipping` event is logged.
Nothing sets the anomaly directly. Standard era-10 starts do not reach the tipping point within 60 years (year-60
anomaly 0.82-1.46 C over 12 worlds), so this test is the only coverage of that path in this round.

## Sources

- **Global Carbon Budget 2024**, Friedlingstein et al., ESSD 17:965 (2025), https://essd.copernicus.org/articles/17/965/2025/
  (fetched and checked 2026-12-02): airborne fraction 1960-2023 about 44 %; 2014-2023 5.2 of 10.8 GtC/yr (about 48 %);
  2023 total 11.1 GtC (40.6 GtCO2); 2023 growth 2.79 ppm.
- **NOAA GML, Mauna Loa annual mean CO2 growth rate**, https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_gr_mlo.txt
  (file created 2026-11-19; fetched 2026-12-03, copy in `noaa-co2_gr_mlo.txt` next to this file). 2020-25 annual
  increases 1.84-3.33 ppm/yr, mean 2.56 (15.37 / 6); 2000-2025 range 1.54-3.33. Uncertainty 0.11 ppm per year.

## Fit arithmetic

- Baseline mean years 1-10 with airborne fraction 1 and unit 6e-11: 46.64 ppm/yr.
- Airborne fraction 0.45 alone: 46.64 x 0.45 = 20.99 ppm/yr.
- Target mean 2.4 (band 2.2-2.6): scale 2.4 / 20.99 = 0.114. Unit set to 0.115 x 6e-11 = 6.9e-12.
- Measured after (fit set, years 1-10 mean): 2.455 ppm/yr.

## Gate

- `npx tsc --noEmit`: exit 0, no output.
- `npx vitest run --maxWorkers=8`: Test Files 81 passed (81), Tests 902 passed (902), exit 0 (no timeouts).
- `npm run build`: built, exit 0.
- `node tools/param-registry.mjs`: 133 parameters (E 19, S 103, C 9, T 2); `docs/PARAMETERS.md` regenerated.
- `tests/world/co2-airborne.test.ts`: 3 tests (GCB range 0.44-0.48; hand-computed delta 12.42 ppm for E = 1e6 on 64x64; tipping through the real climate step).
