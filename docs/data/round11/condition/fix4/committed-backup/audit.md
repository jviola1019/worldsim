# Round 11 building-condition audit

Worlds 6 x 300 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; owner 2026-12-03) | ratio 11.58 (rushed 3.192 vs unrushed 0.276 per 1,000 building-years; collapses 11 rushed of 76; rushed building-years 3446, unrushed 235826) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies | n/a (authoritarian n=0, democratic n=0) | FAIL |
| B3 | at least one city failure or transfer across the worlds | 7 failures, 0 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 4.11 % (per world: 0.77, 0.44, 0.86, 0.09, 4.11, 0.22 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (owner 2026-12-03) | per world: 0.682, 0.744, 0.686, 0.695, 0.682, 0.703 (settlements 23, 29, 37, 23, 30, 46) | PASS |

## Collapses per century

- all: 4.22 (76 in 1800 world-years)
- rushed: 0.61
- not rushed: 3.61

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| tribe | 18475 | 1.69 % |
| chiefdom | 8985 | 1.64 % |
| oligarchy | 4265 | 0.66 % |
| monarchy | 3134 | 1.03 % |
| band | 6 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 2
- planning checks (settlement-years, sampled at year end): 34865; at propensity x pressure >= 1: 1361 (3.90 %)
- standing building-years: rushed 3446, unrushed 235826; rushed share 1.44 %
- collapses per 1,000 building-years: rushed 3.192, unrushed 0.276, ratio 11.58
- repairs completed: 3291
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 2.38 %
  - y100: 4.40 %
  - y150: 2.50 %
  - y200: 0.90 %
  - y250: 1.64 %
  - y300: 1.35 %

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.709 |
| 100 | 0.795 |
| 150 | 0.708 |
| 200 | 0.727 |
| 250 | 0.686 |
| 300 | 0.685 |

## Transfers and city failures (propensity before and after)

Transfers 0; propensity crosses 1 in 0.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 0 | 165 | 2 | 1 | (none logged) |
| 0 | 255 | 21 | 4 | (none logged) |
| 0 | 259 | 19 | 4 | (none logged) |
| 1 | 243 | 15 | 2 | (none logged) |
| 3 | 219 | 12 | 4 | (none logged) |
| 5 | 241 | 12 | 3 | (none logged) |
| 5 | 250 | 20 | 2 | (none logged) |
