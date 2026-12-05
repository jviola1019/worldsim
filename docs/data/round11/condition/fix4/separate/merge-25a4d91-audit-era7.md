# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; owner 2026-12-03) | ratio 6.90 (rushed 3.521 vs unrushed 0.510 per 1,000 building-years; collapses 83 rushed of 2023; rushed building-years 23575, unrushed 3801366) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.547 (n=6) vs democratic 0.276 (n=5255) | PASS |
| B3 | at least one city failure or transfer across the worlds | 2 failures, 36 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 3.18 % (per world: 3.09, 2.65, 3.18, 1.66, 1.22, 2.31 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (owner 2026-12-03) | per world: 0.474, 0.495, 0.531, 0.528, 0.598, 0.542 (settlements 20, 25, 3, 30, 29, 11) | FAIL |

## Collapses per century

- all: 224.78 (2023 in 900 world-years)
- rushed: 9.22
- not rushed: 215.56

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 19766 | 0.93 % |
| democracy | 12842 | 0.55 % |
| theocracy | 6797 | 1.27 % |
| federation | 3724 | 0.30 % |
| monarchy | 3271 | 1.53 % |
| oligarchy | 2962 | 1.54 % |
| empire | 249 | 0.19 % |
| city_state | 232 | 0.00 % |
| tribe | 95 | 0.00 % |
| junta | 13 | 0.48 % |
| dictatorship | 9 | 0.82 % |
| band | 8 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 8
- planning checks (settlement-years, sampled at year end): 49968; at propensity x pressure >= 1: 3065 (6.13 %)
- standing building-years: rushed 23575, unrushed 3801366; rushed share 0.62 %
- collapses per 1,000 building-years: rushed 3.521, unrushed 0.510, ratio 6.90
- repairs completed: 78033
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.78 %
  - y100: 0.44 %
  - y150: 0.29 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.714 |
| 100 | 0.588 |
| 150 | 0.553 |

## Transfers and city failures (propensity before and after)

Transfers 36; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 1 | 58 | 20 | 6 | 2 | Ceded in the peace of The Greingane Resource War | 0.179 | 0.239 | no |
| 1 | 64 | 46 | 6 | 1 | Ceded in the peace of The Shathcez War of Revenge | 0.184 | 0.214 | no |
| 1 | 65 | 46 | 1 | 9 | Secession | 0.214 | 0.218 | no |
| 1 | 86 | 44 | 7 | 10 | Secession | 0.163 | 0.163 | no |
| 1 | 124 | 10 | 3 | 1 | Annexation after defeat | 0.556 | 0.163 | no |
| 1 | 124 | 11 | 3 | 1 | Annexation after defeat | 0.556 | 0.163 | no |
| 2 | 32 | 27 | 8 | 1 | Ceded in the peace of The Phaejialust Border War | 0.348 | 0.378 | no |
| 2 | 33 | 27 | 1 | 9 | Secession | 0.378 | 0.367 | no |
| 2 | 38 | 14 | 4 | 5 | Ceded in the peace of The Bibiakesh Border War | 0.278 | 0.275 | no |
| 2 | 38 | 27 | 9 | 1 | Annexation after defeat | 0.342 | 0.358 | no |
| 2 | 39 | 14 | 5 | 10 | Secession | 0.275 | 0.273 | no |
| 2 | 46 | 25 | 7 | 6 | Annexation after defeat | 0.197 | 0.372 | no |
| 2 | 51 | 26 | 8 | 6 | Annexation after defeat | 0.292 | 0.362 | no |
| 2 | 54 | 25 | 6 | 11 | Secession | 0.357 | 0.354 | no |
| 2 | 54 | 36 | 6 | 3 | Ceded in the peace of The Vraikraend Border War | 0.357 | 0.228 | no |
| 2 | 60 | 26 | 6 | 1 | Ceded in the peace of The Tetaimaind Border War | 0.340 | 0.278 | no |
| 2 | 60 | 38 | 6 | 1 | Ceded in the peace of The Tetaimaind Border War | 0.340 | 0.278 | no |
| 2 | 70 | 14 | 10 | 4 | Annexation after defeat | 0.212 | 0.485 | no |
| 2 | 80 | 43 | 3 | 6 | Ceded in the peace of The Shaemell War of Revenge | 0.215 | 0.297 | no |
| 2 | 82 | 43 | 6 | 12 | Secession | 0.295 | 0.293 | no |
| 2 | 99 | 64 | 1 | 13 | Secession | 0.212 | 0.211 | no |
| 2 | 100 | 54 | 4 | 2 | Ceded in the peace of The Shaezaem Border War | 0.475 | 0.244 | no |
| 2 | 106 | 51 | 4 | 2 | Ceded in the peace of The Raedaell Border War | 0.478 | 0.239 | no |
| 2 | 108 | 51 | 2 | 14 | Secession | 0.238 | 0.239 | no |
| 2 | 128 | 14 | 4 | 5 | Ceded in the peace of The Treiball War of Revenge | 0.466 | 0.165 | no |
| 2 | 139 | 54 | 2 | 4 | Ceded in the peace of The Tleshel War of Revenge | 0.431 | 0.475 | no |
| 3 | 69 | 54 | 5 | 9 | Secession | 0.154 | 0.154 | no |
| 3 | 87 | 34 | 6 | 5 | Ceded in the peace of The Triotrard Border War | 0.481 | 0.139 | no |
| 3 | 127 | 47 | 5 | 4 | Ceded in the peace of The Mirdmor Border War | 0.117 | 0.158 | no |
| 4 | 85 | 31 | 8 | 7 | Annexation after defeat | 0.222 | 0.142 | no |
| 4 | 90 | 31 | 7 | 9 | Secession | 0.135 | 0.134 | no |
| 4 | 124 | 50 | 1 | 10 | Secession | 0.226 | 0.225 | no |
| 5 | 80 | 23 | 7 | 2 | Ceded in the peace of The Wajeand Border War | 0.336 | 0.463 | no |
| 5 | 83 | 23 | 2 | 9 | Secession | 0.459 | 0.461 | no |
| 5 | 87 | 45 | 4 | 10 | Secession | 0.185 | 0.185 | no |
| 5 | 111 | 23 | 9 | 7 | Annexation after defeat | 0.399 | 0.281 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 117 | 26 | 8 | (none logged) |
| 1 | 117 | 42 | 7 | (none logged) |
