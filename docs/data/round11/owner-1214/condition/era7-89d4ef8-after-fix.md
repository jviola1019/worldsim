# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 2.33 (rushed 0.469 vs unrushed 0.201 per 1,000 building-years; collapses 10 rushed of 779; rushed building-years 21335, unrushed 3821305) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged) | authoritarian 0.800 (n=6) vs democratic 0.832 (n=5035) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 1 failures, 45 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 0.95 % (per world: 0.24, 0.48, 0.54, 0.60, 0.95, 0.05 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.591, 0.565, 0.679, 0.608, 0.607, 0.567 (settlements 21, 10, 32, 26, 27, 7) | PASS |

## Collapses per century

- all: 86.56 (779 in 900 world-years)
- rushed: 1.11
- not rushed: 85.44

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 21038 | 1.19 % |
| democracy | 11108 | 0.30 % |
| theocracy | 6868 | 0.36 % |
| federation | 3782 | 0.56 % |
| oligarchy | 3022 | 0.49 % |
| monarchy | 2972 | 0.02 % |
| city_state | 408 | 1.31 % |
| empire | 106 | 0.00 % |
| tribe | 94 | 2.27 % |
| junta | 13 | 0.00 % |
| band | 11 | 1.93 % |
| dictatorship | 10 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 6
- planning checks (settlement-years, sampled at year end): 49432; at propensity x pressure >= 1: 2017 (4.08 %)
- standing building-years: rushed 21335, unrushed 3821305; rushed share 0.56 %
- collapses per 1,000 building-years: rushed 0.469, unrushed 0.201, ratio 2.33
- repairs completed: 88769
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.29 %
  - y100: 0.75 %
  - y150: 0.79 %

## B5 diagnostic: funded settlements at the horizon

A building needs a repair about every 32 years at the default wear; a city repairs one building at a time.

| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |
|---|---|---|---|---|---|---|
| 0 | 0.591 | 21 | 72, 190 | 134 of 1707 (7.85 %) | 1 / 4 / 16 | 183 |
| 1 | 0.565 | 10 | 15, 136 | 41 of 382 (10.73 %) | 3 / 2 / 5 | 21 |
| 2 | 0.679 | 32 | 47, 205 | 76 of 1785 (4.26 %) | 3 / 7 / 22 | 101 |
| 3 | 0.608 | 26 | 80, 230 | 66 of 2204 (2.99 %) | 0 / 3 / 23 | 180 |
| 4 | 0.607 | 27 | 78, 191 | 140 of 2281 (6.14 %) | 2 / 5 / 20 | 241 |
| 5 | 0.567 | 7 | 107, 232 | 28 of 986 (2.84 %) | 0 / 1 / 6 | 301 |

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.734 |
| 100 | 0.612 |
| 150 | 0.629 |

## Transfers and city failures (propensity before and after)

Transfers 45; propensity crosses 1 in 11.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 31 | 33 | 2 | 3 | Ceded in the peace of The Themor Border War | 1.040 | 1.040 | no |
| 0 | 35 | 33 | 3 | 9 | Secession | 1.040 | 0.800 | yes |
| 1 | 38 | 20 | 6 | 2 | Ceded in the peace of The Glarnleiss Resource War | 0.560 | 0.560 | no |
| 1 | 42 | 20 | 2 | 9 | Secession | 0.560 | 0.800 | no |
| 1 | 69 | 23 | 7 | 2 | Ceded in the peace of The Trogleim Border War | 0.800 | 0.560 | no |
| 1 | 85 | 20 | 9 | 6 | Annexation after defeat | 1.040 | 1.040 | no |
| 1 | 147 | 64 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 2 | 49 | 48 | 3 | 5 | Ceded in the peace of The Cherheim War of Revenge | 0.800 | 0.800 | no |
| 2 | 51 | 11 | 3 | 5 | Ceded in the peace of The Druivruix War of Revenge | 0.800 | 0.800 | no |
| 2 | 60 | 25 | 7 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 2 | 66 | 48 | 5 | 9 | Secession | 0.800 | 0.800 | no |
| 2 | 67 | 48 | 9 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 2 | 70 | 39 | 3 | 5 | Ceded in the peace of The Tretrosh War of Revenge | 0.800 | 0.800 | no |
| 2 | 75 | 39 | 5 | 10 | Joined the secession | 0.800 | 0.800 | no |
| 2 | 75 | 48 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.800 | 0.800 | no |
| 3 | 24 | 41 | 4 | 10 | Secession | 0.800 | 0.800 | no |
| 3 | 57 | 46 | 4 | 11 | Secession | 0.800 | 0.800 | no |
| 3 | 72 | 57 | 4 | 12 | Secession | 0.800 | 0.800 | no |
| 3 | 77 | 57 | 12 | 4 | Annexation after defeat | 0.800 | 0.800 | no |
| 3 | 85 | 41 | 10 | 6 | Annexation after defeat | 1.040 | 0.800 | yes |
| 3 | 87 | 57 | 4 | 13 | Secession | 0.800 | 0.800 | no |
| 3 | 90 | 63 | 4 | 14 | Secession | 0.800 | 0.800 | no |
| 3 | 103 | 55 | 4 | 15 | Secession | 0.800 | 0.800 | no |
| 3 | 106 | 57 | 13 | 11 | Annexation after defeat | 0.800 | 0.800 | no |
| 3 | 139 | 62 | 4 | 16 | Secession | 0.800 | 0.800 | no |
| 3 | 143 | 48 | 4 | 17 | Secession | 0.800 | 0.800 | no |
| 4 | 26 | 31 | 8 | 3 | Annexation after defeat | 0.800 | 0.560 | no |
| 4 | 27 | 31 | 3 | 9 | Secession | 0.560 | 0.800 | no |
| 4 | 28 | 6 | 1 | 4 | Ceded in the peace of The Heishiong War of Revenge | 1.040 | 0.800 | yes |
| 4 | 51 | 31 | 9 | 3 | Annexation after defeat | 0.800 | 0.560 | no |
| 4 | 55 | 32 | 2 | 1 | Ceded in the peace of The Basadun War of Revenge | 1.040 | 1.040 | no |
| 4 | 58 | 32 | 1 | 10 | Secession | 1.040 | 0.800 | yes |
| 4 | 60 | 3 | 1 | 2 | Ceded in the peace of The Staseesh War of Revenge | 1.040 | 1.040 | no |
| 4 | 60 | 33 | 1 | 2 | Ceded in the peace of The Staseesh War of Revenge | 1.040 | 1.040 | no |
| 4 | 60 | 43 | 1 | 2 | Ceded in the peace of The Staseesh War of Revenge | 1.040 | 1.040 | no |
| 4 | 63 | 3 | 2 | 11 | Secession | 1.040 | 0.800 | yes |
| 4 | 64 | 3 | 11 | 2 | Annexation after defeat | 0.800 | 1.040 | yes |
| 4 | 66 | 43 | 2 | 12 | Secession | 1.040 | 0.800 | yes |
| 4 | 68 | 3 | 2 | 13 | Secession | 1.040 | 0.800 | yes |
| 4 | 70 | 3 | 13 | 2 | Annexation after defeat | 0.800 | 1.040 | yes |
| 4 | 76 | 3 | 2 | 14 | Secession | 1.040 | 0.800 | yes |
| 4 | 77 | 3 | 14 | 2 | Annexation after defeat | 0.800 | 1.040 | yes |
| 4 | 147 | 43 | 12 | 1 | Annexation after defeat | 0.800 | 0.800 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 133 | 42 | 4 | (none logged) |
