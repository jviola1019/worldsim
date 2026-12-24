# Round 11 building-condition audit

Worlds 24 x 150 years, Observer start at era 1, 128x128, seeds cond-a..cond-f.

## Acceptance bands (fixed before the run)

| Band | Requirement | Measured | Result |
|---|---|---|---|
| B1 | rushed buildings collapse at least 2x as often as unrushed ones (collapse hazard per standing building-year, rushed against not; numerator = collapse events over the run, denominator = year-end samples; owner 2026-12-03) | ratio 7.07 (rushed 0.460 vs unrushed 0.065 per 1,000 building-years; collapses 20 rushed of 1004; rushed building-years 43510, unrushed 15138722) | PASS |
| B2 | mean rushPropensity of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies (superseded 2026-12-14: the owner made the lean ethos-only, R-C7, so government form no longer enters it; reported, not judged) | authoritarian 0.849 (n=79) vs democratic 0.804 (n=20765) | not evaluable |
| B3 | at least one city failure or transfer across the worlds | 15 failures, 135 transfers | PASS |
| B4 | no world loses more than 10 % of housing to condFactor alone | worst world 1.60 % (per world: 0.53, 0.06, 0.00, 0.00, 0.26, 0.00, 0.00, 0.00, 0.01, 0.06, 0.51, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 0.00, 1.60, 0.00, 0.13, 0.07, 0.04 %) | PASS |
| B5 | funded cities hold Fair: mean condition of settlements in nations at or above defaultInfraShare is at least 0.5 at the horizon, in every world (funded = share at the horizon, endpoint selection; owner 2026-12-03) | per world: 0.656, 0.691, 0.674, 0.700, 0.697, 0.690, 0.583, 0.643, 0.716, 0.729, 0.681, 0.655, 0.701, 0.700, 0.635, 0.687, 0.703, 0.708, 0.636, 0.662, 0.683, 0.740, 0.670, 0.652 (settlements 21, 25, 38, 27, 20, 22, 8, 10, 36, 13, 23, 10, 25, 38, 3, 6, 17, 38, 10, 38, 9, 5, 17, 16) | PASS |

## Collapses per century

- all: 27.89 (1004 in 3600 world-years)
- rushed: 0.56
- not rushed: 27.33

## Rushed share by government form (mean over city-years)

| Form | City-years | Mean rushed share |
|---|---|---|
| republic | 81438 | 0.50 % |
| democracy | 38653 | 0.12 % |
| federation | 20567 | 0.20 % |
| theocracy | 16710 | 0.04 % |
| monarchy | 16030 | 0.49 % |
| oligarchy | 11127 | 0.25 % |
| city_state | 1081 | 0.13 % |
| empire | 574 | 0.37 % |
| tribe | 317 | 0.00 % |
| junta | 251 | 0.24 % |
| dictatorship | 31 | 0.00 % |
| band | 28 | 0.37 % |

## B1 diagnostics (all worlds)

- rush_start events: 14
- planning checks (settlement-years, sampled at year end): 186807; at propensity x pressure >= 1: 4356 (2.33 %)
- standing building-years: rushed 43510, unrushed 15138722; rushed share 0.29 %
- collapses per 1,000 building-years: rushed 0.460, unrushed 0.065, ratio 7.07
- repairs completed: 361630
- rushed share of standing buildings by year (worlds pooled, every 50 years):
  - y50: 0.22 %
  - y100: 0.33 %
  - y150: 0.38 %

## B5 diagnostic: funded settlements at the horizon

A building needs a repair about every 32 years at the default wear; a city repairs one building at a time.

