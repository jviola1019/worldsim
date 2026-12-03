# Founders audit (round 11, task 4)

Command: `npx tsx scripts/founders-audit.ts 2,10,50,100 clustered,regional,scattered 20 300`. Map 96 x 96, Realistic and Observer presets, 20 seeds (founders-1 to founders-20), 300 years, 260 runs.

## Results

| Cell | N | Spread | Runs | Dies out | Stalls | Grows | Extinction year (median, dead runs) | Population y50 median (p25-p75) | Population y100 median (p25-p75) | Population y300 median (p25-p75) | Nations y300 (median) | Merged-away tribes y300 (median) | Highest era (median) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| N2-clustered | 2 | clustered | 20 | 20/20 | 0/20 | 0/20 | 71 | 5 (2-7) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 |
| N2-regional | 2 | regional | 20 | 20/20 | 0/20 | 0/20 | 53 | 2 (0-2) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 |
| N2-scattered | 2 | scattered | 20 | 20/20 | 0/20 | 0/20 | 47 | 0 (0-2) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 |
| N10-clustered | 10 | clustered | 20 | 3/20 | 0/20 | 17/20 | 153 | 83 (61-100) | 196 (120-281) | 2051 (512-4466) | 5 | 0 | 1 |
| N10-regional | 10 | regional | 20 | 17/20 | 0/20 | 3/20 | 112 | 18 (14-29) | 9 (0-15) | 0 (0-0) | 0 | 3 | 1 |
| N10-scattered | 10 | scattered | 20 | 18/20 | 0/20 | 2/20 | 69 | 6 (6-11) | 0 (0-1) | 0 (0-0) | 0 | 1 | 1 |
| N50-clustered | 50 | clustered | 20 | 0/20 | 0/20 | 20/20 | none | 415 (376-467) | 954 (812-1165) | 5244 (4505-7499) | 11 | 0 | 2 |
| N50-regional | 50 | regional | 20 | 0/20 | 0/20 | 20/20 | none | 221 (182-289) | 411 (304-664) | 4651 (2307-6374) | 11 | 15 | 1 |
| N50-scattered | 50 | scattered | 20 | 3/20 | 2/20 | 15/20 | 128 | 124 (94-147) | 162 (55-230) | 1375 (277-3104) | 6 | 23 | 1 |
| N100-clustered | 100 | clustered | 20 | 0/20 | 0/20 | 20/20 | none | 854 (775-927) | 1826 (1541-2207) | 10430 (9090-12958) | 19 | 0 | 2 |
| N100-regional | 100 | regional | 20 | 0/20 | 0/20 | 20/20 | none | 597 (520-642) | 1205 (925-1470) | 8866 (6073-12833) | 20 | 17 | 2 |
| N100-scattered | 100 | scattered | 20 | 0/20 | 0/20 | 20/20 | none | 315 (274-350) | 467 (352-553) | 4636 (2935-7287) | 14 | 54 | 1 |
| observer | 120 (start headcount, median) | observer | 20 | 0/20 | 0/20 | 20/20 | none | 314 (293-336) | 903 (744-1004) | 60968 (47589-77298) | 5 | 0 | 3 |

Observer control: 20 seeds; starting headcount 93 to 129 (median 120). Its N in the classes is its own starting headcount.
Population is countPeoples().people (living civs' people plus band members). Percentiles are type-7 linear. Shares are counts of runs out of the runs in the cell.

## Classes

- dies out: population 0 in any year.
- stalls: alive at year 300 and (population below 2 x N, or compound growth over years 200 to 300 below 0.1 %/yr).
- grows: otherwise.

## Limits

- No genetics beyond the close-kin rule (demography.ts): a lone couple cannot produce children that pair, so N=2 cells are expected to die out by construction. This is the spec's rule, not a simulation gap.
- One map size (96 x 96) and one start-site rule (first river mouth in index order).
- Realistic settings only (real-world rules, natural wildlife, no starting civilizations). Observer is the control.
- Bands split at 90 members (the existing band split rule); band merges inside one civ are not counted as merges.
- Merges are counted as civs ended by "Merged into" (killCiv cause); band merges inside one tribe are not counted.
- These numbers are simulation outputs under these rules. They do not predict real founder events.
