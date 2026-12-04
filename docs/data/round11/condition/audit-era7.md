# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | not evaluable (n = 0 rushed collapses of 1108; rushed building-years 0, unrushed 3822605) | not evaluable |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.548 (n=6) vs democratic 0.257 (n=5306) | PASS |
| B3 | at least one city failure or transfer across the worlds | 1 failures, 36 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.02 % (per world: 0.56, 1.02, 0.75, 0.53, 0.42, 0.85 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.585, 0.603, 0.542, 0.662, 0.596, 0.541 (settlements 19, 23, 21, 38, 19, 12) | PASS |

## Collapses per century

- all: 123.11 (1108 in 900 world-years)
- rushed: 0.00
- not rushed: 123.11

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 20340 | 0.00 % |
| democracy | 12405 | 0.00 % |
| theocracy | 6438 | 0.00 % |
| federation | 3272 | 0.00 % |
| oligarchy | 3020 | 0.00 % |
| monarchy | 3003 | 0.00 % |
| city_state | 306 | 0.00 % |
| tribe | 66 | 0.00 % |
| chiefdom | 53 | 0.00 % |
| junta | 13 | 0.00 % |
| dictatorship | 10 | 0.00 % |
| band | 4 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 48930; at propensity x pressure >= 1: 0 (0.00 %)
- standing building-years: rushed 0, unrushed 3822605; rushed share 0.00 %
- collapses per 1,000 building-years: rushed n/a, unrushed 0.290, ratio n/a
- repairs completed: 83540
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.00 %
  - y100: 0.00 %
  - y150: 0.00 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.733 |
| 100 | 0.604 |
| 150 | 0.594 |

## Transfers and city failures (propensity before and after)

Transfers 36; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 108 | 33 | 2 | 3 | Ceded in the peace of The Goutiakrum Border War | 0.549 | 0.549 | no |
| 1 | 89 | 26 | 8 | 9 | Secession | 0.168 | 0.175 | no |
| 1 | 90 | 26 | 9 | 8 | Annexation after defeat | 0.175 | 0.165 | no |
| 1 | 95 | 26 | 8 | 10 | Secession | 0.161 | 0.160 | no |
| 2 | 8 | 28 | 5 | 4 | Ceded in the peace of The Byjeird Border War | 0.494 | 0.370 | no |
| 2 | 17 | 27 | 8 | 1 | Ceded in the peace of The Phausvai Border War | 0.399 | 0.461 | no |
| 2 | 39 | 59 | 5 | 4 | Ceded in the peace of The Tritleith Resource War | 0.284 | 0.267 | no |
| 2 | 45 | 59 | 4 | 9 | Secession | 0.251 | 0.355 | no |
| 2 | 46 | 59 | 9 | 4 | Annexation after defeat | 0.355 | 0.243 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.514 | 0.503 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.503 | 0.505 | no |
| 3 | 26 | 41 | 4 | 10 | Secession | 0.453 | 0.447 | no |
| 3 | 40 | 34 | 3 | 4 | Ceded in the peace of The Broudal Border War | 0.368 | 0.358 | no |
| 3 | 40 | 35 | 3 | 4 | Ceded in the peace of The Broudal Border War | 0.368 | 0.358 | no |
| 3 | 45 | 34 | 4 | 11 | Joined the secession | 0.340 | 0.329 | no |
| 3 | 45 | 35 | 4 | 11 | Secession | 0.340 | 0.329 | no |
| 3 | 63 | 46 | 4 | 12 | Secession | 0.247 | 0.242 | no |
| 3 | 70 | 55 | 4 | 13 | Secession | 0.220 | 0.217 | no |
| 3 | 71 | 57 | 4 | 14 | Secession | 0.217 | 0.217 | no |
| 3 | 72 | 57 | 14 | 4 | Annexation after defeat | 0.217 | 0.210 | no |
| 3 | 76 | 57 | 4 | 15 | Secession | 0.202 | 0.201 | no |
| 3 | 77 | 48 | 4 | 16 | Secession | 0.199 | 0.198 | no |
| 3 | 77 | 57 | 15 | 4 | Annexation after defeat | 0.201 | 0.196 | no |
| 3 | 82 | 64 | 4 | 17 | Secession | 0.187 | 0.188 | no |
| 3 | 83 | 64 | 17 | 4 | Annexation after defeat | 0.188 | 0.183 | no |
| 3 | 88 | 64 | 4 | 18 | Secession | 0.176 | 0.175 | no |
| 3 | 107 | 67 | 4 | 19 | Secession | 0.165 | 0.163 | no |
| 3 | 110 | 57 | 4 | 20 | Secession | 0.164 | 0.163 | no |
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
