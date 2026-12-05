# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | not evaluable (n = 0 rushed collapses of 1179; rushed building-years 178, unrushed 3830008) | not evaluable |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.548 (n=6) vs democratic 0.265 (n=5351) | PASS |
| B3 | at least one city failure or transfer across the worlds | 2 failures, 53 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 0.98 % (per world: 0.80, 0.73, 0.70, 0.73, 0.98, 0.55 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.577, 0.589, 0.611, 0.539, 0.615, 0.535 (settlements 17, 13, 12, 30, 21, 12) | PASS |

## Collapses per century

- all: 131.00 (1179 in 900 world-years)
- rushed: 0.00
- not rushed: 131.00

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 21656 | 0.00 % |
| democracy | 12424 | 0.00 % |
| theocracy | 7016 | 0.02 % |
| oligarchy | 3006 | 0.00 % |
| monarchy | 3002 | 0.00 % |
| federation | 1931 | 0.00 % |
| city_state | 316 | 0.00 % |
| tribe | 30 | 0.00 % |
| junta | 13 | 0.00 % |
| dictatorship | 10 | 0.00 % |
| band | 9 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 49413; at propensity x pressure >= 1: 6 (0.01 %)
- standing building-years: rushed 178, unrushed 3830008; rushed share 0.00 %
- collapses per 1,000 building-years: rushed 0.000, unrushed 0.308, ratio 0.00
- repairs completed: 83341
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.01 %
  - y100: 0.00 %
  - y150: 0.00 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.733 |
| 100 | 0.602 |
| 150 | 0.574 |

## Transfers and city failures (propensity before and after)

Transfers 53; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 110 | 48 | 5 | 9 | Secession | 0.179 | 0.184 | no |
| 0 | 142 | 33 | 2 | 3 | Ceded in the peace of The Riakkaemgia Border War | 0.604 | 0.299 | no |
| 0 | 145 | 53 | 8 | 1 | Ceded in the peace of The Daedoang Border War | 0.085 | 0.223 | no |
| 1 | 111 | 66 | 8 | 9 | Secession | 0.188 | 0.183 | no |
| 1 | 128 | 66 | 9 | 5 | Annexation after defeat | 0.216 | 0.494 | no |
| 2 | 8 | 28 | 5 | 4 | Ceded in the peace of The Byjeird Border War | 0.494 | 0.370 | no |
| 2 | 17 | 27 | 8 | 1 | Ceded in the peace of The Phausvai Border War | 0.399 | 0.461 | no |
| 2 | 44 | 26 | 8 | 6 | Annexation after defeat | 0.306 | 0.323 | no |
| 2 | 44 | 54 | 8 | 6 | Annexation after defeat | 0.306 | 0.323 | no |
| 2 | 51 | 26 | 6 | 9 | Secession | 0.312 | 0.308 | no |
| 2 | 61 | 35 | 3 | 5 | Ceded in the peace of The Dryskern War of Revenge | 0.184 | 0.209 | no |
| 2 | 62 | 35 | 5 | 10 | Secession | 0.209 | 0.208 | no |
| 2 | 113 | 26 | 9 | 1 | Annexation after defeat | 0.226 | 0.173 | no |
| 3 | 15 | 41 | 4 | 9 | Secession | 0.514 | 0.503 | no |
| 3 | 16 | 41 | 9 | 4 | Annexation after defeat | 0.503 | 0.505 | no |
| 3 | 26 | 41 | 4 | 10 | Secession | 0.453 | 0.447 | no |
| 3 | 78 | 41 | 10 | 4 | Annexation after defeat | 0.393 | 0.189 | no |
| 3 | 82 | 41 | 4 | 11 | Secession | 0.182 | 0.181 | no |
| 3 | 85 | 64 | 4 | 12 | Secession | 0.177 | 0.187 | no |
| 3 | 86 | 48 | 4 | 13 | Secession | 0.175 | 0.173 | no |
| 3 | 93 | 57 | 4 | 14 | Secession | 0.165 | 0.171 | no |
| 3 | 94 | 57 | 14 | 4 | Annexation after defeat | 0.171 | 0.163 | no |
| 3 | 101 | 68 | 4 | 15 | Secession | 0.156 | 0.155 | no |
| 3 | 102 | 48 | 13 | 12 | Annexation after defeat | 0.222 | 0.313 | no |
| 3 | 102 | 68 | 15 | 4 | Annexation after defeat | 0.155 | 0.154 | no |
| 3 | 103 | 68 | 4 | 16 | Secession | 0.154 | 0.153 | no |
| 3 | 109 | 46 | 4 | 17 | Secession | 0.153 | 0.154 | no |
| 3 | 113 | 57 | 4 | 18 | Secession | 0.154 | 0.163 | no |
| 3 | 124 | 55 | 4 | 19 | Secession | 0.152 | 0.159 | no |
| 3 | 125 | 66 | 4 | 20 | Secession | 0.151 | 0.151 | no |
| 4 | 33 | 15 | 3 | 8 | Ceded in the peace of The Tlestovrond Resource War | 0.235 | 0.356 | no |
| 4 | 51 | 33 | 1 | 9 | Joined the secession | 0.311 | 0.430 | no |
| 4 | 51 | 35 | 1 | 9 | Secession | 0.311 | 0.430 | no |
| 4 | 51 | 40 | 1 | 2 | Ceded in the peace of The Thovothvuz Border War | 0.311 | 0.564 | no |
| 4 | 52 | 33 | 9 | 2 | Annexation after defeat | 0.430 | 0.565 | no |
| 4 | 52 | 35 | 9 | 2 | Annexation after defeat | 0.430 | 0.565 | no |
| 4 | 58 | 20 | 4 | 1 | Ceded in the peace of The Teum War of Revenge | 0.252 | 0.284 | no |
| 4 | 58 | 33 | 2 | 10 | Secession | 0.566 | 0.435 | no |
| 4 | 58 | 35 | 2 | 10 | Joined the secession | 0.566 | 0.435 | no |
| 4 | 60 | 33 | 10 | 2 | Annexation after defeat | 0.433 | 0.566 | no |
| 4 | 60 | 35 | 10 | 2 | Annexation after defeat | 0.433 | 0.566 | no |
| 4 | 64 | 39 | 4 | 2 | Ceded in the peace of The Phathos Border War | 0.240 | 0.578 | no |
| 4 | 65 | 33 | 2 | 11 | Secession | 0.578 | 0.446 | no |
| 4 | 65 | 35 | 2 | 11 | Joined the secession | 0.578 | 0.446 | no |
| 4 | 74 | 26 | 6 | 4 | Annexation after defeat | 0.510 | 0.231 | no |
| 4 | 74 | 27 | 6 | 4 | Annexation after defeat | 0.510 | 0.231 | no |
| 4 | 80 | 49 | 1 | 12 | Secession | 0.233 | 0.235 | no |
| 4 | 110 | 45 | 1 | 5 | Ceded in the peace of The Cheakhoan Border War | 0.362 | 0.247 | no |
| 4 | 134 | 39 | 2 | 1 | Ceded in the peace of The Huthtoth War of Revenge | 0.543 | 0.455 | no |
| 5 | 127 | 46 | 2 | 9 | Secession | 0.370 | 0.373 | no |
| 5 | 127 | 47 | 2 | 9 | Joined the secession | 0.370 | 0.373 | no |
| 5 | 129 | 46 | 9 | 2 | Annexation after defeat | 0.376 | 0.375 | no |
| 5 | 129 | 47 | 9 | 2 | Annexation after defeat | 0.376 | 0.375 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 116 | 26 | 8 | (none logged) |
| 3 | 137 | 57 | 18 | (none logged) |
