# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 10.51 (rushed 3.460 vs unrushed 0.329 per 1,000 building-years; collapses 2 rushed of 1266; rushed building-years 578, unrushed 3837857) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.548 (n=6) vs democratic 0.269 (n=5245) | PASS |
| B3 | at least one city failure or transfer across the worlds | 2 failures, 21 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.42 % (per world: 0.83, 0.93, 0.66, 1.29, 1.42, 1.07 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.551, 0.489, 0.622, 0.573, 0.492, 0.473 (settlements 19, 11, 26, 31, 30, 12) | FAIL |

## Collapses per century

- all: 140.67 (1266 in 900 world-years)
- rushed: 0.22
- not rushed: 140.44

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 21078 | 0.00 % |
| democracy | 11665 | 0.02 % |
| theocracy | 7273 | 0.05 % |
| monarchy | 2991 | 0.00 % |
| oligarchy | 2957 | 0.00 % |
| federation | 2539 | 0.00 % |
| city_state | 278 | 0.00 % |
| tribe | 101 | 0.00 % |
| junta | 13 | 0.00 % |
| dictatorship | 10 | 0.00 % |
| band | 4 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 48909; at propensity x pressure >= 1: 12 (0.02 %)
- standing building-years: rushed 578, unrushed 3837857; rushed share 0.02 %
- collapses per 1,000 building-years: rushed 3.460, unrushed 0.329, ratio 10.51
- repairs completed: 83255
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.01 %
  - y100: 0.02 %
  - y150: 0.01 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.736 |
| 100 | 0.599 |
| 150 | 0.569 |

## Transfers and city failures (propensity before and after)

Transfers 21; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 99 | 48 | 5 | 9 | Secession | 0.159 | 0.164 | no |
| 2 | 8 | 28 | 5 | 4 | Ceded in the peace of The Byjeird Border War | 0.494 | 0.370 | no |
| 2 | 17 | 27 | 8 | 1 | Ceded in the peace of The Phausvai Border War | 0.399 | 0.461 | no |
| 2 | 44 | 26 | 8 | 6 | Annexation after defeat | 0.306 | 0.323 | no |
| 2 | 44 | 54 | 8 | 6 | Annexation after defeat | 0.306 | 0.323 | no |
| 2 | 51 | 26 | 6 | 9 | Secession | 0.312 | 0.308 | no |
| 2 | 61 | 35 | 3 | 5 | Ceded in the peace of The Dryskern War of Revenge | 0.184 | 0.209 | no |
| 2 | 96 | 26 | 9 | 1 | Annexation after defeat | 0.224 | 0.190 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.514 | 0.503 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.503 | 0.505 | no |
| 3 | 24 | 41 | 4 | 10 | Secession | 0.466 | 0.460 | no |
| 3 | 63 | 48 | 4 | 11 | Secession | 0.244 | 0.246 | no |
| 3 | 72 | 57 | 4 | 12 | Secession | 0.212 | 0.211 | no |
| 3 | 79 | 63 | 4 | 13 | Secession | 0.192 | 0.189 | no |
| 3 | 81 | 46 | 4 | 14 | Secession | 0.187 | 0.186 | no |
| 3 | 96 | 41 | 10 | 13 | Annexation after defeat | 0.636 | 0.317 | no |
| 3 | 127 | 48 | 11 | 6 | Annexation after defeat | 0.673 | 0.247 | no |
| 3 | 148 | 55 | 4 | 15 | Secession | 0.160 | 0.167 | no |
| 4 | 43 | 33 | 1 | 9 | Secession | 0.518 | 0.341 | no |
| 4 | 43 | 35 | 1 | 9 | Joined the secession | 0.518 | 0.341 | no |
| 4 | 71 | 45 | 1 | 10 | Secession | 0.508 | 0.389 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 100 | 42 | 5 | (none logged) |
| 1 | 107 | 45 | 4 | (none logged) |
