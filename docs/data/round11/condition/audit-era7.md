# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings make up more than half of collapses | 3.6 % (266 of 7427) | FAIL |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.663 (n=7) vs democratic 0.242 (n=5007) | PASS |
| B3 | at least one city failure or transfer across the worlds | 1 failures, 24 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 8.38 % (per world: 8.38, 6.55, 7.59, 5.82, 6.08, 6.21 %) | PASS |

## Collapses per century

- all: 825.22 (7427 in 900 world-years)
- rushed: 29.56
- not rushed: 795.67

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 20442 | 1.17 % |
| democracy | 10520 | 0.67 % |
| theocracy | 9624 | 0.99 % |
| federation | 5218 | 0.67 % |
| monarchy | 4480 | 2.65 % |
| oligarchy | 2257 | 2.04 % |
| empire | 162 | 2.24 % |
| city_state | 161 | 4.21 % |
| tribe | 89 | 0.15 % |
| junta | 21 | 5.16 % |
| dictatorship | 10 | 0.00 % |
| band | 6 | 2.63 % |

## B1 diagnostics (all worlds)

- rush_start events: 11
- planning checks (settlement-years, sampled at year end): 52990; at propensity x pressure >= 1: 3707 (7.00 %)
- standing building-years: rushed 35157, unrushed 3617345; rushed share 0.96 %
- collapses per 1,000 building-years: rushed 7.566, unrushed 1.980, ratio 3.82
- repairs completed: 45412
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.99 %
  - y100: 0.61 %
  - y150: 0.48 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.680 |
| 100 | 0.474 |
| 150 | 0.380 |

## Transfers and city failures (propensity before and after)

Transfers 24; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 1 | 25 | 33 | 1 | 5 | Ceded in the peace of The Glurnbio Border War | 0.362 | 0.301 | no |
| 1 | 82 | 31 | 2 | 7 | Ceded in the peace of The Razhaglend Resource War | 0.547 | 0.261 | no |
| 1 | 89 | 29 | 2 | 9 | Secession | 0.550 | 0.419 | no |
| 1 | 91 | 31 | 7 | 10 | Secession | 0.259 | 0.258 | no |
| 2 | 19 | 39 | 5 | 6 | Ceded in the peace of The Nauwara Resource War | 0.489 | 0.407 | no |
| 2 | 19 | 50 | 5 | 6 | Ceded in the peace of The Nauwara Resource War | 0.489 | 0.407 | no |
| 2 | 27 | 39 | 6 | 9 | Secession | 0.350 | 0.343 | no |
| 2 | 27 | 50 | 6 | 9 | Joined the secession | 0.350 | 0.343 | no |
| 2 | 31 | 39 | 9 | 5 | Annexation after defeat | 0.345 | 0.416 | no |
| 2 | 31 | 50 | 9 | 5 | Annexation after defeat | 0.345 | 0.416 | no |
| 2 | 77 | 70 | 4 | 10 | Secession | 0.190 | 0.187 | no |
| 2 | 106 | 63 | 2 | 11 | Secession | 0.190 | 0.271 | no |
| 2 | 139 | 72 | 4 | 2 | Ceded in the peace of The Briastsoas Resource War | 0.130 | 0.175 | no |
| 2 | 149 | 72 | 2 | 12 | Secession | 0.172 | 0.176 | no |
| 3 | 28 | 44 | 6 | 7 | Ceded in the peace of The Devessford Border War | 0.422 | 0.332 | no |
| 3 | 28 | 46 | 6 | 7 | Ceded in the peace of The Devessford Border War | 0.422 | 0.332 | no |
| 3 | 54 | 43 | 6 | 7 | Ceded in the peace of The Shastmar War of Revenge | 0.312 | 0.206 | no |
| 4 | 24 | 24 | 8 | 7 | Annexation after defeat | 0.407 | 0.339 | no |
| 4 | 30 | 3 | 1 | 2 | Ceded in the peace of The Nadekia Resource War | 0.615 | 0.536 | no |
| 4 | 59 | 26 | 1 | 2 | Ceded in the peace of The Seinchax War of Revenge | 0.585 | 0.414 | no |
| 4 | 64 | 26 | 2 | 9 | Secession | 0.397 | 0.387 | no |
| 4 | 79 | 43 | 4 | 10 | Secession | 0.143 | 0.143 | no |
| 5 | 27 | 31 | 8 | 2 | Ceded in the peace of The Losvioss War of Revenge | 0.387 | 0.350 | no |
| 5 | 120 | 49 | 7 | 4 | Ceded in the peace of The Foaloash War of Revenge | 0.215 | 0.510 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 2 | 121 | 63 | 11 | (none logged) |
