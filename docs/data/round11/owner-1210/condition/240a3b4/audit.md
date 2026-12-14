# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | not evaluable (n = 0 rushed collapses of 74; rushed building-years 1726, unrushed 224722) | not evaluable |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | not evaluable (n = 0 authoritarian, n = 0 democratic) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 4 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 8.54 % (per world: 1.12, 0.80, 8.54, 0.32, 3.45, 0.03 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.737, 0.664, 0.665, 0.707, 0.691, 0.652 (settlements 26, 33, 33, 31, 30, 23) | PASS |

## Collapses per century

- all: 4.11 (74 in 1800 world-years)
- rushed: 0.00
- not rushed: 4.11

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 20724 | 1.45 % |
| chiefdom | 9070 | 0.26 % |
| monarchy | 4090 | 0.00 % |
| oligarchy | 2135 | 0.05 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 36025; at propensity x pressure >= 1: 297 (0.82 %)
- standing building-years: rushed 1726, unrushed 224722; rushed share 0.76 %
- collapses per 1,000 building-years: rushed 0.000, unrushed 0.329, ratio 0.00
- repairs completed: 2823
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 4.17 %
  - y100: 7.13 %
  - y150: 2.70 %
  - y200: 0.97 %
  - y250: 0.25 %
  - y300: 0.12 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.726 |
| 100 | 0.797 |
| 150 | 0.752 |
| 200 | 0.731 |
| 250 | 0.675 |
| 300 | 0.694 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 2 | 233 | 23 | 3 | (none logged) |
| 3 | 286 | 19 | 4 | (none logged) |
| 4 | 270 | 15 | 4 | (none logged) |
| 5 | 202 | 15 | 1 | (none logged) |
