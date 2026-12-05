# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | not evaluable (n = 0 rushed collapses of 1081; rushed building-years 795, unrushed 3819038) | not evaluable |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.548 (n=6) vs democratic 0.256 (n=5315) | PASS |
| B3 | at least one city failure or transfer across the worlds | 1 failures, 31 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.02 % (per world: 0.56, 1.02, 0.82, 0.91, 0.42, 0.85 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.585, 0.603, 0.749, 0.605, 0.596, 0.541 (settlements 19, 23, 1, 39, 19, 12) | PASS |

## Collapses per century

- all: 120.11 (1081 in 900 world-years)
- rushed: 0.00
- not rushed: 120.11

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 20049 | 0.01 % |
| democracy | 12342 | 0.00 % |
| theocracy | 6462 | 0.07 % |
| federation | 3447 | 0.01 % |
| oligarchy | 3020 | 0.00 % |
| monarchy | 3003 | 0.00 % |
| city_state | 242 | 0.00 % |
| tribe | 87 | 0.00 % |
| chiefdom | 48 | 0.00 % |
| junta | 13 | 0.00 % |
| dictatorship | 10 | 0.00 % |
| band | 4 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 48727; at propensity x pressure >= 1: 9 (0.02 %)
- standing building-years: rushed 795, unrushed 3819038; rushed share 0.02 %
- collapses per 1,000 building-years: rushed 0.000, unrushed 0.283, ratio 0.00
- repairs completed: 83764
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.01 %
  - y100: 0.03 %
  - y150: 0.02 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.735 |
| 100 | 0.604 |
| 150 | 0.597 |

## Transfers and city failures (propensity before and after)

Transfers 31; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 108 | 33 | 2 | 3 | Ceded in the peace of The Goutiakrum Border War | 0.549 | 0.549 | no |
| 1 | 89 | 26 | 8 | 9 | Secession | 0.168 | 0.175 | no |
| 1 | 90 | 26 | 9 | 8 | Annexation after defeat | 0.175 | 0.165 | no |
| 1 | 95 | 26 | 8 | 10 | Secession | 0.161 | 0.160 | no |
| 2 | 8 | 28 | 5 | 4 | Ceded in the peace of The Byjeird Border War | 0.494 | 0.370 | no |
| 2 | 17 | 27 | 8 | 1 | Ceded in the peace of The Phausvai Border War | 0.399 | 0.461 | no |
| 2 | 44 | 25 | 7 | 6 | Annexation after defeat | 0.208 | 0.323 | no |
| 2 | 48 | 25 | 6 | 9 | Secession | 0.322 | 0.321 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.514 | 0.503 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.503 | 0.505 | no |
| 3 | 26 | 41 | 4 | 10 | Secession | 0.453 | 0.447 | no |
| 3 | 40 | 34 | 3 | 4 | Ceded in the peace of The Broudal Border War | 0.368 | 0.358 | no |
| 3 | 40 | 35 | 3 | 4 | Ceded in the peace of The Broudal Border War | 0.368 | 0.358 | no |
| 3 | 45 | 34 | 4 | 11 | Joined the secession | 0.340 | 0.329 | no |
| 3 | 45 | 35 | 4 | 11 | Secession | 0.340 | 0.329 | no |
| 3 | 66 | 48 | 4 | 12 | Secession | 0.241 | 0.230 | no |
| 3 | 81 | 57 | 4 | 13 | Secession | 0.193 | 0.191 | no |
| 3 | 82 | 64 | 4 | 14 | Secession | 0.191 | 0.187 | no |
| 3 | 85 | 58 | 4 | 15 | Secession | 0.185 | 0.189 | no |
| 3 | 86 | 46 | 4 | 16 | Secession | 0.183 | 0.182 | no |
| 3 | 106 | 48 | 12 | 13 | Annexation after defeat | 0.260 | 0.245 | no |
| 3 | 106 | 55 | 4 | 17 | Secession | 0.162 | 0.167 | no |
| 3 | 141 | 63 | 4 | 18 | Secession | 0.142 | 0.149 | no |
| 4 | 33 | 15 | 3 | 8 | Ceded in the peace of The Tlestovrond Resource War | 0.235 | 0.356 | no |
| 4 | 40 | 20 | 4 | 1 | Ceded in the peace of The Krebeidean Border War | 0.309 | 0.365 | no |
| 4 | 40 | 39 | 4 | 1 | Ceded in the peace of The Krebeidean Border War | 0.309 | 0.365 | no |
| 4 | 44 | 20 | 1 | 9 | Secession | 0.343 | 0.333 | no |
| 4 | 56 | 20 | 9 | 4 | Annexation after defeat | 0.325 | 0.255 | no |
| 4 | 89 | 26 | 6 | 4 | Annexation after defeat | 0.507 | 0.187 | no |
| 4 | 89 | 27 | 6 | 4 | Annexation after defeat | 0.507 | 0.187 | no |
| 5 | 133 | 48 | 4 | 9 | Secession | 0.170 | 0.166 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 146 | 26 | 10 | (none logged) |
