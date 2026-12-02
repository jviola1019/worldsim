# F6: life audit 152/153 to 149/153, bisect and mechanism

Task 8 part C review, finding F6. No source file was changed. Every number below comes from the files named in it; probe outputs are in `out/` beside this file.

## Verdict

**Accept with documented cause. Fold the statistics into round 11 Part 1.3.** Do not change ecology code for this.

- The drop from 152 to 149 comes from one commit, `2209bbb` (herd goal choice: the `floor`/`clearPath` filter in `pickTarget`). Its effect on the three cells is a re-roll of the random stream, not a change in how the crocodile, great cat or mammoth fare on average.
- Across 12 maps, the placed crocodile, great cat and mammoth home rates are the same before and after `2209bbb` (10/12, 7/12, 10/12 in both).
- Each cell is one map with a 3-animal (crocodile, great cat) or 11-animal (mammoth) herd, so its verdict is close to a coin flip.

## The three lost cells and the fourth miss

Compare `docs/data/round10/t8c-probes/out/life-audit-final.txt` (152/153, 48630a8 code) with `life-audit-final2.txt` (149/153, e46c79c code). The diff is exactly three rows:

| cell | 152 run (48630a8) | 149 run (e46c79c) |
|---|---|---|
| crocodile home (jungle 20 C) life-1 | MEETS 3 to 6 to 10 to 10, grows | MISS 3 to 0 to 0 to 0, dies |
| bigcat home (forest 12 C) life-1 | MEETS 3 to 7 to 8 to 8, grows | MISS 3 to 0 to 0 to 0, dies |
| mammoth home (snow -7 C) life-2 | MEETS 11 to 7 to 5 to 11, holds | MISS 11 to 7 to 13 to 5, declines |

The 149 run has four MISS rows: those three plus `humans desert life-2` (56% stayed, grows). The desert miss was already in the 152 run and is the known Task 5 miss. The "153 minus 149 = 4" count is therefore three new misses plus that one.

## Bisect (filtered runs, same protocol, 1 min each)

`life-bisect.ts` is a filtered copy of `scripts/life-audit.ts`. It runs only seeds life-1 and life-2 and only crocodile, bigcat and mammoth. Its cell values match the full-run files (see Checks). Verdict per cell, years 0/25/50/100:

| commit | crocodile home life-1 | bigcat home life-1 | mammoth home life-2 | cases meet (6 cells) |
|---|---|---|---|---|
| acb0d6b (base) | MISS 1 0 0 | MISS 0 0 0 | MEETS 7 5 11 | 10/12 |
| 473ad51 (croc fish diet) | MEETS 5 11 13 | MISS 0 0 0 | MEETS 7 5 11 | 11/12 |
| ff0a3ca (no omnivore prey) | MISS 4 1 0 | MISS 4 0 0 | MEETS 7 5 11 | 10/12 |
| b459bcb (cat forest biome) | MEETS 11 6 13 | MEETS 6 8 4 | MEETS 7 5 11 | 12/12 |
| 6e6635a, 0ebff2e, eb8012b, 76e944e | MEETS 6 10 10 | MEETS 7 8 8 | MEETS 7 5 11 | 12/12 each |
| decc202, 48630a8, 7489fa6 | MEETS 6 10 10 | MEETS 7 8 8 | MEETS 7 5 11 | 12/12 each |
| 3b625d0 (seal eats, `hunts`) | MISS 4 0 0 | MISS 7 8 0 | MEETS 7 5 11 | 10/12 |
| 7e92ec4 (per-realm herd cap) | MEETS 3 4 7 | MEETS 4 6 8 | MEETS 7 5 11 | 12/12 |
| 2209bbb (herd goal filter) | MISS 0 0 0 | MISS 0 0 0 | MISS 7 13 5 | 9/12 |
| 7635049, 547493c, e46c79c | MISS 0 0 0 | MISS 0 0 0 | MISS 7 13 5 | 9/12 each |

Source: `out/<sha>.txt`. All 16 commits from `acb0d6b` to `e46c79c` (plus `547493c`, same src as `e46c79c`) were run.

So the flip sits at `2209bbb`, and the cell values are not monotone across commits: `3b625d0` broke the crocodile and cat cells, and `7e92ec4` restored them without any change to those species. That is the first sign that these cells are sensitive to the random stream.

## Mechanism

