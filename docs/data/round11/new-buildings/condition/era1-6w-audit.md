# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 1.71 (rushed 0.199 vs unrushed 0.117 per 1,000 building-years; collapses 1 rushed of 28; rushed building-years 5023, unrushed 231263) | FAIL |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged) | not evaluable (n = 0 authoritarian, n = 0 democratic) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 9 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.33 % (per world: 0.00, 0.00, 0.00, 0.00, 0.00, 1.33 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.711, 0.752, 0.718, 0.798, 0.734, 0.715 (settlements 28, 28, 32, 20, 30, 28) | PASS |

## Collapses per century

- all: 1.56 (28 in 1800 world-years)
- rushed: 0.06
- not rushed: 1.50

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 21126 | 4.06 % |
| chiefdom | 7939 | 1.01 % |
| oligarchy | 3050 | 0.07 % |
| monarchy | 2438 | 0.03 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 34559; at propensity x pressure >= 1: 825 (2.39 %)
- standing building-years: rushed 5023, unrushed 231263; rushed share 2.13 %
- collapses per 1,000 building-years: rushed 0.199, unrushed 0.117, ratio 1.71
- repairs completed: 3747
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 14.95 %
  - y100: 18.88 %
  - y150: 7.34 %
  - y200: 3.28 %
  - y250: 0.99 %
  - y300: 0.35 %

## B5 diagnostic: funded settlements at the horizon

A building needs a repair about every 32 years at the default wear; a city repairs one building at a time.

| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |
|---|---|---|---|---|---|---|
| 0 | 0.711 | 28 | 9, 78 | 39 of 394 (9.90 %) | 0 / 3 / 25 | 7 |
| 1 | 0.752 | 28 | 11, 78 | 17 of 525 (3.24 %) | 0 / 3 / 25 | 11 |
| 2 | 0.718 | 32 | 9, 57 | 32 of 406 (7.88 %) | 0 / 3 / 29 | 8 |
| 3 | 0.798 | 20 | 12, 135 | 1 of 460 (0.22 %) | 0 / 5 / 15 | 13 |
| 4 | 0.734 | 30 | 9, 55 | 2 of 406 (0.49 %) | 1 / 5 / 24 | 9 |
| 5 | 0.715 | 28 | 11, 81 | 6 of 458 (1.31 %) | 0 / 4 / 24 | 8 |

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.719 |
| 100 | 0.757 |
| 150 | 0.754 |
| 200 | 0.758 |
| 250 | 0.731 |
| 300 | 0.736 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 0 | 172 | 13 | 5 | (none logged) |
| 0 | 177 | 9 | 5 | (none logged) |
| 1 | 247 | 10 | 4 | (none logged) |
| 2 | 194 | 8 | 3 | (none logged) |
| 2 | 216 | 14 | 4 | (none logged) |
| 2 | 287 | 11 | 2 | (none logged) |
| 3 | 234 | 11 | 4 | (none logged) |
| 4 | 240 | 8 | 2 | (none logged) |
| 5 | 197 | 11 | 4 | (none logged) |
