# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 5.62 (rushed 1.866 vs unrushed 0.332 per 1,000 building-years; collapses 11 rushed of 84; rushed building-years 5896, unrushed 220082) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | n/a (authoritarian n=0, democratic n=0) | FAIL |
| B3 | at least one city failure or transfer across the worlds | 4 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 7.63 % (per world: 2.02, 0.00, 7.63, 2.29, 6.34, 0.05 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.753, 0.703, 0.647, 0.710, 0.656, 0.713 (settlements 18, 33, 40, 38, 29, 44) | PASS |

## Collapses per century

- all: 4.67 (84 in 1800 world-years)
- rushed: 0.61
- not rushed: 4.06

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 20848 | 1.74 % |
| chiefdom | 9160 | 1.87 % |
| oligarchy | 3159 | 1.69 % |
| monarchy | 2736 | 5.04 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 1
- planning checks (settlement-years, sampled at year end): 35909; at propensity x pressure >= 1: 1518 (4.23 %)
- standing building-years: rushed 5896, unrushed 220082; rushed share 2.61 %
- collapses per 1,000 building-years: rushed 1.866, unrushed 0.332, ratio 5.62
- repairs completed: 2956
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 4.17 %
  - y100: 7.13 %
  - y150: 3.06 %
  - y200: 1.39 %
  - y250: 2.48 %
  - y300: 2.81 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.726 |
| 100 | 0.797 |
| 150 | 0.734 |
| 200 | 0.743 |
| 250 | 0.654 |
| 300 | 0.695 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 2 | 288 | 19 | 3 | (none logged) |
| 3 | 191 | 15 | 1 | (none logged) |
| 4 | 254 | 15 | 4 | (none logged) |
| 5 | 210 | 15 | 1 | (none logged) |
