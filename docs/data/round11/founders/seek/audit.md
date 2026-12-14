# Founders audit (round 11, task 4)

Command: `npx tsx scripts/founders-audit.ts 2,10,50,100 clustered,regional,scattered 20 300`. Map 96 x 96, Realistic and Observer presets, 20 seeds (founders-1 to founders-20), 300 years, 260 runs.

## Results

| Cell | N | Spread | Runs | Dies out | Stalls | Grows | Extinction year (median, dead runs) | Population y50 median (p25-p75) | Population y100 median (p25-p75) | Population y300 median (p25-p75) | Nations y300 (median) | Merged-away tribes y300 (median) | Highest era (median) | Runs with 2+ tribes at y50 | Runs with 2+ bands at y50 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| N2-clustered | 2 | clustered | 20 | 20/20 | 0/20 | 0/20 | 87 | 3 (2-5) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 | 0/20 | 0/20 |
| N2-regional | 2 | regional | 20 | 20/20 | 0/20 | 0/20 | 62 | 1 (0-2) | 0 (0-0) | 0 (0-0) | 0 | 1 | 1 | 0/20 | 0/20 |
| N2-scattered | 2 | scattered | 20 | 20/20 | 0/20 | 0/20 | 50 | 1 (0-1) | 0 (0-0) | 0 (0-0) | 0 | 0 | 1 | 0/20 | 0/20 |
| N10-clustered | 10 | clustered | 20 | 4/20 | 0/20 | 16/20 | 169 | 36 (32-51) | 102 (58-128) | 1589 (367-2650) | 5 | 0 | 1 | 0/20 | 0/20 |
| N10-regional | 10 | regional | 20 | 8/20 | 2/20 | 10/20 | 156 | 21 (15-25) | 26 (7-42) | 52 (0-717) | 1 | 6 | 1 | 5/20 | 5/20 |
| N10-scattered | 10 | scattered | 20 | 13/20 | 0/20 | 7/20 | 91 | 10 (5-16) | 0 (0-15) | 0 (0-190) | 0 | 5 | 1 | 18/20 | 18/20 |
| N50-clustered | 50 | clustered | 20 | 0/20 | 1/20 | 19/20 | none | 185 (171-233) | 487 (431-540) | 3921 (3202-7940) | 12 | 0 | 2 | 16/20 | 19/20 |
| N50-regional | 50 | regional | 20 | 0/20 | 0/20 | 20/20 | none | 156 (143-183) | 371 (344-467) | 4990 (3691-6708) | 13 | 18 | 2 | 20/20 | 20/20 |
| N50-scattered | 50 | scattered | 20 | 0/20 | 0/20 | 20/20 | none | 111 (86-131) | 256 (171-335) | 3368 (2272-5157) | 9 | 33 | 2 | 20/20 | 20/20 |
| N100-clustered | 100 | clustered | 20 | 0/20 | 0/20 | 20/20 | none | 428 (407-446) | 1114 (979-1193) | 9894 (7606-12146) | 21 | 0 | 2 | 19/20 | 20/20 |
| N100-regional | 100 | regional | 20 | 0/20 | 0/20 | 20/20 | none | 333 (317-362) | 795 (681-906) | 9081 (6546-10905) | 23 | 19 | 2 | 20/20 | 20/20 |
| N100-scattered | 100 | scattered | 20 | 0/20 | 0/20 | 20/20 | none | 251 (226-301) | 575 (494-690) | 8046 (4793-10338) | 21 | 63 | 2 | 20/20 | 20/20 |
| observer | 120 (start headcount, median) | observer | 20 | 0/20 | 0/20 | 20/20 | none | 306 (261-347) | 868 (748-1030) | 58745 (51363-72352) | 5 | 0 | 3 | 0/20 | 0/20 |

Observer control: 20 seeds; starting headcount 93 to 129 (median 120). Its N in the classes is its own starting headcount.
Population is countPeoples().people (living civs' people plus band members). Percentiles are type-7 linear. Shares are counts of runs out of the runs in the cell.

## Classes

- dies out: population 0 in any year.
- stalls: alive at year 300 and (population below 2 x N, or compound growth over years 200 to 300 below 0.1 %/yr).
- grows: otherwise.

## Limits

- Tribes and bands at year 50 are the snapshot counts: a tribe is a living civ with no settlement (countPeoples), a band is a band in the world. The two columns count the runs with at least two of them.
- Close-kin rule (demography.ts: a lone couple cannot raise children who pair). N=2 clustered: 18 of 20 runs have one tribe and 0 have two or more at year 50, so the founders stay in one band. The rule is the attribution for these deaths; the snapshots do not trace the cause. N=2 regional and scattered: 1 of 20 runs in each has two or more tribes at year 50, and 9 (regional) and 14 (scattered) are already dead by year 50. The snapshots cannot show whether those two people ever met, so these deaths are not attributed to the close-kin rule or to spread.
- Spread effects are confounded with groups not meeting. Groups have no pull toward each other (controller ruling R10), so founders placed apart stay in separate tribes. At N=10, 1 of 20 clustered runs, 14 of 20 regional and 11 of 20 scattered have two or more tribes at year 50. The audit does not separate spread from that effect.
- The audit measures founders plus the merge-radius rule (founderJoinRadius 3 at placing; bandMergeRadius 2, bandMergeSize 10), not spread alone. Whether groups should seek each other out is an open owner question for Part 2.
- One map size (96 x 96). Start site: the first river mouth in index order, else the first coastal dry tile. 2 of 20 seeds had no river mouth and used the coast fallback (founders-6, founders-11).
- Not recorded (deviation from the task brief): the year of the first settlement and of the first nation. The snapshots at years 50, 100 and 300 record settlements and nations counts instead.
- Founders are placed in the `young` age band (16 to 25), the AgeBand the brief calls young adult.
- Realistic settings only (real-world rules, natural wildlife, no starting civilizations). Observer is the control.
- Bands split at 90 members (the existing band split rule); band merges inside one civ are not counted as merges.
- Merges are counted as civs ended by "Merged into" (killCiv cause); band merges inside one tribe are not counted.
- These numbers are simulation outputs under these rules. They do not predict real founder events.
