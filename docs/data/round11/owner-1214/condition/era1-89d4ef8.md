# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 3.90 (rushed 0.960 vs unrushed 0.246 per 1,000 building-years; collapses 6 rushed of 56; rushed building-years 6253, unrushed 203468) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged) | not evaluable (n = 0 authoritarian, n = 0 democratic) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 7 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 4.09 % (per world: 0.31, 0.04, 1.63, 0.05, 4.09, 0.09 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.733, 0.778, 0.659, 0.723, 0.730, 0.723 (settlements 33, 37, 33, 24, 13, 26) | PASS |

## Collapses per century

- all: 3.11 (56 in 1800 world-years)
- rushed: 0.33
- not rushed: 2.78

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 20915 | 4.17 % |
| chiefdom | 9184 | 1.85 % |
| oligarchy | 3850 | 0.14 % |
| monarchy | 1376 | 0.26 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 2
- planning checks (settlement-years, sampled at year end): 35331; at propensity x pressure >= 1: 1093 (3.09 %)
- standing building-years: rushed 6253, unrushed 203468; rushed share 2.98 %
- collapses per 1,000 building-years: rushed 0.960, unrushed 0.246, ratio 3.90
- repairs completed: 3267
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 16.43 %
  - y100: 18.13 %
  - y150: 9.25 %
  - y200: 3.27 %
  - y250: 1.99 %
  - y300: 1.13 %

## B5 diagnostic: funded settlements at the horizon

A building needs a repair about every 32 years at the default wear; a city repairs one building at a time.

| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |
|---|---|---|---|---|---|---|
| 0 | 0.733 | 33 | 9, 84 | 23 of 551 (4.17 %) | 0 / 8 / 25 | 9 |
| 1 | 0.778 | 37 | 9, 68 | 13 of 457 (2.84 %) | 1 / 7 / 29 | 7 |
| 2 | 0.659 | 33 | 5, 52 | 30 of 327 (9.17 %) | 0 / 12 / 21 | 4 |
| 3 | 0.723 | 24 | 12, 78 | 9 of 462 (1.95 %) | 1 / 4 / 19 | 12 |
| 4 | 0.730 | 13 | 5, 27 | 9 of 101 (8.91 %) | 0 / 1 / 12 | 4 |
| 5 | 0.723 | 26 | 8, 84 | 43 of 412 (10.44 %) | 1 / 4 / 21 | 6 |

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.713 |
| 100 | 0.772 |
| 150 | 0.739 |
| 200 | 0.714 |
| 250 | 0.707 |
| 300 | 0.722 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 1 | 257 | 9 | 5 | (none logged) |
| 1 | 280 | 12 | 4 | (none logged) |
| 2 | 231 | 17 | 4 | (none logged) |
| 2 | 261 | 19 | 3 | (none logged) |
| 3 | 188 | 13 | 5 | (none logged) |
| 4 | 258 | 18 | 3 | (none logged) |
| 5 | 205 | 6 | 4 | (none logged) |
