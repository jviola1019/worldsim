# Founders audit with the band seek (owner decision 2026-12-10)

Run at `240a3b4` (founders seek). Same command, seeds and classes as `../audit.md`:
`npx tsx scripts/founders-audit.ts 2,10,50,100 clustered,regional,scattered 20 300`, run as 9 parallel pieces with one
shared `CHECKPOINT` folder (`SKIP_OBSERVER=1` on all but one piece), then the full command over the finished runs
wrote `audit.md` and `audit.json` ("done 260 runs").

| Cell | Grows before → after | Dies out before → after | Population y300 median before → after | 2+ tribes at y50 before → after |
|---|---|---|---|---|
| N2 (all spreads) | 0/60 → 0/60 | 60/60 → 60/60 | 0 → 0 | 2/60 → 0/60 |
| N10-clustered | 17 → 16 | 3 → 4 | 1,987 → 1,589 | 1 → 0 |
| N10-regional | 3 → 10 | 17 → 8 | 0 → 52 | 14 → 5 |
| N10-scattered | 2 → 7 | 18 → 13 | 0 → 0 | 11 → 18 |
| N50-clustered | 20 → 19 | 0 → 0 | 4,978 → 3,921 | 19 → 16 |
| N50-regional | 20 → 20 | 0 → 0 | 3,620 → 4,990 | 20 → 20 |
| N50-scattered | 15 → 20 | 3 → 0 | 1,091 → 3,368 | 20 → 20 |
| N100-clustered | 20 → 20 | 0 → 0 | 9,910 → 9,894 | 19 → 19 |
| N100-regional | 20 → 20 | 0 → 0 | 8,043 → 9,081 | 20 → 20 |
| N100-scattered | 20 → 20 | 0 → 0 | 3,723 → 8,046 | 20 → 20 |
| Observer | 20 → 20 | 0 → 0 | 61,449 → 58,745 | 0 → 0 |

Counts are runs out of 20 (out of 60 for N2).

What this shows:
- Spread founders now meet. Small and medium groups placed apart (N10 regional and scattered, N50 scattered) survive
  and grow far more often; N50 and N100 scattered end with 2–3 times the people.
- Two people still always die out (close-kin rule); the seek does not change that.
- N10 scattered has more runs with 2+ tribes at year 50 (11 → 18), because more of those runs are still alive then.
- N50 clustered ends lower (median 3,921 against 4,978). Not diagnosed.
- **Not a clean A/B.** The "before" audit ran at an earlier round-11 commit; between the two, Foundations, the pace lock
  and the slow CO₂ decay also changed (the Observer arm moved 4 %, with no founders change in it). The merge probe
  (`merge-count.txt`) is the clean A/B of the pull itself.
