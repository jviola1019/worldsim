# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 7.73 (rushed 4.248 vs unrushed 0.549 per 1,000 building-years; collapses 96 rushed of 2186; rushed building-years 22601, unrushed 3803567) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.547 (n=6) vs democratic 0.268 (n=5370) | PASS |
| B3 | at least one city failure or transfer across the worlds | 0 failures, 55 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 3.56 % (per world: 1.43, 3.56, 2.93, 1.39, 1.60, 2.23 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.620, 0.554, 0.523, 0.590, 0.500, 0.472 (settlements 20, 22, 4, 31, 17, 12) | FAIL |

## Collapses per century

- all: 242.89 (2186 in 900 world-years)
- rushed: 10.67
- not rushed: 232.22

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 22175 | 0.86 % |
| democracy | 12236 | 0.41 % |
| theocracy | 6866 | 1.23 % |
| monarchy | 3288 | 1.48 % |
| oligarchy | 2990 | 1.53 % |
| federation | 2172 | 0.09 % |
| city_state | 385 | 0.12 % |
| empire | 254 | 0.19 % |
| tribe | 43 | 0.00 % |
| junta | 13 | 0.48 % |
| band | 11 | 0.15 % |
| dictatorship | 9 | 0.82 % |

## B1 diagnostics (all worlds)

- rush_start events: 9
- planning checks (settlement-years, sampled at year end): 50442; at propensity x pressure >= 1: 3325 (6.59 %)
- standing building-years: rushed 22601, unrushed 3803567; rushed share 0.59 %
- collapses per 1,000 building-years: rushed 4.248, unrushed 0.549, ratio 7.73
- repairs completed: 75728
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.69 %
  - y100: 0.46 %
  - y150: 0.27 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.719 |
| 100 | 0.587 |
| 150 | 0.537 |

## Transfers and city failures (propensity before and after)

Transfers 55; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 48 | 27 | 7 | 3 | Ceded in the peace of The Goulaesh Border War | 0.446 | 0.537 | no |
| 0 | 53 | 29 | 7 | 3 | Ceded in the peace of The Raefaekraek Border War | 0.430 | 0.546 | no |
| 0 | 53 | 31 | 7 | 3 | Ceded in the peace of The Raefaekraek Border War | 0.430 | 0.546 | no |
| 0 | 53 | 54 | 7 | 3 | Ceded in the peace of The Raefaekraek Border War | 0.430 | 0.546 | no |
| 0 | 98 | 51 | 8 | 9 | Secession | 0.111 | 0.107 | no |
| 0 | 110 | 27 | 3 | 7 | Ceded in the peace of The Tukfiatiak Border War | 0.530 | 0.235 | no |
| 1 | 32 | 2 | 1 | 9 | Secession | 0.317 | 0.486 | no |
| 1 | 36 | 2 | 9 | 8 | Annexation after defeat | 0.457 | 0.297 | no |
| 1 | 108 | 61 | 1 | 10 | Secession | 0.137 | 0.136 | no |
| 1 | 110 | 61 | 10 | 1 | Annexation after defeat | 0.136 | 0.135 | no |
| 1 | 131 | 44 | 8 | 11 | Secession | 0.096 | 0.094 | no |
| 1 | 133 | 61 | 1 | 12 | Secession | 0.118 | 0.123 | no |
| 1 | 134 | 33 | 7 | 13 | Secession | 0.138 | 0.137 | no |
| 1 | 150 | 44 | 11 | 5 | Annexation after defeat | 0.134 | 0.513 | no |
| 2 | 23 | 43 | 3 | 6 | Ceded in the peace of The Traenaehae Border War | 0.306 | 0.410 | no |
| 2 | 25 | 29 | 4 | 5 | Ceded in the peace of The Zirndal Border War | 0.325 | 0.346 | no |
| 2 | 31 | 43 | 6 | 9 | Secession | 0.386 | 0.382 | no |
| 2 | 49 | 36 | 6 | 3 | Ceded in the peace of The Chaegrad Border War | 0.350 | 0.230 | no |
| 2 | 49 | 56 | 6 | 3 | Ceded in the peace of The Chaegrad Border War | 0.350 | 0.230 | no |
| 2 | 50 | 26 | 8 | 1 | Annexation after defeat | 0.283 | 0.314 | no |
| 2 | 50 | 27 | 8 | 1 | Annexation after defeat | 0.283 | 0.314 | no |
| 2 | 51 | 27 | 1 | 10 | Secession | 0.314 | 0.313 | no |
| 2 | 53 | 36 | 3 | 11 | Joined the secession | 0.224 | 0.222 | no |
| 2 | 53 | 56 | 3 | 11 | Secession | 0.224 | 0.222 | no |
| 2 | 54 | 43 | 9 | 3 | Annexation after defeat | 0.374 | 0.221 | no |
| 2 | 65 | 25 | 7 | 6 | Annexation after defeat | 0.136 | 0.324 | no |
| 2 | 68 | 57 | 4 | 2 | Ceded in the peace of The Baebaor War of Revenge | 0.401 | 0.470 | no |
| 2 | 77 | 37 | 4 | 2 | Ceded in the peace of The Zoastail War of Revenge | 0.410 | 0.467 | no |
| 2 | 94 | 28 | 4 | 2 | Ceded in the peace of The Bashadoa War of Revenge | 0.412 | 0.479 | no |
| 2 | 122 | 64 | 1 | 12 | Secession | 0.223 | 0.222 | no |
| 2 | 124 | 29 | 5 | 4 | Ceded in the peace of The Zheibesh Border War | 0.152 | 0.416 | no |
| 3 | 61 | 56 | 1 | 4 | Ceded in the peace of The Kistir Border War | 0.195 | 0.250 | no |
| 3 | 64 | 60 | 5 | 9 | Secession | 0.166 | 0.173 | no |
| 3 | 89 | 51 | 5 | 11 | Secession | 0.149 | 0.147 | no |
| 3 | 89 | 57 | 4 | 10 | Secession | 0.177 | 0.177 | no |
| 3 | 145 | 36 | 4 | 12 | Secession | 0.154 | 0.158 | no |
| 4 | 50 | 39 | 2 | 1 | Ceded in the peace of The Hasteik Border War | 0.457 | 0.573 | no |
| 4 | 50 | 45 | 2 | 1 | Ceded in the peace of The Hasteik Border War | 0.457 | 0.573 | no |
| 4 | 51 | 39 | 1 | 9 | Secession | 0.573 | 0.443 | no |
| 4 | 52 | 39 | 9 | 1 | Annexation after defeat | 0.443 | 0.580 | no |
| 4 | 53 | 39 | 1 | 10 | Secession | 0.580 | 0.449 | no |
| 4 | 54 | 45 | 1 | 11 | Secession | 0.583 | 0.438 | no |
| 4 | 55 | 45 | 11 | 1 | Annexation after defeat | 0.438 | 0.590 | no |
| 4 | 71 | 33 | 1 | 5 | Ceded in the peace of The Doakchax Border War | 0.592 | 0.240 | no |
| 4 | 71 | 34 | 1 | 5 | Ceded in the peace of The Doakchax Border War | 0.592 | 0.240 | no |
| 4 | 71 | 45 | 1 | 5 | Ceded in the peace of The Doakchax Border War | 0.592 | 0.240 | no |
| 4 | 72 | 33 | 5 | 12 | Secession | 0.240 | 0.170 | no |
| 4 | 72 | 34 | 5 | 12 | Joined the secession | 0.240 | 0.170 | no |
| 4 | 77 | 38 | 1 | 13 | Secession | 0.581 | 0.448 | no |
| 4 | 95 | 50 | 1 | 14 | Secession | 0.561 | 0.429 | no |
| 4 | 96 | 50 | 14 | 1 | Annexation after defeat | 0.429 | 0.562 | no |
| 4 | 97 | 50 | 1 | 15 | Secession | 0.562 | 0.429 | no |
| 4 | 106 | 38 | 13 | 12 | Annexation after defeat | 0.473 | 0.198 | no |
| 5 | 41 | 29 | 7 | 4 | Ceded in the peace of The Fathoas War of Revenge | 0.386 | 0.266 | no |
| 5 | 149 | 46 | 4 | 9 | Secession | 0.176 | 0.173 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
