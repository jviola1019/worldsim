# Electricity pass 2: corrections to earlier notes

Each entry says what an earlier commit message or note claimed, what the data shows, and where the evidence is. Commits are not rewritten; these corrections are the record.

1. **a039198 (fossil dispatch demand).** The commit message gave the effect as 61 plants and 20k fuel burnt. The fuel-yield run with urgency (urg-fy15) gives 49 plants and 346,985 units burnt for the Commonwealth of Faumefli (era 10). Evidence: `pass2/probe2/urg-fy15.txt`, line 2. The 61 / 20k figures came from a run before the fuel multiplier and are not comparable.

2. **ea36a2c (goodsPerCap).** The commit said "probe pending" and gave Bylglazhoz 1.41 -> 7.56. The probe is done: Bylglazhoz goes 30.31 -> 22.48 and the era-10 mean goes 19.58 -> 9.08 (`pass2/goods-before.txt`, `pass2/goods-after.txt`, year-10 mean lines and the Bylglazhoz line). The 1.41 -> 7.56 pair does not appear in any pass-2 data file, so its source is not recorded and it should not be cited. No town had spare labour (unemployed > 1) in either run, so this data does not show a labour effect.

3. **512c7be (era-7 before/after).** The commit quoted an era-7 after-minimum of 5405. This pass did not recompute that statistic: 5118 appears in `pass2/after/era7.txt` but not as a labelled minimum. Treat 5405 as unverified until the minimum is recomputed from `after/era7.txt`.

4. **0f63fdd (elder-care test).** The commit said the test world had "2,226 spare towns". That count is not reproducible: `pass2/goods-before.txt` reports 0 towns with spare labour at year 10. The elder-care test does not depend on that count; it now checks all towns with elders (see 59ced16) and forces the premise on the largest town.

5. **b81e064 (fuel yield).** Two errors:
   - The medians were quoted as 0.12 (before) and 0.49 (after) household share. The corrected medians are 0.102 and 0.512 (from the review; not re-derived in this pass, so treat as the review's figures until recomputed). The earlier values are superseded.
   - The note said the reserve drawdown scales with the fuel multiplier. It does not. The per-year drawdown is unchanged (`extractDeposits` divides by a recovery that also carries the factor, and `tests/economy/fuelYield.test.ts` pins the unchanged drawdown). What scales is the output per year, so lifetime fuel per field is fuelYieldMult (15) times larger over the same number of years.

6. **Plant counts rise after the fix (not a correction, a known effect).** Era-10 plant counts go up: Bruidruilt 31 -> 279 (`pass2/before/era10.txt`, `pass2/after/era10.txt`), Liozar 31 -> 234, int-elec-4 6 -> 33 (era 7).

7. **Known limitation: idle plants are not retired.** int-elec-1 (era 7) has 5 plants and zero fuel after the fix (`pass2/after/era7.txt`). The model does not retire plants that have no fuel. Not fixed in this pass; logged here for the next round.
