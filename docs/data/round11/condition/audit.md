# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | not evaluable (n = 0 rushed collapses of 62; rushed building-years 0, unrushed 217858) | not evaluable |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | not evaluable (n = 0 authoritarian, n = 0 democratic) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 5 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 4.65 % (per world: 1.49, 0.36, 2.76, 0.55, 4.65, 0.06 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.718, 0.717, 0.648, 0.697, 0.703, 0.673 (settlements 35, 34, 15, 36, 32, 31) | PASS |

## Collapses per century

- all: 3.44 (62 in 1800 world-years)
- rushed: 0.00
- not rushed: 3.44

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 19683 | 0.00 % |
| chiefdom | 11093 | 0.00 % |
| monarchy | 2393 | 0.00 % |
| oligarchy | 2233 | 0.00 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 35408; at propensity x pressure >= 1: 0 (0.00 %)
- standing building-years: rushed 0, unrushed 217858; rushed share 0.00 %
- collapses per 1,000 building-years: rushed n/a, unrushed 0.285, ratio n/a
- repairs completed: 2931
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.00 %
  - y100: 0.00 %
  - y150: 0.00 %
  - y200: 0.00 %
  - y250: 0.00 %
  - y300: 0.00 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.732 |
| 100 | 0.799 |
| 150 | 0.719 |
| 200 | 0.695 |
| 250 | 0.682 |
| 300 | 0.690 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 217 | 15 | 1 | (none logged) |
| 1 | 243 | 9 | 5 | (none logged) |
| 2 | 172 | 12 | 4 | (none logged) |
| 3 | 192 | 9 | 1 | (none logged) |
| 4 | 163 | 9 | 2 | (none logged) |