| World | Settlement-mean cond | Cities | Buildings (median, max) | Below condRepair | Slot repair / build / idle | Repairs per city (median) |
|---|---|---|---|---|---|---|
| 0 | 0.656 | 21 | 52, 211 | 107 of 1601 (6.68 %) | 0 / 5 / 16 | 131 |
| 1 | 0.691 | 25 | 48, 191 | 8 of 1531 (0.52 %) | 1 / 0 / 24 | 101 |
| 2 | 0.674 | 38 | 53, 230 | 35 of 2619 (1.34 %) | 1 / 1 / 36 | 107 |
| 3 | 0.700 | 27 | 53, 245 | 28 of 2132 (1.31 %) | 1 / 0 / 26 | 169 |
| 4 | 0.697 | 20 | 53, 204 | 35 of 1453 (2.41 %) | 0 / 0 / 20 | 193 |
| 5 | 0.690 | 22 | 58, 208 | 8 of 1838 (0.44 %) | 0 / 1 / 21 | 170 |
| 6 | 0.583 | 8 | 83, 134 | 5 of 551 (0.91 %) | 1 / 0 / 7 | 228 |
| 7 | 0.643 | 10 | 109, 220 | 5 of 1140 (0.44 %) | 0 / 0 / 10 | 286 |
| 8 | 0.716 | 36 | 24, 155 | 20 of 1516 (1.32 %) | 2 / 1 / 33 | 50 |
| 9 | 0.729 | 13 | 77, 249 | 0 of 1324 (0.00 %) | 0 / 0 / 13 | 190 |
| 10 | 0.681 | 23 | 80, 265 | 24 of 2135 (1.12 %) | 2 / 5 / 16 | 245 |
| 11 | 0.655 | 10 | 108, 213 | 0 of 971 (0.00 %) | 0 / 0 / 10 | 303 |
| 12 | 0.701 | 25 | 29, 148 | 34 of 1042 (3.26 %) | 0 / 1 / 24 | 57 |
| 13 | 0.700 | 38 | 54, 154 | 4 of 2408 (0.17 %) | 0 / 0 / 38 | 149 |
| 14 | 0.635 | 3 | 89, 141 | 11 of 265 (4.15 %) | 0 / 0 / 3 | 276 |
| 15 | 0.687 | 6 | 144, 215 | 0 of 701 (0.00 %) | 0 / 0 / 6 | 389 |
| 16 | 0.703 | 17 | 66, 215 | 6 of 1484 (0.40 %) | 0 / 0 / 17 | 185 |
| 17 | 0.708 | 38 | 71, 219 | 59 of 3085 (1.91 %) | 1 / 1 / 36 | 214 |
| 18 | 0.636 | 10 | 156, 219 | 6 of 1338 (0.45 %) | 1 / 0 / 9 | 398 |
| 19 | 0.662 | 38 | 68, 242 | 255 of 3004 (8.49 %) | 1 / 4 / 33 | 138 |
| 20 | 0.683 | 9 | 64, 164 | 22 of 687 (3.20 %) | 1 / 0 / 8 | 132 |
| 21 | 0.740 | 5 | 14, 193 | 1 of 318 (0.31 %) | 0 / 1 / 4 | 28 |
| 22 | 0.670 | 17 | 85, 174 | 62 of 1513 (4.10 %) | 2 / 0 / 15 | 240 |
| 23 | 0.652 | 16 | 87, 278 | 7 of 1624 (0.43 %) | 0 / 3 / 13 | 151 |

## Mean city condition over time (mean over worlds)

| Year | Mean cond |
|---|---|
| 50 | 0.755 |
| 100 | 0.674 |
| 150 | 0.694 |

## Transfers and city failures (propensity before and after)

Transfers 135; propensity crosses 1 in 27.

