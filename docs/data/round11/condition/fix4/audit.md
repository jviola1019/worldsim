# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 9.56 (rushed 2.897 vs unrushed 0.303 per 1,000 building-years; collapses 9 rushed of 73; rushed building-years 3107, unrushed 211297) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | n/a (authoritarian n=0, democratic n=0) | FAIL |
| B3 | at least one city failure or transfer across the worlds | 12 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.89 % (per world: 0.11, 1.69, 1.32, 0.15, 1.89, 0.20 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.656, 0.716, 0.615, 0.707, 0.610, 0.765 (settlements 34, 34, 36, 34, 30, 36) | PASS |

## Collapses per century

- all: 4.06 (73 in 1800 world-years)
- rushed: 0.50
- not rushed: 3.56

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 18755 | 1.48 % |
| chiefdom | 9721 | 1.60 % |
| oligarchy | 3635 | 0.74 % |
| monarchy | 2306 | 1.31 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 2
- planning checks (settlement-years, sampled at year end): 34423; at propensity x pressure >= 1: 1016 (2.95 %)
- standing building-years: rushed 3107, unrushed 211297; rushed share 1.45 %
- collapses per 1,000 building-years: rushed 2.897, unrushed 0.303, ratio 9.56
- repairs completed: 2714
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.00 %
  - y100: 3.73 %
  - y150: 2.26 %
  - y200: 1.06 %
  - y250: 1.41 %
  - y300: 1.22 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.693 |
| 100 | 0.797 |
| 150 | 0.735 |
| 200 | 0.730 |
| 250 | 0.709 |
| 300 | 0.678 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 0 | 143 | 12 | 3 | (none logged) |
| 1 | 224 | 13 | 5 | (none logged) |
| 1 | 239 | 19 | 1 | (none logged) |
| 1 | 291 | 28 | 4 | (none logged) |
| 1 | 298 | 9 | 5 | (none logged) |
| 1 | 299 | 17 | 2 | (none logged) |
| 2 | 180 | 8 | 4 | (none logged) |
| 2 | 263 | 7 | 3 | (none logged) |
| 2 | 274 | 26 | 1 | (none logged) |
| 3 | 194 | 20 | 4 | (none logged) |
| 3 | 207 | 13 | 2 | (none logged) |
| 5 | 209 | 20 | 2 | (none logged) |
