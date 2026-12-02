# Electricity pass 2: corrections to earlier notes

Each entry says what an earlier commit message or note claimed, what the data shows, and where the evidence is. Commits are not rewritten; these corrections are the record.

1. **a039198 (fossil dispatch demand).** The commit message gave the effect as 61 plants and 20k fuel burnt. The fuel-yield run with urgency (urg-fy15) gives 49 plants and 346,985 units burnt for the Commonwealth of Faumefli (era 10). Evidence: `pass2/probe2/urg-fy15.txt`, line 2. The 61 / 20k figures came from a run before the fuel multiplier and are not comparable.

2. **ea36a2c (goodsPerCap).** The commit said "probe pending" and gave Bylglazhoz 1.41 -> 7.56. The probe is done: Bylglazhoz goes 30.31 -> 22.48 and the era-10 mean goes 19.58 -> 9.08 (`pass2/goods-before.txt`, `pass2/goods-after.txt`, year-10 mean lines and the Bylglazhoz line). The 1.41 -> 7.56 pair does not appear in any pass-2 data file, so its source is not recorded and it should not be cited. No town had spare labour (unemployed > 1) in either run, so this data does not show a labour effect.

3. **512c7be (era-7 before/after).** The commit quoted an era-7 after-minimum of 5405. This pass did not recompute that statistic: 5118 appears in `pass2/after/era7.txt` but not as a labelled minimum. Treat 5405 as unverified until the minimum is recomputed from `after/era7.txt`.

4. **0f63fdd (elder-care test).** The commit said the test world had "2,226 spare towns". That count is not reproducible: `pass2/goods-before.txt` reports 0 towns with spare labour at year 10. The elder-care test does not depend on that count; it now checks all towns with elders (see 59ced16) and forces the premise on the largest town.

5. **b81e064 (fuel yield).** Two errors:
   - The medians were quoted as 0.12 (before) and 0.49 (after) household share. Recomputed from the committed era-10 files: `pass2/before/era10.txt` and `pass2/after/era10.txt`, the 20 `household share` values in each file, sorted, median of the 10th and 11th: 0.104 before, 0.523 after. (The review's 0.102 / 0.512 were not reproduced.)
   - The note said the reserve drawdown scales with the fuel multiplier. It does not. The per-year drawdown is unchanged (`extractDeposits` divides by a recovery that also carries the factor, and `tests/economy/fuelYield.test.ts` pins the unchanged drawdown). What scales is the output per year, so lifetime fuel per field is fuelYieldMult (15) times larger over the same number of years.

6. **Plant counts rise after the fix (not a correction, a known effect).** Era-10 plant counts go up: Bruidruilt 31 -> 279 (`pass2/before/era10.txt`, `pass2/after/era10.txt`), Liozar 31 -> 234, int-elec-4 6 -> 33 (era 7).

7. **Known limitation: idle plants are not retired.** int-elec-1 (era 7) has 5 plants and zero fuel after the fix (`pass2/after/era7.txt`). The model does not retire plants that have no fuel. Not fixed in this pass; logged here for the next round.
8. **77623f1 (greenhouse electricity). Behaviour change, undisclosed in the commit message.** Before, an unpowered greenhouse's shortfall reduced its `yearRate` inside the food sourcing loop, which freed its demand and labour for farms and foragers that month. Now the greenhouse draws power after sourcing at the national share, and the food it cannot make is cut from this month's food after the loop. So the unmade food is not reallocated to other sources this month, and the greenhouse's workers stay counted in FOOD employment. Cause: the power share is only known after sourcing. Why accepted: knowing greenhouse power before the sourcing loop is a larger change. Marked `shortcut:` at `src/economy/production.ts` (the greenhouse block). Revisit with the CO2/energy calibration.

9. **I3b premise (718ea3c and 457c7e3).** The commit 718ea3c changed the urgency from served power to demand. At its parent e729534 the code was `const demand = produced > 0 ? used : Math.max(used, want)` (`src/civilizations/urban.ts`, line 408), so with production above zero the urgency read served power plus energyUse, which double counts. 15de7f1 and 718ea3c already compute `Math.max(used, want[ENERGY])`. The behaviour change is therefore in 718ea3c. 457c7e3 is a behaviour-preserving extraction of that formula into `powerUrgency(civ)` plus a regression test. The "served-based formula gave half" wording in 457c7e3 describes a mutation check (the test fails when the helper reads served power), not the code before this round.

