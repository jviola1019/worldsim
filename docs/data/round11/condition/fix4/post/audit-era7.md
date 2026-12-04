# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 6.67 (rushed 3.606 vs unrushed 0.541 per 1,000 building-years; collapses 86 rushed of 2153; rushed building-years 23847, unrushed 3822940) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.547 (n=6) vs democratic 0.261 (n=5232) | PASS |
| B3 | at least one city failure or transfer across the worlds | 2 failures, 33 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 3.74 % (per world: 2.36, 2.85, 3.74, 3.50, 1.68, 0.96 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.571, 0.449, 0.522, 0.526, 0.520, 0.496 (settlements 20, 36, 14, 32, 13, 10) | FAIL |

## Collapses per century

- all: 239.22 (2153 in 900 world-years)
- rushed: 9.56
- not rushed: 229.67

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 20091 | 0.75 % |
| democracy | 14099 | 0.55 % |
| theocracy | 6730 | 1.26 % |
| federation | 3383 | 0.38 % |
| monarchy | 3227 | 1.54 % |
| oligarchy | 2958 | 1.41 % |
| city_state | 311 | 0.28 % |
| empire | 239 | 0.69 % |
| tribe | 71 | 0.00 % |
| junta | 13 | 0.48 % |
| dictatorship | 9 | 0.82 % |
| band | 9 | 0.73 % |

## B1 diagnostics (all worlds)

- rush_start events: 7
- planning checks (settlement-years, sampled at year end): 51140; at propensity x pressure >= 1: 2724 (5.33 %)
- standing building-years: rushed 23847, unrushed 3822940; rushed share 0.62 %
- collapses per 1,000 building-years: rushed 3.606, unrushed 0.541, ratio 6.67
- repairs completed: 74951
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.66 %
  - y100: 0.47 %
  - y150: 0.34 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.721 |
| 100 | 0.588 |
| 150 | 0.531 |

## Transfers and city failures (propensity before and after)

Transfers 33; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 1 | 31 | 20 | 6 | 2 | Ceded in the peace of The Flaexor Resource War | 0.237 | 0.228 | no |
| 1 | 35 | 20 | 2 | 9 | Secession | 0.221 | 0.310 | no |
| 1 | 49 | 33 | 7 | 2 | Ceded in the peace of The Leimane Resource War | 0.205 | 0.209 | no |
| 1 | 69 | 43 | 7 | 10 | Secession | 0.174 | 0.172 | no |
| 1 | 78 | 20 | 9 | 2 | Annexation after defeat | 0.398 | 0.258 | no |
| 1 | 82 | 20 | 2 | 11 | Secession | 0.250 | 0.247 | no |
| 1 | 87 | 20 | 11 | 6 | Annexation after defeat | 0.254 | 0.165 | no |
| 1 | 118 | 66 | 5 | 12 | Secession | 0.464 | 0.356 | no |
| 2 | 39 | 36 | 6 | 9 | Secession | 0.331 | 0.265 | no |
| 2 | 40 | 25 | 7 | 3 | Annexation after defeat | 0.200 | 0.262 | no |
| 2 | 41 | 26 | 8 | 1 | Annexation after defeat | 0.314 | 0.369 | no |
| 2 | 41 | 27 | 8 | 1 | Annexation after defeat | 0.314 | 0.369 | no |
| 2 | 74 | 68 | 4 | 10 | Secession | 0.162 | 0.228 | no |
| 3 | 54 | 51 | 5 | 9 | Secession | 0.174 | 0.180 | no |
| 3 | 59 | 62 | 5 | 10 | Secession | 0.163 | 0.161 | no |
| 3 | 60 | 54 | 5 | 11 | Secession | 0.161 | 0.159 | no |
| 3 | 61 | 51 | 9 | 6 | Annexation after defeat | 0.218 | 0.307 | no |
| 3 | 67 | 49 | 5 | 12 | Secession | 0.152 | 0.157 | no |
| 3 | 133 | 49 | 12 | 11 | Annexation after defeat | 0.233 | 0.378 | no |
| 3 | 140 | 36 | 4 | 13 | Secession | 0.127 | 0.127 | no |
| 4 | 33 | 29 | 7 | 8 | Ceded in the peace of The Otrozkho Resource War | 0.253 | 0.402 | no |
| 4 | 43 | 34 | 1 | 5 | Ceded in the peace of The Bryfiandkor War of Revenge | 0.559 | 0.338 | no |
| 4 | 89 | 26 | 6 | 4 | Annexation after defeat | 0.468 | 0.195 | no |
| 4 | 89 | 27 | 6 | 4 | Annexation after defeat | 0.468 | 0.195 | no |
| 4 | 98 | 26 | 4 | 9 | Secession | 0.178 | 0.177 | no |
| 4 | 111 | 26 | 9 | 4 | Annexation after defeat | 0.185 | 0.156 | no |
| 4 | 125 | 27 | 4 | 1 | Ceded in the peace of The Teabaceax Border War | 0.134 | 0.438 | no |
| 4 | 129 | 27 | 1 | 10 | Secession | 0.450 | 0.349 | no |
| 4 | 133 | 27 | 10 | 4 | Annexation after defeat | 0.336 | 0.131 | no |
| 5 | 86 | 32 | 7 | 2 | Ceded in the peace of The Phawoast Border War | 0.320 | 0.298 | no |
| 5 | 95 | 37 | 7 | 9 | Secession | 0.312 | 0.428 | no |
| 5 | 101 | 37 | 9 | 7 | Annexation after defeat | 0.376 | 0.299 | no |
| 5 | 104 | 37 | 7 | 10 | Secession | 0.300 | 0.429 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 114 | 26 | 8 | (none logged) |
| 4 | 49 | 45 | 4 | (none logged) |
