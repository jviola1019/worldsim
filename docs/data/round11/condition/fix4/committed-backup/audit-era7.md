# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; owner 2026-12-03) | ratio 7.92 (rushed 4.322 vs unrushed 0.546 per 1,000 building-years; collapses 164 rushed of 2199; rushed building-years 37947, unrushed 3729893) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.663 (n=7) vs democratic 0.234 (n=5094) | PASS |
| B3 | at least one city failure or transfer across the worlds | 0 failures, 38 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 3.02 % (per world: 3.02, 1.62, 2.43, 1.70, 2.01, 2.41 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (owner 2026-12-03) | per world: 0.576, 0.617, 0.547, 0.640, 0.534, 0.567 (settlements 26, 34, 18, 28, 13, 20) | PASS |

## Collapses per century

- all: 244.33 (2199 in 900 world-years)
- rushed: 18.22
- not rushed: 226.11

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 18745 | 1.16 % |
| theocracy | 10620 | 1.21 % |
| democracy | 10234 | 0.87 % |
| federation | 4961 | 0.34 % |
| monarchy | 4414 | 2.40 % |
| oligarchy | 2185 | 1.98 % |
| empire | 249 | 1.89 % |
| city_state | 176 | 0.57 % |
| tribe | 43 | 0.00 % |
| junta | 21 | 5.16 % |
| dictatorship | 10 | 0.00 % |
| band | 5 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 9
- planning checks (settlement-years, sampled at year end): 51663; at propensity x pressure >= 1: 2372 (4.59 %)
- standing building-years: rushed 37947, unrushed 3729893; rushed share 1.01 %
- collapses per 1,000 building-years: rushed 4.322, unrushed 0.546, ratio 7.92
- repairs completed: 74970
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 1.21 %
  - y100: 0.64 %
  - y150: 0.49 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.712 |
| 100 | 0.595 |
| 150 | 0.569 |

## Transfers and city failures (propensity before and after)

Transfers 38; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 31 | 14 | 4 | 6 | Ceded in the peace of The Skeadreast Resource War | 0.328 | 0.375 | no |
| 0 | 38 | 43 | 3 | 6 | Ceded in the peace of The Giakgrad Resource War | 0.320 | 0.326 | no |
| 0 | 50 | 37 | 5 | 3 | Ceded in the peace of The Chordton Border War | 0.345 | 0.297 | no |
| 1 | 28 | 5 | 1 | 6 | Ceded in the peace of The Theaflen Border War | 0.368 | 0.283 | no |
| 1 | 55 | 27 | 8 | 5 | Ceded in the peace of The Vrerddam Resource War | 0.305 | 0.224 | no |
| 1 | 55 | 38 | 8 | 5 | Ceded in the peace of The Vrerddam Resource War | 0.305 | 0.224 | no |
| 1 | 55 | 41 | 8 | 5 | Ceded in the peace of The Vrerddam Resource War | 0.305 | 0.224 | no |
| 1 | 63 | 27 | 5 | 9 | Secession | 0.217 | 0.314 | no |
| 1 | 72 | 27 | 9 | 1 | Annexation after defeat | 0.347 | 0.242 | no |
| 1 | 77 | 27 | 1 | 10 | Secession | 0.235 | 0.233 | no |
| 1 | 97 | 43 | 7 | 11 | Secession | 0.177 | 0.179 | no |
| 1 | 115 | 20 | 5 | 1 | Ceded in the peace of The Gliglesioth War of Revenge | 0.156 | 0.190 | no |
| 1 | 122 | 20 | 1 | 12 | Secession | 0.189 | 0.192 | no |
| 1 | 123 | 20 | 12 | 1 | Annexation after defeat | 0.192 | 0.189 | no |
| 1 | 124 | 20 | 1 | 13 | Secession | 0.189 | 0.190 | no |
| 1 | 125 | 20 | 13 | 1 | Annexation after defeat | 0.190 | 0.191 | no |
| 1 | 130 | 20 | 1 | 14 | Secession | 0.194 | 0.196 | no |
| 2 | 27 | 13 | 3 | 5 | Ceded in the peace of The Zhaikwe Border War | 0.293 | 0.442 | no |
| 2 | 27 | 49 | 3 | 5 | Ceded in the peace of The Zhaikwe Border War | 0.293 | 0.442 | no |
| 2 | 27 | 54 | 3 | 5 | Ceded in the peace of The Zhaikwe Border War | 0.293 | 0.442 | no |
| 2 | 28 | 54 | 5 | 9 | Secession | 0.442 | 0.433 | no |
| 2 | 40 | 37 | 5 | 4 | Ceded in the peace of The Cydeasia Border War | 0.394 | 0.323 | no |
| 2 | 49 | 12 | 3 | 7 | Ceded in the peace of The Uixcast Border War | 0.232 | 0.215 | no |
| 2 | 115 | 65 | 5 | 10 | Secession | 0.189 | 0.189 | no |
| 3 | 14 | 42 | 6 | 7 | Ceded in the peace of The Suitatal Resource War | 0.492 | 0.482 | no |
| 3 | 14 | 44 | 6 | 7 | Ceded in the peace of The Suitatal Resource War | 0.492 | 0.482 | no |
| 3 | 65 | 60 | 5 | 4 | Ceded in the peace of The Caflend War of Revenge | 0.238 | 0.326 | no |
| 3 | 92 | 35 | 6 | 7 | Ceded in the peace of The Tysiltvik Border War | 0.224 | 0.158 | no |
| 3 | 92 | 48 | 6 | 7 | Ceded in the peace of The Tysiltvik Border War | 0.224 | 0.158 | no |
| 3 | 92 | 66 | 6 | 7 | Ceded in the peace of The Tysiltvik Border War | 0.224 | 0.158 | no |
| 4 | 87 | 24 | 8 | 7 | Annexation after defeat | 0.213 | 0.187 | no |
| 4 | 88 | 24 | 7 | 9 | Secession | 0.187 | 0.184 | no |
| 4 | 123 | 24 | 9 | 7 | Annexation after defeat | 0.272 | 0.087 | no |
| 4 | 135 | 24 | 7 | 10 | Secession | 0.099 | 0.099 | no |
| 5 | 86 | 25 | 7 | 9 | Joined the secession | 0.172 | 0.296 | no |
| 5 | 86 | 26 | 7 | 9 | Secession | 0.172 | 0.296 | no |
| 5 | 92 | 25 | 9 | 2 | Ceded in the peace of The Caifakhai War of Reunification | 0.306 | 0.296 | no |
| 5 | 99 | 25 | 2 | 10 | Secession | 0.297 | 0.297 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
