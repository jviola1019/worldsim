# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | not evaluable (n = 0 rushed collapses of 75; rushed building-years 2039, unrushed 222583) | not evaluable |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | not evaluable (n = 0 authoritarian, n = 0 democratic) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 4 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 8.54 % (per world: 1.12, 0.80, 8.54, 1.56, 3.45, 0.03 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.737, 0.664, 0.665, 0.697, 0.676, 0.622 (settlements 26, 33, 33, 25, 22, 33) | PASS |

## Collapses per century

- all: 4.17 (75 in 1800 world-years)
- rushed: 0.00
- not rushed: 4.17

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 20676 | 1.62 % |
| chiefdom | 9251 | 0.62 % |
| monarchy | 3720 | 0.00 % |
| oligarchy | 2124 | 0.05 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 0
- planning checks (settlement-years, sampled at year end): 35777; at propensity x pressure >= 1: 291 (0.81 %)
- standing building-years: rushed 2039, unrushed 222583; rushed share 0.91 %
- collapses per 1,000 building-years: rushed 0.000, unrushed 0.337, ratio 0.00
- repairs completed: 2711
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 4.17 %
  - y100: 7.13 %
  - y150: 3.06 %
  - y200: 1.16 %
  - y250: 0.35 %
  - y300: 0.17 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.726 |
| 100 | 0.797 |
| 150 | 0.734 |
| 200 | 0.736 |
| 250 | 0.673 |
| 300 | 0.689 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 2 | 233 | 23 | 3 | (none logged) |
| 3 | 221 | 15 | 1 | (none logged) |
| 4 | 281 | 15 | 4 | (none logged) |
| 5 | 210 | 15 | 1 | (none logged) |
