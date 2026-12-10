# CO2: the slow carbon-cycle decay (owner decision 2026-12-10)

**Change (commit 49f9990):** the 0.004/yr relaxation of the CO2 excess is replaced by `BALANCE.co2SlowDecay` = 1/394.4 per
year, the slowest decaying mode of the Joos et al. 2013 impulse response (ACP 13:2793, Table 5, tau 394.4 yr). The fast modes
are already inside the observed airborne fraction (0.45), so only the slow mode is kept. Class [E].

**Command:** `npx tsx docs/data/round11/co2/probe.ts <realistic|observer> <k> <years> 128 <prefix>`. The seeds are the same as
the earlier runs: fit `co2-*`, held-out `co2v-*`, long `co2l-*`. So each row below is a before/after on the same world.
"Before" is `../RESULT.md` (fit, held-out) and `../long300/SUMMARY.md` (long). All 18 `.err` files are empty.

## First decade (target 2.2-2.6 ppm/yr for the mean; NOAA 2020-25 annual range 1.84-3.33)

| Set | y1-10 mean before | y1-10 mean after | worlds outside 1.84-3.33 after |
|---|---|---|---|
| fit (4) | 2.455 | 2.470 | 1: realistic-1 at 1.833 (it was 1.82 before) |
| held-out (8) | 2.175 | 2.222 | none (lowest 1.881; before, observer-3 was 1.823) |

Both means are inside the 2.2-2.6 target. The first decade barely moves, as expected: the excess is small (about 25 ppm),
so the decay term is about 0.06 ppm/yr either way.

Per world after (y1-10 / y1-60 / anomaly at year 60, °C): fit realistic-1 1.833 / 2.451 / 1.01, realistic-2 2.896 / 3.416 /
1.37, observer-1 2.839 / 2.882 / 1.22, observer-2 2.313 / 2.713 / 1.14; held-out realistic-1..4 1.881, 2.413, 2.754, 2.571;
observer-1..4 2.223, 1.886, 2.004, 2.040.

## 300 years (era-10 starts)

| World | CO2 y300 before / after | anomaly y300 before / after | first year ≥ 3 °C before / after | pop y300 before / after |
|---|---|---|---|---|
| realistic-1 | 1181 / 1320 | 5.86 / 6.29 | 132 / 127 | 8,588,324 / 8,374,843 |
| realistic-2 | 1265 / 1420 | 6.19 / 6.70 | 119 / 108 | 8,423,348 / 6,306,691 |
| realistic-3 | 1292 / 1507 | 6.30 / 6.94 | 108 / 107 | 7,441,279 / 6,947,062 |
| observer-1 | 914 / 1119 | 4.74 / 5.59 | 166 / 146 | 8,368,182 / 7,901,859 |
| observer-2 | 941 / 1109 | 4.79 / 5.49 | 173 / 151 | 8,980,010 / 7,943,716 |
| observer-3 | 1225 / 1396 | 6.09 / 6.58 | 111 / 112 | 7,979,106 / 7,681,948 |

## What this shows

- **Warming at year 300 rises by 0.4-0.9 °C** (5.5-6.9 °C, against 4.7-6.3 before), and 3 °C comes up to 22 years
  sooner. This is the direction the double-count finding predicted: the old term removed too much at high CO2.
- **The decay term is still large at year 300** (2.1-3.1 ppm/yr against emissions of 2.6-4.5), because the excess is
  800-1200 ppm. That is the slow mode acting on a large excess, not a second count of the fast sinks.
- **Population at year 300 is lower in all 6 worlds** (-2.5 % to -25 %; realistic-2 has the largest fall). All 6 are still
  above their year-1 size except realistic-3 (6,947,062 against 6,970,231 at year 1, -0.3 %).
- **Not checked:** how real sinks behave at 1100-1500 ppm (Joos et al. fit pulses up to 5000 GtC but this model uses only
  the slow mode). The 300-year numbers are scenario output, not validated projections.
