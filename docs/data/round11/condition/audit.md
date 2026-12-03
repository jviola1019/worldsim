# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings make up more than half of collapses | 10.9 % (15 of 137) | FAIL |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | n/a (authoritarian n=0, democratic n=0) | FAIL |
| B3 | at least one city failure or transfer across the worlds | 6 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 4.11 % (per world: 1.22, 0.54, 1.90, 1.60, 4.11, 0.97 %) | PASS |

## Collapses per century

- all: 7.61 (137 in 1800 world-years)
- rushed: 0.83
- not rushed: 6.78

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 18101 | 2.06 % |
| chiefdom | 9023 | 1.01 % |
| oligarchy | 5511 | 1.52 % |
| monarchy | 2614 | 1.36 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 1
- planning checks (settlement-years, sampled at year end): 35255; at propensity x pressure >= 1: 1516 (4.30 %)
- standing building-years: rushed 4486, unrushed 230818; rushed share 1.91 %
- collapses per 1,000 building-years: rushed 3.344, unrushed 0.529, ratio 6.33
- repairs completed: 2921
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 2.38 %
  - y100: 4.40 %
  - y150: 2.50 %
  - y200: 0.89 %
  - y250: 1.89 %
  - y300: 2.17 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.003 |
| 100 | 0.003 |
| 150 | 0.003 |
| 200 | 0.003 |
| 250 | 0.003 |
| 300 | 0.003 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 0 | 166 | 2 | 1 | (none logged) |
| 0 | 258 | 12 | 3 | (none logged) |
| 1 | 240 | 15 | 2 | (none logged) |
| 1 | 263 | 7 | 3 | (none logged) |
| 3 | 200 | 12 | 4 | (none logged) |
| 5 | 232 | 12 | 3 | (none logged) |
