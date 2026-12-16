# Round 11 building-condition audit

Worlds 24 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 0.85 (rushed 0.053 vs unrushed 0.063 per 1,000 building-years; collapses 4 rushed of 949; rushed building-years 75292, unrushed 15089122) | FAIL |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged) | authoritarian 0.812 (n=41) vs democratic 0.821 (n=21039) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 15 failures, 147 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 2.15 % (per world: 0.00, 0.00, 2.15, 0.07, 0.00, 0.00, 0.00, 0.00, 0.13, 0.00, 0.00, 0.01, 0.00, 0.05, 0.01, 0.06, 0.02, 0.00, 0.00, 0.00, 0.00, 0.07, 0.09, 0.14 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.685, 0.669, 0.748, 0.648, 0.694, 0.671, 0.641, 0.623, 0.715, 0.657, 0.704, 0.698, 0.729, 0.714, 0.651, 0.678, 0.687, 0.678, 0.660, 0.672, 0.637, 0.683, 0.701, 0.716 (settlements 23, 8, 4, 26, 16, 12, 4, 7, 25, 9, 30, 15, 26, 45, 5, 34, 26, 23, 25, 33, 9, 29, 26, 14) | PASS |

## Collapses per century

- all: 26.36 (949 in 3600 world-years)
- rushed: 0.11
- not rushed: 26.25

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 73138 | 0.80 % |
| democracy | 51007 | 0.17 % |
| theocracy | 23684 | 0.20 % |
| monarchy | 15044 | 0.21 % |
| federation | 13454 | 0.23 % |
| oligarchy | 9530 | 0.31 % |
| city_state | 942 | 0.88 % |
| tribe | 673 | 0.07 % |
| empire | 413 | 0.00 % |
| junta | 111 | 0.00 % |
| band | 39 | 0.32 % |
| dictatorship | 26 | 0.00 % |

## B1 diagnostics (all worlds)

- rush_start events: 12
- planning checks (settlement-years, sampled at year end): 188061; at propensity x pressure >= 1: 5847 (3.11 %)
- standing building-years: rushed 75292, unrushed 15089122; rushed share 0.50 %
- collapses per 1,000 building-years: rushed 0.053, unrushed 0.063, ratio 0.85
- repairs completed: 366163
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.38 %
  - y100: 0.62 %
  - y150: 0.69 %

## B5 diagnostic: funded settlements at the horizon

A building needs a repair about every 32 years at the default wear; a city repairs one building at a time.

| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |
|---|---|---|---|---|---|---|
| 0 | 0.685 | 23 | 83, 203 | 63 of 2439 (2.58 %) | 1 / 2 / 20 | 241 |
| 1 | 0.669 | 8 | 80, 144 | 22 of 641 (3.43 %) | 1 / 0 / 7 | 256 |
| 2 | 0.748 | 4 | 75, 80 | 16 of 177 (9.04 %) | 0 / 0 / 4 | 225 |
| 3 | 0.648 | 26 | 63, 246 | 55 of 2190 (2.51 %) | 0 / 0 / 26 | 176 |
| 4 | 0.694 | 16 | 88, 163 | 19 of 1416 (1.34 %) | 2 / 0 / 14 | 313 |
| 5 | 0.671 | 12 | 101, 245 | 40 of 1312 (3.05 %) | 0 / 0 / 12 | 301 |
| 6 | 0.641 | 4 | 123, 235 | 11 of 532 (2.07 %) | 0 / 0 / 4 | 366 |
| 7 | 0.623 | 7 | 33, 60 | 35 of 253 (13.83 %) | 2 / 0 / 5 | 114 |
| 8 | 0.715 | 25 | 24, 142 | 8 of 1025 (0.78 %) | 0 / 0 / 25 | 49 |
| 9 | 0.657 | 9 | 88, 160 | 73 of 888 (8.22 %) | 0 / 1 / 8 | 271 |
| 10 | 0.704 | 30 | 37, 231 | 22 of 1714 (1.28 %) | 0 / 0 / 30 | 110 |
| 11 | 0.698 | 15 | 86, 198 | 14 of 1478 (0.95 %) | 2 / 0 / 13 | 290 |
| 12 | 0.729 | 26 | 22, 105 | 21 of 749 (2.80 %) | 0 / 1 / 25 | 49 |
| 13 | 0.714 | 45 | 52, 202 | 19 of 3154 (0.60 %) | 1 / 0 / 44 | 132 |
| 14 | 0.651 | 5 | 61, 136 | 9 of 323 (2.79 %) | 0 / 2 / 3 | 159 |
| 15 | 0.678 | 34 | 41, 190 | 10 of 1966 (0.51 %) | 1 / 1 / 32 | 92 |
| 16 | 0.687 | 26 | 93, 247 | 18 of 2544 (0.71 %) | 0 / 0 / 26 | 308 |
| 17 | 0.678 | 23 | 59, 198 | 81 of 2024 (4.00 %) | 3 / 0 / 20 | 165 |
| 18 | 0.660 | 25 | 86, 226 | 76 of 2520 (3.02 %) | 2 / 0 / 23 | 254 |
| 19 | 0.672 | 33 | 59, 210 | 12 of 2403 (0.50 %) | 0 / 1 / 32 | 141 |
| 20 | 0.637 | 9 | 73, 223 | 3 of 942 (0.32 %) | 0 / 0 / 9 | 231 |
| 21 | 0.683 | 29 | 56, 179 | 19 of 2005 (0.95 %) | 0 / 1 / 28 | 120 |
| 22 | 0.701 | 26 | 52, 286 | 6 of 1940 (0.31 %) | 1 / 0 / 25 | 144 |
| 23 | 0.716 | 14 | 79, 210 | 8 of 1209 (0.66 %) | 0 / 0 / 14 | 298 |

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.753 |
| 100 | 0.674 |
| 150 | 0.686 |

## Transfers and city failures (propensity before and after)

Transfers 147; propensity crosses 1 in 32.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 49 | 40 | 5 | 3 | Ceded in the peace of The Polethane Resource War | 0.800 | 1.040 | yes |
| 0 | 53 | 40 | 3 | 9 | Secession | 1.040 | 0.800 | yes |
| 0 | 133 | 28 | 5 | 6 | Ceded in the peace of The Phebealt Border War | 0.800 | 0.800 | no |
| 1 | 142 | 2 | 1 | 5 | Ceded in the peace of The Glotlylt War of Revenge | 0.800 | 1.040 | yes |
| 2 | 23 | 43 | 6 | 2 | Ceded in the peace of The Tlaskoa Border War | 0.800 | 1.040 | yes |
| 2 | 28 | 43 | 2 | 9 | Secession | 1.040 | 0.800 | yes |
| 2 | 30 | 43 | 9 | 2 | Annexation after defeat | 0.800 | 1.040 | yes |
| 2 | 36 | 30 | 6 | 3 | Ceded in the peace of The Chaikroath Border War | 0.800 | 0.800 | no |
| 2 | 43 | 30 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 2 | 57 | 66 | 1 | 11 | Secession | 0.800 | 0.800 | no |
| 2 | 59 | 66 | 11 | 1 | Annexation after defeat | 0.800 | 0.800 | no |
| 2 | 60 | 66 | 1 | 12 | Secession | 0.800 | 0.800 | no |
| 2 | 64 | 27 | 8 | 1 | Ceded in the peace of The Svyphaex Border War | 0.800 | 0.800 | no |
| 2 | 77 | 30 | 10 | 2 | Annexation after defeat | 0.800 | 1.040 | yes |
| 2 | 77 | 64 | 4 | 13 | Secession | 1.040 | 0.800 | yes |
| 2 | 80 | 30 | 2 | 14 | Secession | 1.040 | 0.800 | yes |
| 2 | 83 | 55 | 4 | 15 | Secession | 1.040 | 0.800 | yes |
| 2 | 84 | 55 | 15 | 4 | Annexation after defeat | 0.800 | 1.040 | yes |
| 2 | 87 | 55 | 4 | 16 | Secession | 1.040 | 1.040 | no |
| 2 | 115 | 67 | 13 | 4 | Ceded in the peace of The Tritlyrn Border War | 0.800 | 1.040 | yes |
| 2 | 130 | 52 | 6 | 17 | Secession | 0.800 | 0.800 | no |
| 3 | 64 | 62 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 3 | 77 | 53 | 1 | 10 | Secession | 0.800 | 0.800 | no |
| 4 | 118 | 31 | 8 | 6 | Annexation after defeat | 0.800 | 1.040 | yes |
| 5 | 86 | 34 | 1 | 9 | Secession | 0.560 | 0.800 | no |
| 6 | 27 | 30 | 2 | 3 | Ceded in the peace of The Weiwiashoth War of Revenge | 0.800 | 0.800 | no |
| 6 | 40 | 30 | 3 | 2 | Ceded in the peace of The Svothceix Resource War | 0.800 | 0.800 | no |
| 6 | 74 | 12 | 3 | 6 | Ceded in the peace of The Flaresh Resource War | 0.800 | 0.800 | no |
| 6 | 81 | 12 | 6 | 9 | Secession | 0.800 | 0.800 | no |
| 7 | 10 | 18 | 5 | 1 | Ceded in the peace of The Chiskialt Border War | 0.800 | 0.800 | no |
| 7 | 12 | 18 | 1 | 9 | Secession | 0.800 | 0.800 | no |
| 7 | 46 | 18 | 9 | 1 | Annexation after defeat | 0.800 | 0.800 | no |
| 7 | 50 | 48 | 6 | 3 | Ceded in the peace of The Roashoam Border War | 1.040 | 0.800 | yes |
| 7 | 51 | 48 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 7 | 59 | 53 | 4 | 11 | Secession | 0.800 | 0.800 | no |
| 7 | 85 | 44 | 5 | 12 | Secession | 0.800 | 0.800 | no |
| 7 | 128 | 48 | 10 | 6 | Annexation after defeat | 0.800 | 1.040 | yes |
| 8 | 57 | 4 | 2 | 7 | Annexation after defeat | 1.040 | 1.040 | no |
| 8 | 57 | 38 | 2 | 7 | Annexation after defeat | 1.040 | 1.040 | no |
| 8 | 57 | 39 | 2 | 7 | Annexation after defeat | 1.040 | 1.040 | no |
| 8 | 60 | 4 | 7 | 9 | Joined the secession | 1.040 | 0.800 | yes |
| 8 | 60 | 38 | 7 | 9 | Secession | 1.040 | 0.800 | yes |
| 8 | 60 | 39 | 7 | 9 | Joined the secession | 1.040 | 0.800 | yes |
| 8 | 62 | 4 | 9 | 7 | Ceded in the peace of The Gaevrio War of Reunification | 0.800 | 1.040 | yes |
| 8 | 62 | 39 | 9 | 7 | Ceded in the peace of The Gaevrio War of Reunification | 0.800 | 1.040 | yes |
| 8 | 64 | 4 | 7 | 10 | Secession | 1.040 | 0.800 | yes |
| 8 | 68 | 21 | 8 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 73 | 29 | 6 | 11 | Joined the secession | 0.800 | 0.800 | no |
| 8 | 73 | 31 | 6 | 11 | Secession | 0.800 | 0.800 | no |
| 8 | 76 | 29 | 11 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 76 | 31 | 11 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 79 | 31 | 6 | 12 | Secession | 0.800 | 0.800 | no |
| 8 | 81 | 31 | 12 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 83 | 4 | 10 | 7 | Annexation after defeat | 0.800 | 1.040 | yes |
| 8 | 83 | 31 | 6 | 13 | Joined the secession | 0.800 | 0.800 | no |
| 8 | 83 | 52 | 6 | 13 | Secession | 0.800 | 0.800 | no |
| 8 | 84 | 4 | 7 | 14 | Secession | 1.040 | 0.800 | yes |
| 8 | 85 | 4 | 14 | 7 | Annexation after defeat | 0.800 | 1.040 | yes |
| 8 | 85 | 31 | 13 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 85 | 52 | 13 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 86 | 31 | 6 | 15 | Joined the secession | 0.800 | 0.800 | no |
| 8 | 86 | 52 | 6 | 15 | Secession | 0.800 | 0.800 | no |
| 8 | 91 | 4 | 7 | 16 | Secession | 1.040 | 0.800 | yes |
| 8 | 97 | 38 | 9 | 16 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 136 | 51 | 4 | 17 | Secession | 0.800 | 0.800 | no |
| 8 | 140 | 38 | 16 | 7 | Ceded in the peace of The Thiogruish War of Revenge | 1.040 | 1.040 | no |
| 9 | 67 | 22 | 6 | 7 | Ceded in the peace of The Hengfeing Border War | 0.800 | 1.040 | yes |
| 9 | 96 | 38 | 8 | 9 | Secession | 0.800 | 0.800 | no |
| 10 | 80 | 55 | 2 | 9 | Secession | 0.800 | 0.800 | no |
| 10 | 93 | 6 | 2 | 10 | Secession | 0.800 | 0.800 | no |
| 10 | 98 | 34 | 5 | 11 | Secession | 0.560 | 0.800 | no |
| 11 | 68 | 55 | 5 | 4 | Ceded in the peace of The Dezhith War of Revenge | 0.800 | 0.800 | no |
| 11 | 72 | 55 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 11 | 139 | 55 | 9 | 5 | Annexation after defeat | 0.800 | 1.040 | yes |
| 12 | 33 | 20 | 7 | 1 | Ceded in the peace of The Zanos Border War | 0.800 | 0.800 | no |
| 12 | 39 | 17 | 6 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 12 | 42 | 17 | 5 | 9 | Secession | 0.800 | 0.800 | no |
| 12 | 86 | 28 | 5 | 3 | Ceded in the peace of The Gearkfio Resource War | 0.800 | 1.040 | yes |
| 12 | 86 | 31 | 5 | 3 | Ceded in the peace of The Gearkfio Resource War | 0.800 | 1.040 | yes |
| 12 | 88 | 28 | 3 | 10 | Joined the secession | 1.040 | 0.800 | yes |
| 12 | 88 | 31 | 3 | 10 | Secession | 1.040 | 0.800 | yes |
| 12 | 110 | 30 | 3 | 11 | Secession | 1.040 | 0.800 | yes |
| 13 | 61 | 29 | 1 | 8 | Ceded in the peace of The Zaflioburg War of Revenge | 0.560 | 0.800 | no |
| 13 | 77 | 57 | 3 | 9 | Secession | 0.800 | 0.800 | no |
| 13 | 117 | 65 | 6 | 10 | Secession | 0.800 | 0.800 | no |
| 14 | 23 | 29 | 8 | 6 | Ceded in the peace of The Wavror Border War | 0.800 | 0.800 | no |
| 14 | 35 | 33 | 1 | 2 | Ceded in the peace of The Vraheatraem Resource War | 0.800 | 0.800 | no |
| 14 | 76 | 34 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 14 | 94 | 41 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 14 | 97 | 19 | 6 | 1 | Ceded in the peace of The Babreith Border War | 0.800 | 0.800 | no |
| 14 | 104 | 21 | 6 | 1 | Ceded in the peace of The Traelltoll Border War | 0.800 | 0.800 | no |
| 14 | 108 | 21 | 1 | 11 | Secession | 0.800 | 0.800 | no |
| 14 | 111 | 43 | 5 | 12 | Secession | 0.800 | 0.800 | no |
| 14 | 112 | 43 | 12 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 14 | 118 | 43 | 5 | 13 | Secession | 0.800 | 0.800 | no |
| 14 | 136 | 40 | 5 | 14 | Secession | 0.800 | 0.800 | no |
| 15 | 28 | 41 | 8 | 1 | Ceded in the peace of The Mezos Border War | 0.800 | 0.800 | no |
| 15 | 28 | 53 | 8 | 1 | Ceded in the peace of The Mezos Border War | 0.800 | 0.800 | no |
| 15 | 30 | 41 | 1 | 9 | Joined the secession | 0.800 | 0.800 | no |
| 15 | 30 | 53 | 1 | 9 | Secession | 0.800 | 0.800 | no |
| 15 | 44 | 59 | 4 | 1 | Ceded in the peace of The Couress Resource War | 0.800 | 0.800 | no |
| 15 | 44 | 64 | 4 | 1 | Ceded in the peace of The Couress Resource War | 0.800 | 0.800 | no |
| 15 | 45 | 59 | 1 | 10 | Secession | 0.800 | 0.800 | no |
| 15 | 45 | 64 | 1 | 10 | Joined the secession | 0.800 | 0.800 | no |
| 15 | 47 | 64 | 10 | 1 | Ceded in the peace of The Skioqueth War of Reunification | 0.800 | 0.800 | no |
| 15 | 82 | 41 | 9 | 2 | Ceded in the peace of The Chykaukin Border War | 0.800 | 0.800 | no |
| 15 | 109 | 57 | 3 | 11 | Secession | 0.800 | 0.800 | no |
| 15 | 111 | 37 | 8 | 3 | Ceded in the peace of The Budriss Resource War | 0.800 | 0.800 | no |
| 16 | 22 | 34 | 5 | 6 | Ceded in the peace of The Gialboush Border War | 0.800 | 0.800 | no |
| 16 | 22 | 36 | 5 | 6 | Ceded in the peace of The Gialboush Border War | 0.800 | 0.800 | no |
| 16 | 25 | 34 | 6 | 9 | Joined the secession | 0.800 | 0.800 | no |
| 16 | 25 | 36 | 6 | 9 | Secession | 0.800 | 0.800 | no |
| 16 | 26 | 28 | 8 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 16 | 27 | 34 | 9 | 10 | Joined the secession | 0.800 | 0.800 | no |
| 16 | 27 | 36 | 9 | 10 | Secession | 0.800 | 0.800 | no |
| 16 | 30 | 34 | 10 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 16 | 30 | 36 | 10 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 16 | 109 | 55 | 5 | 11 | Secession | 0.800 | 0.800 | no |
| 16 | 117 | 41 | 5 | 12 | Secession | 0.800 | 0.800 | no |
| 17 | 82 | 14 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 17 | 117 | 40 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 18 | 82 | 58 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 18 | 90 | 28 | 8 | 10 | Secession | 0.800 | 0.800 | no |
| 18 | 130 | 55 | 7 | 11 | Secession | 0.800 | 0.800 | no |
| 19 | 29 | 6 | 2 | 3 | Ceded in the peace of The Traequis Border War | 0.800 | 0.800 | no |
| 19 | 29 | 29 | 2 | 3 | Ceded in the peace of The Traequis Border War | 0.800 | 0.800 | no |
| 19 | 35 | 6 | 3 | 9 | Secession | 0.800 | 0.800 | no |
| 19 | 53 | 6 | 9 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 19 | 55 | 6 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 19 | 137 | 28 | 1 | 11 | Secession | 0.800 | 0.560 | no |
| 19 | 138 | 28 | 11 | 1 | Annexation after defeat | 0.560 | 0.800 | no |
| 20 | 57 | 29 | 6 | 3 | Ceded in the peace of The Cuidrouss Border War | 0.800 | 0.800 | no |
| 20 | 57 | 42 | 6 | 3 | Ceded in the peace of The Cuidrouss Border War | 0.800 | 0.800 | no |
| 20 | 57 | 44 | 6 | 3 | Ceded in the peace of The Cuidrouss Border War | 0.800 | 0.800 | no |
| 20 | 62 | 21 | 6 | 1 | Ceded in the peace of The Druimbroam War of Revenge | 0.800 | 0.560 | no |
| 21 | 12 | 36 | 7 | 2 | Ceded in the peace of The Shiopepiard Border War | 0.560 | 0.800 | no |
| 21 | 14 | 36 | 2 | 9 | Secession | 0.800 | 0.800 | no |
| 21 | 21 | 35 | 2 | 6 | Ceded in the peace of The Vrauthpolis Border War | 0.800 | 0.560 | no |
| 21 | 24 | 36 | 9 | 7 | Annexation after defeat | 0.800 | 0.560 | no |
| 21 | 50 | 44 | 7 | 2 | Ceded in the peace of The Fiochio Border War | 0.800 | 0.800 | no |
| 21 | 130 | 36 | 7 | 1 | Ceded in the peace of The Jeadal Border War | 0.800 | 0.800 | no |
| 21 | 140 | 6 | 2 | 3 | Ceded in the peace of The Glioshiox Border War | 0.800 | 0.800 | no |
| 22 | 27 | 37 | 8 | 3 | Ceded in the peace of The Grolvreast Border War | 0.800 | 0.800 | no |
| 22 | 84 | 47 | 8 | 9 | Secession | 0.800 | 0.800 | no |
| 22 | 85 | 47 | 9 | 8 | Annexation after defeat | 0.800 | 0.800 | no |
| 22 | 110 | 48 | 4 | 10 | Secession | 0.800 | 0.800 | no |
| 23 | 42 | 25 | 8 | 3 | Ceded in the peace of The Gloaltsaern Resource War | 0.800 | 0.800 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 2 | 129 | 55 | 16 | (none logged) |
| 7 | 63 | 37 | 6 | (none logged) |
| 7 | 83 | 36 | 6 | (none logged) |
| 8 | 34 | 5 | 2 | (none logged) |
| 8 | 109 | 39 | 7 | (none logged) |
| 8 | 114 | 29 | 6 | (none logged) |
| 10 | 144 | 6 | 10 | (none logged) |
| 11 | 105 | 54 | 3 | (none logged) |
| 12 | 130 | 30 | 11 | (none logged) |
| 13 | 91 | 57 | 9 | (none logged) |
| 13 | 134 | 22 | 7 | (none logged) |
| 18 | 121 | 26 | 8 | (none logged) |
| 18 | 128 | 28 | 10 | (none logged) |
| 22 | 124 | 47 | 8 | (none logged) |
| 22 | 147 | 36 | 8 | (none logged) |