| World | Year | Settlement | From civ | To civ | Cause | Propensity before | Propensity after | Crosses 1 |
|---|---|---|---|---|---|---|---|---|
| 0 | 131 | 40 | 2 | 3 | Ceded in the peace of The Beboallgell Resource War | 1.040 | 0.560 | yes |
| 0 | 131 | 46 | 2 | 3 | Ceded in the peace of The Beboallgell Resource War | 1.040 | 0.560 | yes |
| 0 | 132 | 13 | 4 | 6 | Ceded in the peace of The Buisbui Border War | 0.800 | 0.800 | no |
| 0 | 133 | 40 | 3 | 9 | Secession | 0.560 | 0.800 | no |
| 0 | 133 | 46 | 3 | 9 | Joined the secession | 0.560 | 0.800 | no |
| 1 | 60 | 3 | 1 | 3 | Ceded in the peace of The Vouvang Border War | 0.800 | 0.800 | no |
| 1 | 60 | 6 | 1 | 3 | Ceded in the peace of The Vouvang Border War | 0.800 | 0.800 | no |
| 1 | 72 | 56 | 7 | 9 | Secession | 0.560 | 0.800 | no |
| 1 | 113 | 58 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 2 | 49 | 34 | 7 | 1 | Ceded in the peace of The Quusvaix Border War | 0.800 | 0.800 | no |
| 2 | 72 | 52 | 5 | 9 | Secession | 0.800 | 0.800 | no |
| 2 | 73 | 52 | 9 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 2 | 80 | 52 | 5 | 10 | Secession | 0.800 | 0.800 | no |
| 2 | 84 | 52 | 10 | 3 | Annexation after defeat | 0.800 | 1.040 | yes |
| 2 | 114 | 31 | 7 | 1 | Ceded in the peace of The Stustor Resource War | 0.800 | 0.800 | no |
| 2 | 115 | 31 | 1 | 11 | Secession | 0.800 | 0.800 | no |
| 3 | 70 | 53 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 3 | 80 | 64 | 4 | 10 | Secession | 0.800 | 0.800 | no |
| 4 | 27 | 19 | 4 | 1 | Ceded in the peace of The Teaxdoax War of Revenge | 0.560 | 1.040 | yes |
| 4 | 29 | 11 | 2 | 1 | Ceded in the peace of The Kreahaujau Border War | 0.800 | 1.040 | yes |
| 4 | 29 | 19 | 1 | 9 | Secession | 1.040 | 0.800 | yes |
| 4 | 36 | 25 | 6 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 4 | 37 | 25 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 4 | 96 | 43 | 4 | 2 | Ceded in the peace of The Stolean War of Revenge | 0.560 | 0.800 | no |
| 4 | 148 | 17 | 4 | 1 | Ceded in the peace of The Beijauk War of Revenge | 0.560 | 1.040 | yes |
| 4 | 149 | 17 | 1 | 11 | Secession | 1.040 | 0.800 | yes |
| 5 | 13 | 32 | 2 | 6 | Ceded in the peace of The Chuikill Border War | 0.800 | 1.040 | yes |
| 5 | 33 | 47 | 5 | 4 | Ceded in the peace of The Pamegaung Border War | 0.800 | 0.800 | no |
| 5 | 40 | 6 | 2 | 7 | Ceded in the peace of The Shashilound War of Revenge | 0.800 | 0.800 | no |
| 5 | 40 | 43 | 2 | 7 | Ceded in the peace of The Shashilound War of Revenge | 0.800 | 0.800 | no |
| 5 | 41 | 43 | 7 | 9 | Secession | 0.800 | 0.800 | no |
| 5 | 77 | 23 | 8 | 7 | Ceded in the peace of The Chemesos War of Revenge | 0.800 | 0.800 | no |
| 5 | 127 | 23 | 7 | 8 | Ceded in the peace of The Tluitlok War of Revenge | 0.800 | 0.800 | no |
| 6 | 28 | 14 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 6 | 33 | 42 | 3 | 6 | Ceded in the peace of The Bachiachiam Border War | 1.040 | 0.800 | yes |
| 6 | 33 | 45 | 3 | 6 | Ceded in the peace of The Bachiachiam Border War | 1.040 | 0.800 | yes |
| 6 | 72 | 25 | 8 | 4 | Annexation after defeat | 0.800 | 0.800 | no |
| 6 | 120 | 50 | 6 | 10 | Secession | 0.800 | 0.800 | no |
| 7 | 9 | 26 | 6 | 2 | Ceded in the peace of The Brugane Border War | 0.800 | 0.800 | no |
| 7 | 43 | 23 | 7 | 2 | Annexation after defeat | 0.800 | 0.800 | no |
| 7 | 133 | 34 | 6 | 9 | Secession | 0.800 | 0.800 | no |
| 7 | 133 | 35 | 6 | 9 | Joined the secession | 0.800 | 0.800 | no |
| 7 | 135 | 34 | 9 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 7 | 135 | 35 | 9 | 6 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 59 | 25 | 8 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 8 | 76 | 9 | 3 | 9 | Secession | 0.800 | 0.800 | no |
| 8 | 100 | 46 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 8 | 133 | 52 | 2 | 11 | Secession | 0.800 | 0.800 | no |
| 8 | 145 | 49 | 2 | 12 | Secession | 0.800 | 0.800 | no |
| 9 | 87 | 32 | 8 | 9 | Secession | 1.040 | 0.800 | yes |
| 10 | 8 | 25 | 7 | 3 | Ceded in the peace of The Thoshesard Border War | 0.560 | 0.800 | no |
| 10 | 61 | 2 | 1 | 9 | Secession | 0.800 | 0.800 | no |
| 10 | 63 | 2 | 9 | 2 | Annexation after defeat | 0.800 | 0.800 | no |
| 10 | 81 | 34 | 5 | 1 | Ceded in the peace of The Neareos Resource War | 0.800 | 0.800 | no |
| 10 | 85 | 34 | 1 | 10 | Secession | 0.800 | 0.800 | no |
| 10 | 118 | 34 | 10 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 11 | 95 | 3 | 1 | 8 | Ceded in the peace of The Tlaillquo Border War | 0.560 | 1.040 | yes |
| 12 | 34 | 26 | 8 | 1 | Ceded in the peace of The Poathoaxpa War of Revenge | 1.040 | 0.800 | yes |
| 12 | 100 | 12 | 3 | 9 | Secession | 0.560 | 0.800 | no |
| 13 | 77 | 46 | 3 | 1 | Ceded in the peace of The Skyxpheana War of Revenge | 1.040 | 0.560 | yes |
| 13 | 77 | 53 | 3 | 1 | Ceded in the peace of The Skyxpheana War of Revenge | 1.040 | 0.560 | yes |
| 14 | 81 | 45 | 4 | 3 | Ceded in the peace of The Cainstais Border War | 1.040 | 0.560 | yes |
| 14 | 133 | 37 | 4 | 9 | Secession | 1.040 | 0.800 | yes |
| 15 | 71 | 29 | 3 | 2 | Ceded in the peace of The Chiotiorn War of Revenge | 0.800 | 0.800 | no |
| 15 | 85 | 23 | 7 | 1 | Ceded in the peace of The Kyzor War of Revenge | 0.560 | 0.800 | no |
| 15 | 125 | 7 | 2 | 8 | Ceded in the peace of The Ziaciok Border War | 0.800 | 0.800 | no |
| 16 | 43 | 26 | 8 | 4 | Annexation after defeat | 0.800 | 0.800 | no |
| 16 | 52 | 26 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 16 | 55 | 10 | 3 | 1 | Ceded in the peace of The Hestekesh Resource War | 0.800 | 0.560 | no |
| 16 | 55 | 26 | 9 | 4 | Annexation after defeat | 0.800 | 0.800 | no |
| 16 | 56 | 26 | 4 | 10 | Secession | 0.800 | 0.800 | no |
| 16 | 65 | 43 | 2 | 5 | Ceded in the peace of The Poazuist Border War | 0.560 | 1.040 | yes |
| 16 | 68 | 34 | 7 | 4 | Ceded in the peace of The Nasanggad Border War | 0.800 | 0.800 | no |
| 16 | 109 | 17 | 5 | 1 | Ceded in the peace of The Quupuik Border War | 1.040 | 0.560 | yes |
| 16 | 111 | 16 | 5 | 1 | Ceded in the peace of The Sulundmor Border War | 1.040 | 0.560 | yes |
| 16 | 111 | 17 | 1 | 11 | Secession | 0.560 | 0.800 | no |
| 16 | 121 | 39 | 4 | 2 | Ceded in the peace of The Yoltburg Resource War | 1.040 | 0.560 | yes |
| 16 | 143 | 29 | 7 | 4 | Ceded in the peace of The Dudun War of Revenge | 0.800 | 1.040 | yes |
| 17 | 29 | 20 | 6 | 3 | Ceded in the peace of The Eiheisor Border War | 0.800 | 0.800 | no |
| 17 | 29 | 33 | 6 | 9 | Secession | 0.800 | 0.800 | no |
| 17 | 33 | 20 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 17 | 37 | 36 | 1 | 8 | Ceded in the peace of The Quanipolis Resource War | 1.040 | 0.800 | yes |
| 17 | 58 | 21 | 7 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 17 | 58 | 22 | 7 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 17 | 58 | 23 | 7 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 17 | 58 | 46 | 7 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 17 | 61 | 21 | 5 | 11 | Secession | 0.800 | 0.800 | no |
| 17 | 61 | 46 | 5 | 11 | Joined the secession | 0.800 | 0.800 | no |
| 17 | 62 | 48 | 4 | 6 | Ceded in the peace of The Chuishton Border War | 0.800 | 0.800 | no |
| 17 | 71 | 19 | 6 | 2 | Ceded in the peace of The Vreicha War of Revenge | 0.800 | 0.800 | no |
| 17 | 96 | 23 | 5 | 12 | Secession | 0.800 | 0.800 | no |
| 17 | 128 | 20 | 10 | 3 | Annexation after defeat | 0.800 | 0.800 | no |
| 17 | 143 | 54 | 2 | 13 | Secession | 0.800 | 0.800 | no |
| 17 | 146 | 12 | 4 | 3 | Ceded in the peace of The Wostbei Border War | 1.040 | 0.800 | yes |
| 18 | 9 | 14 | 5 | 7 | Ceded in the peace of The Choushou Border War | 0.560 | 0.800 | no |
| 18 | 15 | 38 | 4 | 2 | Ceded in the peace of The Tlaurnheim Border War | 0.800 | 0.560 | no |
| 18 | 16 | 38 | 2 | 9 | Secession | 0.560 | 0.800 | no |
| 18 | 22 | 20 | 6 | 3 | Ceded in the peace of The Zassyosh Resource War | 0.800 | 0.800 | no |
| 18 | 145 | 29 | 6 | 2 | Ceded in the peace of The Tuishkain War of Revenge | 0.800 | 0.560 | no |
| 18 | 147 | 29 | 2 | 10 | Secession | 0.560 | 0.800 | no |
| 19 | 33 | 26 | 5 | 7 | Ceded in the peace of The Gleilloth Border War | 0.800 | 0.800 | no |
| 19 | 33 | 30 | 5 | 7 | Ceded in the peace of The Gleilloth Border War | 0.800 | 0.800 | no |
| 19 | 33 | 47 | 5 | 7 | Ceded in the peace of The Gleilloth Border War | 0.800 | 0.800 | no |
| 19 | 35 | 30 | 7 | 9 | Secession | 0.800 | 0.800 | no |
| 19 | 37 | 26 | 7 | 10 | Secession | 0.800 | 0.800 | no |
| 19 | 37 | 47 | 7 | 10 | Joined the secession | 0.800 | 0.800 | no |
| 19 | 51 | 27 | 1 | 6 | Ceded in the peace of The Vruiswill Resource War | 0.800 | 0.800 | no |
| 19 | 51 | 44 | 1 | 6 | Ceded in the peace of The Vruiswill Resource War | 0.800 | 0.800 | no |
| 19 | 53 | 27 | 6 | 11 | Secession | 0.800 | 0.800 | no |
| 19 | 85 | 57 | 5 | 12 | Secession | 0.800 | 0.800 | no |
| 19 | 86 | 57 | 12 | 5 | Annexation after defeat | 0.800 | 1.040 | yes |
| 19 | 101 | 27 | 11 | 8 | Annexation after defeat | 0.800 | 0.800 | no |
| 19 | 116 | 62 | 2 | 13 | Secession | 0.800 | 0.800 | no |
| 20 | 11 | 3 | 1 | 4 | Ceded in the peace of The Kheateam Border War | 0.560 | 0.800 | no |
| 20 | 12 | 3 | 4 | 9 | Secession | 0.800 | 0.800 | no |
| 20 | 14 | 3 | 9 | 7 | Annexation after defeat | 0.800 | 0.800 | no |
| 20 | 31 | 26 | 8 | 5 | Annexation after defeat | 0.800 | 0.800 | no |
| 20 | 45 | 44 | 3 | 5 | Ceded in the peace of The Meamekdun Resource War | 0.800 | 0.800 | no |
| 20 | 45 | 45 | 3 | 5 | Ceded in the peace of The Meamekdun Resource War | 0.800 | 0.800 | no |
| 20 | 67 | 33 | 3 | 6 | Ceded in the peace of The Zheawyn Border War | 0.800 | 0.560 | no |
| 20 | 125 | 54 | 3 | 10 | Secession | 0.800 | 0.800 | no |
| 20 | 126 | 16 | 4 | 7 | Ceded in the peace of The Brelath Border War | 0.800 | 0.800 | no |
| 21 | 47 | 29 | 2 | 3 | Ceded in the peace of The Khatapolis Border War | 0.800 | 1.040 | yes |
| 21 | 50 | 25 | 8 | 9 | Secession | 0.800 | 0.800 | no |
| 21 | 50 | 42 | 8 | 2 | Ceded in the peace of The Phoatlenoaz Border War | 0.800 | 0.800 | no |
| 21 | 51 | 25 | 9 | 2 | Annexation after defeat | 0.800 | 0.800 | no |
| 22 | 32 | 25 | 8 | 5 | Ceded in the peace of The Foatiasvand Border War | 0.800 | 0.800 | no |
| 22 | 33 | 25 | 5 | 9 | Secession | 0.800 | 0.800 | no |
| 22 | 39 | 4 | 1 | 4 | Ceded in the peace of The Jokrazara Border War | 0.560 | 0.800 | no |
| 22 | 89 | 4 | 4 | 1 | Ceded in the peace of The Yazaenara War of Revenge | 0.800 | 0.560 | no |
| 22 | 94 | 34 | 2 | 10 | Secession | 0.800 | 0.800 | no |
| 23 | 107 | 50 | 4 | 9 | Secession | 0.560 | 0.800 | no |
| 23 | 108 | 50 | 9 | 4 | Annexation after defeat | 0.800 | 0.560 | no |
| 23 | 116 | 50 | 4 | 10 | Secession | 0.560 | 0.800 | no |
| 23 | 121 | 55 | 7 | 11 | Secession | 0.800 | 0.800 | no |

| World | Year | Settlement | Civ | Cause |
|---|---|---|---|---|
| 7 | 132 | 43 | 3 | (none logged) |
| 8 | 117 | 46 | 10 | (none logged) |
| 8 | 124 | 9 | 9 | (none logged) |
| 10 | 109 | 19 | 5 | (none logged) |
| 10 | 140 | 5 | 2 | (none logged) |
| 12 | 119 | 43 | 3 | (none logged) |
| 12 | 142 | 12 | 9 | (none logged) |
| 13 | 141 | 25 | 7 | (none logged) |
| 17 | 43 | 33 | 9 | (none logged) |
| 17 | 140 | 23 | 12 | (none logged) |
| 18 | 76 | 25 | 8 | (none logged) |
| 19 | 136 | 62 | 13 | (none logged) |
| 21 | 116 | 26 | 8 | (none logged) |
| 23 | 61 | 24 | 8 | (none logged) |
| 23 | 144 | 50 | 10 | (none logged) |
