# Founders audit (round 11, task 4)

Command: `npx tsx scripts/founders-audit.ts 2,10,50,100 clustered,regional,scattered 20 300`. Map 96 x 96, Realistic and Observer presets, 20 seeds (founders-1 to founders-20), 300 years, 260 runs.

## Results

| Cell | N | Spread | Runs | Dies out | Stalls | Grows | Extinction year (median, dead runs) | Population y50 median (p25-p75) | Population y100 median (p25-p75) | Population y300 median (p25-p75) | Nations y300 (median) | Merged-away tribes y300 (median) | Highest era (median) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| N2-clustered | 2 | clustered | 20 | 20/20 | 0/20 | 0/20 | 70 | 3 (1-3) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 |
| N2-regional | 2 | regional | 20 | 20/20 | 0/20 | 0/20 | 53 | 1 (0-1) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 |
| N2-scattered | 2 | scattered | 20 | 20/20 | 0/20 | 0/20 | 47 | 0 (0-1) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 |
| N10-clustered | 10 | clustered | 20 | 3/20 | 0/20 | 17/20 | 153 | 42 (30-51) | 102 (61-141) | 1987 (432-3347) | 5 | 0 | 1 |
| N10-regional | 10 | regional | 20 | 17/20 | 0/20 | 3/20 | 112 | 9 (7-15) | 5 (0-7) | 0 (0-0) | 0 | 3 | 1 |
| N10-scattered | 10 | scattered | 20 | 18/20 | 0/20 | 2/20 | 68 | 3 (2-5) | 0 (0-0) | 0 (0-0) | 0 | 1 | 1 |
| N50-clustered | 50 | clustered | 20 | 0/20 | 0/20 | 20/20 | none | 208 (187-233) | 548 (481-638) | 4978 (4160-6952) | 11 | 0 | 2 |
| N50-regional | 50 | regional | 20 | 0/20 | 0/20 | 20/20 | none | 113 (92-144) | 219 (159-348) | 3620 (2143-5331) | 11 | 15 | 1 |
| N50-scattered | 50 | scattered | 20 | 3/20 | 2/20 | 15/20 | 127 | 62 (49-74) | 86 (30-119) | 1091 (277-2700) | 6 | 23 | 1 |
| N100-clustered | 100 | clustered | 20 | 0/20 | 0/20 | 20/20 | none | 428 (388-459) | 1089 (946-1246) | 9910 (8692-12332) | 19 | 0 | 2 |
| N100-regional | 100 | regional | 20 | 0/20 | 0/20 | 20/20 | none | 302 (261-323) | 746 (565-871) | 8043 (5697-11780) | 20 | 17 | 2 |
| N100-scattered | 100 | scattered | 20 | 0/20 | 0/20 | 20/20 | none | 156 (139-176) | 267 (225-305) | 3723 (2612-5936) | 14 | 54 | 1 |
| observer | 120 (start headcount, median) | observer | 20 | 0/20 | 0/20 | 20/20 | none | 320 (297-338) | 895 (755-1006) | 61449 (47554-78069) | 5 | 0 | 3 |

Observer control: 20 seeds; starting headcount 93 to 129 (median 120). Its N in the classes is its own starting headcount.
Population is countPeoples().people (living civs' people plus band members). Percentiles are type-7 linear. Shares are counts of runs out of the runs in the cell.

## Classes

- dies out: population 0 in any year.
- stalls: alive at year 300 and (population below 2 x N, or compound growth over years 200 to 300 below 0.1 %/yr).
- grows: otherwise.

## Limits

- No genetics beyond the close-kin rule (demography.ts): a lone couple cannot produce children that pair, so N=2 cells are expected to die out by construction. This is the spec's rule, not a simulation gap.
- One map size (96 x 96). Start site: the first river mouth in index order, else the first coastal dry tile. 2 of 20 seeds had no river mouth and used the coast fallback (founders-6, founders-11).
- Not recorded (deviation from the task brief): the year of the first settlement and of the first nation. The snapshots at years 50, 100 and 300 record settlements and nations counts instead.
- Founders are placed in the `young` age band (16 to 25), the AgeBand the brief calls young adult.
- Realistic settings only (real-world rules, natural wildlife, no starting civilizations). Observer is the control.
- Bands split at 90 members (the existing band split rule); band merges inside one civ are not counted as merges.
- Merges are counted as civs ended by "Merged into" (killCiv cause); band merges inside one tribe are not counted.
- These numbers are simulation outputs under these rules. They do not predict real founder events.
