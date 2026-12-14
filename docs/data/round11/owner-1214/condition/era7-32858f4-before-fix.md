# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 2.41 (rushed 0.794 vs unrushed 0.329 per 1,000 building-years; collapses 16 rushed of 1272; rushed building-years 20140, unrushed 3817195) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged) | authoritarian 0.800 (n=6) vs democratic 0.823 (n=5025) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 0 failures, 39 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.50 % (per world: 0.48, 0.37, 0.86, 1.50, 1.16, 1.08 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.635, 0.530, 0.738, 0.615, 0.540, 0.450 (settlements 21, 11, 8, 29, 20, 12) | FAIL |

## Collapses per century

- all: 141.33 (1272 in 900 world-years)
- rushed: 1.78
- not rushed: 139.56

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 21633 | 1.04 % |
| democracy | 11053 | 0.09 % |
| theocracy | 6572 | 0.39 % |
| federation | 3286 | 0.88 % |
| oligarchy | 3022 | 0.49 % |
| monarchy | 2972 | 0.02 % |
| city_state | 390 | 0.62 % |
| empire | 106 | 0.00 % |
| tribe | 78 | 0.00 % |
| junta | 13 | 0.00 % |
| dictatorship | 10 | 0.00 % |
| band | 7 | 0.83 % |
| chiefdom | 5 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 6
- planning checks (settlement-years, sampled at year end): 49147; at propensity x pressure >= 1: 2191 (4.46 %)
- standing building-years: rushed 20140, unrushed 3817195; rushed share 0.52 %
- collapses per 1,000 building-years: rushed 0.794, unrushed 0.329, ratio 2.41
- repairs completed: 85886
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.29 %
  - y100: 0.68 %
  - y150: 0.97 %

## B5 diagnostic: funded settlements at the horizon

A building needs a repair about every 32 years at the default wear; a city repairs one building at a time.

| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |
|---|---|---|---|---|---|---|
| 0 | 0.635 | 21 | 75, 189 | 47 of 1730 (2.72 %) | 3 / 2 / 16 | 220 |
| 1 | 0.530 | 11 | 20, 131 | 41 of 505 (8.12 %) | 1 / 4 / 6 | 20 |
| 2 | 0.738 | 8 | 76, 102 | 0 of 483 (0.00 %) | 0 / 0 / 8 | 222 |
| 3 | 0.615 | 29 | 60, 236 | 221 of 2261 (9.77 %) | 4 / 3 / 22 | 113 |
| 4 | 0.540 | 20 | 77, 194 | 217 of 1607 (13.50 %) | 2 / 4 / 14 | 238 |
| 5 | 0.450 | 12 | 96, 235 | 350 of 1228 (28.50 %) | 0 / 1 / 11 | 256 |

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.729 |
| 100 | 0.602 |
| 150 | 0.603 |

## Transfers and city failures (propensity before and after)

Transfers 39; propensity crosses 1 in 12.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 31 | 33 | 2 | 3 | Ceded in the peace of The Themor Border War | 1.040 | 1.040 | no |
| 0 | 35 | 33 | 3 | 9 | Secession | 1.040 | 0.800 | yes |
| 0 | 77 | 45 | 5 | 3 | Ceded in the peace of The Raevruk Border War | 0.800 | 1.040 | yes |
| 0 | 79 | 45 | 3 | 10 | Secession | 1.040 | 0.800 | yes |
| 0 | 95 | 44 | 4 | 3 | Ceded in the peace of The Tuikphia War of Revenge | 0.800 | 1.040 | yes |
| 0 | 139 | 54 | 8 | 1 | Ceded in the peace of The Drebroax Border War | 0.800 | 0.800 | no |
| 0 | 145 | 54 | 1 | 11 | Secession | 0.800 | 0.800 | no |
| 1 | 38 | 20 | 6 | 2 | Ceded in the peace of The Glarnleiss Resource War | 0.560 | 0.560 | no |
| 1 | 42 | 20 | 2 | 9 | Secession | 0.560 | 0.800 | no |
| 1 | 63 | 20 | 9 | 6 | Annexation after defeat | 0.800 | 0.560 | no |
| 2 | 49 | 48 | 3 | 5 | Ceded in the peace of The Cherheim War of Revenge | 0.800 | 0.800 | no |
| 2 | 51 | 11 | 3 | 5 | Ceded in the peace of The Druivruix War of Revenge | 0.800 | 0.800 | no |
| 2 | 54 | 48 | 5 | 9 | Secession | 0.800 | 0.800 | no |
| 2 | 55 | 48 | 9 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 2 | 63 | 25 | 7 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 2 | 63 | 48 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 2 | 126 | 14 | 4 | 5 | Ceded in the peace of The Dradrern Border War | 0.560 | 0.800 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.800 | 0.800 | no |
| 3 | 24 | 41 | 4 | 10 | Secession | 0.800 | 0.800 | no |
| 3 | 66 | 48 | 4 | 11 | Secession | 0.800 | 0.800 | no |
| 3 | 70 | 46 | 4 | 12 | Secession | 0.800 | 0.800 | no |
| 3 | 73 | 41 | 10 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 3 | 78 | 41 | 5 | 13 | Secession | 0.800 | 0.800 | no |
| 3 | 80 | 21 | 6 | 7 | Ceded in the peace of The Cuipael War of Revenge | 0.800 | 1.040 | yes |
| 3 | 81 | 55 | 4 | 14 | Secession | 0.800 | 0.800 | no |
| 3 | 83 | 57 | 4 | 15 | Secession | 0.800 | 0.800 | no |
| 3 | 84 | 55 | 14 | 15 | Annexation after defeat | 0.800 | 0.800 | no |
| 3 | 126 | 48 | 11 | 6 | Annexation after defeat | 1.040 | 0.800 | yes |
| 3 | 129 | 41 | 13 | 15 | Annexation after defeat | 0.800 | 1.040 | yes |
| 4 | 26 | 31 | 8 | 3 | Annexation after defeat | 0.800 | 0.560 | no |
| 4 | 27 | 31 | 3 | 9 | Secession | 0.560 | 0.800 | no |
| 4 | 28 | 6 | 1 | 4 | Ceded in the peace of The Heishiong War of Revenge | 1.040 | 0.800 | yes |
| 4 | 47 | 31 | 9 | 6 | Annexation after defeat | 0.800 | 1.040 | yes |
| 4 | 47 | 35 | 1 | 2 | Ceded in the peace of The Grophaus War of Revenge | 1.040 | 0.560 | yes |
| 4 | 54 | 5 | 1 | 5 | Ceded in the peace of The Tlyfaush Border War | 1.040 | 0.800 | yes |
| 4 | 57 | 5 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 4 | 79 | 5 | 10 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 4 | 94 | 42 | 3 | 2 | Ceded in the peace of The Foshvaubia War of Revenge | 0.560 | 1.040 | yes |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
