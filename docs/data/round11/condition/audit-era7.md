# Round 11 building-condition audit

Worlds 6 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings make up more than half of collapses | 10.2 % (834 of 8171) | FAIL |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | authoritarian 0.663 (n=7) vs democratic 0.238 (n=5057) | PASS |
| B3 | at least one city failure or transfer across the worlds | 0 failures, 18 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 11.69 % (per world: 8.27, 7.24, 7.61, 11.69, 8.21, 4.79 %) | FAIL |

## Collapses per century

- all: 907.89 (8171 in 900 world-years)
- rushed: 92.67
- not rushed: 815.22

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 19136 | 3.21 % |
| democracy | 10739 | 1.44 % |
| theocracy | 8575 | 3.09 % |
| federation | 6917 | 0.98 % |
| monarchy | 4206 | 10.26 % |
| oligarchy | 2302 | 6.05 % |
| empire | 425 | 4.41 % |
| city_state | 175 | 2.69 % |
| junta | 21 | 18.30 % |
| tribe | 21 | 0.00 % |
| dictatorship | 10 | 6.82 % |
| band | 2 | 1.85 % |

## B1 diagnostics (all worlds)

- rush_start events: 15
- planning checks (settlement-years, sampled at year end): 52529; at propensity x pressure >= 1: 3066 (5.84 %)
- standing building-years: rushed 152409, unrushed 3485258; rushed share 4.19 %
- collapses per 1,000 building-years: rushed 5.472, unrushed 2.105, ratio 2.60
- repairs completed: 44108
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 5.03 %
  - y100: 2.20 %
  - y150: 1.31 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.003 |
| 100 | 0.002 |
| 150 | 0.001 |

## Transfers and city failures (propensity before and after)

Transfers 18; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 15 | 22 | 6 | 4 | Ceded in the peace of The Gaurksiath Border War | 0.511 | 0.393 | no |
| 0 | 80 | 37 | 2 | 9 | Secession | 0.225 | 0.220 | no |
| 1 | 10 | 14 | 3 | 1 | Ceded in the peace of The Siceyzia Border War | 0.587 | 0.468 | no |
| 1 | 116 | 20 | 5 | 1 | Ceded in the peace of The Bebe War of Revenge | 0.158 | 0.138 | no |
| 1 | 122 | 20 | 1 | 9 | Secession | 0.136 | 0.136 | no |
| 2 | 144 | 63 | 5 | 9 | Secession | 0.230 | 0.230 | no |
| 3 | 14 | 35 | 6 | 7 | Ceded in the peace of The Kiasidun Resource War | 0.491 | 0.456 | no |
| 3 | 14 | 44 | 6 | 7 | Ceded in the peace of The Kiasidun Resource War | 0.491 | 0.456 | no |
| 3 | 14 | 48 | 6 | 7 | Ceded in the peace of The Kiasidun Resource War | 0.491 | 0.456 | no |
| 3 | 19 | 4 | 2 | 3 | Ceded in the peace of The Taillez Border War | 0.406 | 0.443 | no |
| 3 | 143 | 77 | 6 | 9 | Secession | 0.178 | 0.178 | no |
| 4 | 62 | 8 | 2 | 1 | Ceded in the peace of The Deankha War of Revenge | 0.382 | 0.497 | no |
| 4 | 62 | 54 | 2 | 9 | Secession | 0.382 | 0.258 | no |
| 4 | 85 | 54 | 9 | 1 | Annexation after defeat | 0.177 | 0.490 | no |
| 4 | 86 | 53 | 2 | 1 | Ceded in the peace of The Jaunelt War of Revenge | 0.291 | 0.491 | no |
| 4 | 88 | 53 | 1 | 10 | Secession | 0.492 | 0.379 | no |
| 4 | 98 | 59 | 1 | 11 | Secession | 0.507 | 0.389 | no |
| 5 | 46 | 15 | 4 | 8 | Ceded in the peace of The Svoxstox War of Revenge | 0.468 | 0.319 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