1. **The random stream changes.** In `2209bbb`, `pickTarget` skips candidates that fail the new floor or path test before `score` draws `rng.float()`. Any rejected candidate therefore shifts every later random draw in the world. The full audit confirms this: between `7e92ec4` and `2209bbb`, **106 of 153 rows change** (full-7e92ec4 vs full-2209bbb, `full-*.txt`). Most of those rows do not touch any of the three cells. This is re-rolling, not a targeted effect on predators.

2. **The herd is too small to survive a bad stretch.** `trace-croc-*.txt` (crocodile, life-1, year by year, `LA_TRACE=1`):
   - At `2209bbb`: the crocodile's hunger reads 3 at year 4, 3 at year 8, 5 at year 9 and 11 at year 11. The herd goes from 4 to 2 to 0 between years 8 and 12. Fish within 8 tiles drop from 207 (year 0) to 0 (year 8), and the land prey left nearby (deer, elk, bird, great cat) is not enough.
   - At `7e92ec4`: the same fish drop happens (0 fish within 8 at year 8), hunger reaches 6 at year 8 and the herd still survives. Fish reappears by year 16 and the herd grows to 7 by year 100.
   - So the two runs share the same pressure (no fish in reach early on, hunger spike at year 8). Only the random draws decide whether the 3 animals ride it out.

3. **Multi-map check (home cells only, 12 maps, `mm-*.txt`, prefix `map`, 100 years).** MEETS counts per species:

   | commit | crocodile | bigcat | mammoth |
   |---|---|---|---|
   | acb0d6b | 3/12 | 8/12 | 10/12 |
   | 7489fa6 | 9/12 | 8/12 | 10/12 |
   | 7e92ec4 | 10/12 | 7/12 | 10/12 |
   | 2209bbb | 10/12 | 7/12 | 10/12 |

   - The fish diet (`473ad51`) gave a real, systematic change: crocodile MEETS went from 3/12 to 9/12.
   - `2209bbb` did not change any of the three rates.
   - The mammoth result (10/12 in all four) supports the round 10 report's statement that the mammoth cell is noise.
   - Caveat: with 12 maps the 95% intervals are wide (10/12 is roughly 0.5 to 0.98). This sample can rule out large shifts, not small ones.

4. **Cap pressure is not the cause here.** The audit's predator drops use the natural world, and the herd cap is in `herdCaps`/`herdsMonthly` (`7e92ec4`). The `7e92ec4` change did not move the cells, and `2209bbb` changed no cap code. This was not separately measured.

## Checks

- Filtered runs reproduce the full runs. Full 2209bbb has 149/153, and its cells equal `life-audit-final2.txt` exactly (0 differing rows, `full-2209bbb.txt`). Filtered 48630a8 reproduces the crocodile, cat and mammoth rows of `life-audit-final.txt`.
- Trace consistency: the `LA_TRACE` run at `7e92ec4` gives crocodile n = 3 (year 25), 4 (year 50) and 7 (year 100). The non-trace audit gives 3, 4 and 7. The trace row printed by `LA_TRACE` is not valid on its own, because the trace ran first on the same sim (its series shows 7 to 10 to 5 to 8). Use the trace lines, not that row.
- Full 7e92ec4 gives 152/153 and differs from the 48630a8 file in 18 rows. This is expected: `3b625d0` and `7e92ec4` changed the code between those two runs.

## Recommendation

1. **Accept with documented cause.** The 149 run is the code's current behaviour, not a bug.
2. **Round 11 Part 1.3:** replace single-map life-audit cells with multi-map rates (e.g. 12 to 20 maps per cell, with intervals). Do not keep a cell verdict from one map for animals with 3 or fewer individuals.
3. Note for the round 10 report: the claim that the mammoth miss is noise is supported by the 12-map data above, and the claim that the bigcat and crocodile misses came from the herd goal change is not. The mechanism is a random-stream re-roll.
4. No ecology code change. Any change to `pickTarget` will re-roll the audit again; plan for that.

## Status

- Probe script: `life-bisect.ts` (a filtered copy of `scripts/life-audit.ts`). Outputs: `out/` (per-commit filtered runs `<sha>.txt`, full audits `full-*.txt`, 12-map runs `mm-*.txt`, crocodile traces `trace-croc-*.txt`, and `nosplit-2209bbb.txt`).
- No `src` change, so this finding needed no tsc or vitest run.
