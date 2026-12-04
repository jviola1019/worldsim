# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | n/a (no rushed or no unrushed building-years, or no collapses) | FAIL |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.548 (n=6) vs democratic 0.264 (n=5189) | PASS |
| B3 | at least one city failure or transfer across the worlds | 1 failures, 25 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 4.30 % (per world: 1.55, 4.30, 2.79, 1.58, 3.35, 1.08 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.555, 0.516, 0.513, 0.448, 0.448, 0.534 (settlements 19, 10, 18, 30, 29, 13) | FAIL |

## Collapses per century

- all: 226.00 (2034 in 900 world-years)
- rushed: 0.00
- not rushed: 226.00

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 19908 | 0.00 % |
| democracy | 12263 | 0.00 % |
| theocracy | 6877 | 0.00 % |
| federation | 3096 | 0.00 % |
| oligarchy | 3016 | 0.00 % |
| monarchy | 3003 | 0.00 % |
| city_state | 281 | 0.00 % |
| tribe | 84 | 0.00 % |
| junta | 13 | 0.00 % |
| dictatorship | 10 | 0.00 % |
| band | 4 | 0.00 % |
| chiefdom | 2 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 48557; at propensity x pressure >= 1: 0 (0.00 %)
- standing building-years: rushed 0, unrushed 3805846; rushed share 0.00 %
- collapses per 1,000 building-years: rushed n/a, unrushed 0.534, ratio n/a
- repairs completed: 74743
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.00 %
  - y100: 0.00 %
  - y150: 0.00 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.729 |
| 100 | 0.589 |
| 150 | 0.520 |

## Transfers and city failures (propensity before and after)

Transfers 25; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 1 | 102 | 65 | 5 | 9 | Secession | 0.518 | 0.392 | no |
| 1 | 104 | 65 | 9 | 5 | Annexation after defeat | 0.386 | 0.519 | no |
| 1 | 145 | 65 | 5 | 10 | Secession | 0.500 | 0.384 | no |
| 1 | 146 | 66 | 1 | 11 | Secession | 0.129 | 0.135 | no |
| 1 | 147 | 65 | 10 | 5 | Annexation after defeat | 0.377 | 0.500 | no |
| 1 | 147 | 66 | 11 | 1 | Annexation after defeat | 0.135 | 0.133 | no |
| 2 | 8 | 28 | 5 | 4 | Ceded in the peace of The Byjeird Border War | 0.494 | 0.370 | no |
| 2 | 17 | 27 | 8 | 1 | Ceded in the peace of The Phausvai Border War | 0.399 | 0.461 | no |
| 2 | 54 | 35 | 3 | 6 | Ceded in the peace of The Noathmaiz Border War | 0.193 | 0.316 | no |
| 2 | 57 | 35 | 6 | 9 | Secession | 0.314 | 0.314 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.514 | 0.503 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.503 | 0.505 | no |
| 3 | 26 | 41 | 4 | 10 | Secession | 0.453 | 0.447 | no |
| 3 | 40 | 19 | 5 | 6 | Ceded in the peace of The Draiwourd Border War | 0.224 | 0.336 | no |
| 3 | 69 | 46 | 4 | 11 | Secession | 0.220 | 0.217 | no |
| 3 | 78 | 48 | 4 | 12 | Secession | 0.193 | 0.187 | no |
| 3 | 88 | 58 | 4 | 13 | Secession | 0.171 | 0.170 | no |
| 3 | 101 | 41 | 10 | 5 | Annexation after defeat | 0.573 | 0.127 | no |
| 3 | 104 | 65 | 4 | 14 | Secession | 0.155 | 0.160 | no |
| 3 | 105 | 41 | 5 | 15 | Secession | 0.125 | 0.127 | no |
| 4 | 33 | 15 | 3 | 8 | Ceded in the peace of The Tlestovrond Resource War | 0.235 | 0.356 | no |
| 4 | 55 | 15 | 8 | 3 | Annexation after defeat | 0.248 | 0.278 | no |
| 4 | 55 | 31 | 8 | 3 | Annexation after defeat | 0.248 | 0.278 | no |
| 4 | 108 | 49 | 1 | 9 | Secession | 0.206 | 0.208 | no |
| 5 | 95 | 42 | 1 | 9 | Secession | 0.147 | 0.205 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 117 | 26 | 8 | (none logged) |
