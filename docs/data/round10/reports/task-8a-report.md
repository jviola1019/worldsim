# Task 8 Part A report: 8f (developed starts advance) and 8a (Realistic village)

BASE 639ab4a. Evidence files are in `.superpowers/sdd/2026-11-25-starts-disease-predators/t8a-evidence/` (git-ignored); repo data copies are listed under each item. Progress notes from the run are at the end.

## Summary

| Item | Measured cause | Fix | Before | After |
|---|---|---|---|---|
| 8f, developed starts advance | Slow pace cut **every** town's fertility by `slowBirthMult` (0.65), modern towns too. Modern fertility near replacement (about 2.1) fell to about 1.4, so Realistic worlds that start in a modern era shrank, and research shrank with them. | `birthPaceMult` (pace.ts): the lever applies in full before the demographic transition and fades out across it (`fertilityTransition`, demography.ts). | 33/36 worlds | 36/36 worlds |
| 8f, falling era-10 world population | **Famine, not pandemics.** In Observer era-10 worlds, famine grows to 0.3–1.2M deaths per 50 years in centuries 4–6. Behind it are runaway warming (CO₂ 2,000+ ppm, anomaly 8.8 °C), 866 tiles flooded, fossil plants and mines taking land, and farms pushed onto worse land. In Realistic, the cause above came on top. | Realistic part: fixed (above). Climate part: **not fixed**. It needs a decision (concern 1). | Realistic era 10: 5.09M → 0.37M | Realistic era 10: 5.09M → 5.13M (world 0); −5% to −23% in the other 5 |
| 8f, pandemics in modern starts | Confirmed: they happen. | none | n/a | God era 10: 5–6 per 150 years; Realistic era 10: 5–17 per 300 years |
| 8f, asymmetric pandemic audit | The pre-industrial nation faces 1.61× the drawn lethality, against 0.73× for the modern nation. It loses 1.5–2.3× the modern nation's share on average, and up to 55% in the worst draw. | none (reported for Task 4's design) | n/a | n/a |
| 8a, Realistic village | No sim defect. In the old run, a band of 19 held only 5 women, 3 of them of child-bearing age, all 3 partnered. It had **0 famine deaths**, 5 births and 24 deaths, and died out in year 85. That is chance in a tiny group with a skewed sex ratio (P(≤ 5 women of 19) = 3.2%). | none (the promise holds at 6/6 on current code; one option is below) | 5/6 (at 94d3960) | 6/6 (639ab4a, and again after fix 1) |

## 8f. Developed starts advance

### Measured cause (systematic-debugging)
1. **Reproduce.** `scripts/advance-audit.ts` (new, checkpointed) runs each start from a start era for its horizon (Standard 150 years, Slow 300). It reports the first year the leading nation passes the start era, the share of starting nations that gain an era, the world population and the logged pandemics. Every 50 years it also records the leader's research state: its research rate, the next era's techs known and adopted against the number needed, its research target and progress, and adoption blocked by missing resources.
2. **Baseline (639ab4a), 6 worlds each, 128²:**
   - God mode gains an era in every world. Gain years: era 4: 68–78; era 7: 96–117; era 10: 65–106.
   - Realistic era 4: 6/6 (gain years 104–129).
   - Realistic era 7: **5/6.** World 0 never gained an era (6 of 7 needed era-8 techs at year 300); the others gained in years 215–249.
   - Realistic era 10: **1/6**, with world population **5.09M → 0.37M, 4.27M → 0.51M, 3.26M → 0.24M, 2.81M → 0.27M, 4.25M → 0.38M, 3.13M → 0.35M**.
3. **Where research stalls (Realistic era 10, world 1):** the leader's research rate fell from 11,701 to 514 points a year between years 50 and 300 as its population fell from 608k to 35k (`advance-realistic-10-1` lines). Era-11 techs cost about 710k–780k points. Research was not blocked by prerequisites or resources: era-11 techs were available throughout. It was starved by the falling population.
4. **Why the population fell (poptrace on the same 96² world, Observer vs Realistic, same start):** Observer gave 2.47M births in years 0–50, Realistic 1.43M (ratio 0.58). In years 50–100 Realistic had **687k births against 1.49M deaths**, with famine only 28k. That is natural decrease, not famine. Pop-weighted TFR before the pace lever is 2.1–2.2. `settlement.ts` multiplied it by `paceMult('birth')` = 0.65, about 1.4.
5. **Hypothesis test (one variable):** with `slowBirthMult` overridden to 1 (scratch harness), Realistic era-10 world 0 kept its population. I stopped that run once the real fix was measured, so I quote no full numbers for it. The fix's own runs are the evidence below.

### Why this is a defect, not a horizon problem
`slowBirthMult` was calibrated on placed humans in prehistoric worlds, against a first village around year 100 and a first 10,000 city around year 1,000 (VALIDATION §R10). The lever stands in for slow pre-modern growth. A modern society's fertility is already set by the demographic transition, and cutting it a further 35% makes a modern nation shrink by about a third each generation. Slow pace is meant to slow growth, not reverse it.

### Fix
- `src/population/demography.ts`: `fertilityTransition(civ, s, q0)` is factored out of `tfrFor`. It uses identical arithmetic, so Standard-pace histories are unchanged (checked below).
- `src/sim/pace.ts`: `birthPaceMult(settings, transition)` = `1 − (1 − slowBirthMult) × (1 − transition)`. It returns **exactly** `slowBirthMult` when transition ≤ 0, so the prehistoric calibration stays bit-for-bit, and exactly 1 at Standard pace.
- `src/civilizations/settlement.ts` uses it in place of `paceMult(..., 'birth')`. Bands are untouched (they never had the lever).
- `src/config/balance.ts`: the `slowBirthMult` doc now says where it applies. No new coefficient. `node tools/param-registry.mjs` was rerun, and so was `node tools/guide-facts.mjs`.

### Tests (TDD)
`tests/sim/pace.test.ts`, "Slow pace in a developed world":
- **"modern towns have nearly as many births at Slow pace as at Standard pace":** a Realistic era-10 64² world (seed `slow-modern`), Slow against Standard, births over 3 years.
  - RED (before the fix): `AssertionError: expected 0.6514705267705256 to be greater than 0.85`.
  - GREEN: ratio 0.886 (measured with a probe); the test passes.
- **"the birth lever keeps its calibrated value before the transition and fades out across it":** `birthPaceMult(slow, 0) === slowBirthMult`, `(slow, 1) === 1`, `(slow, 0.5)` is the midpoint, and Standard pace gives 1. This was written with the fix, so its RED state was the missing export.

### Before and after (advance audit, 6 worlds × 128², same seeds)
| Start | Before: gain years | After: gain years | Before: pass | After: pass |
|---|---|---|---|---|
| God era 4 (150 years) | 68 75 78 77 70 72 | unchanged (Standard pace untouched) | 6/6 | 6/6 |
| God era 7 | 96 117 113 103 113 105 | unchanged; world 0 rerun after the fix also gained in year 96 (determinism check) | 6/6 | 6/6 |
| God era 10 | 106 88 89 79 69 65 | identical rerun of worlds 0–1 after the fix (year 106, 6/10 nations, population 4,600,711; year 88, 10/10, 5,367,877) | 6/6 | 6/6 |
| Realistic era 4 (300 years) | 129 126 110 120 120 104 | 128 130 121 112 121 89 | 6/6 | 6/6 |
| Realistic era 7 | never, 224 231 239 215 249 | 199 173 186 172 183 194 | 5/6 | 6/6 |
| Realistic era 10 | 125, then never ×5 | 112 155 113 111 152 167 | 1/6 | 6/6 |

**Total: 33/36 → 36/36.**

Populations:
- Realistic era 10 at year 300 (after): 5.09M → 5.13M, 4.27 → 3.60, 3.26 → 2.59, 2.81 → 2.17, 4.25 → 4.04, 3.13 → 2.70.
- Realistic era 10 at year 300 (before): 0.24–0.51M in every world.
- Realistic era 7 at year 300: before 1.0–1.4M; after 2.1–4.4M.
- Realistic era 4 at year 300: before 0.32–1.03M; after 0.56–0.82M.

**Note on the Slow horizon.** Slow research is 0.45×, so an ideal Slow start needs 1/0.45 ≈ 2.2× the Standard time, and the promise allows 2×. God era 7 takes 96–117 years, which would make about 213–260 years at Slow. Realistic era 7 now gains in 172–199 years (faster than that because the Slow world grows larger), so the 300-year horizon holds with a margin of about 100 years.

### "Modern research stalls in developed starts" (owner question, STATUS item 9)
- **At Standard pace there is no stall:** every God-mode start gains an era within 150 years.
- **At Slow pace (Realistic)** the stall was the population collapse above. It is fixed: 6/6 era-10 Realistic worlds now gain an era, and world 0 reached era 12 by year 300.

### "No pandemics in modern starts" (STATUS item 10): confirmed fixed
Logged `pandemic` events:
- God era 10, after the fix, worlds 0–1: 6 and 5 in 150 years.
- Realistic era 10, after the fix: 5, 15, 10, 13, 17 and 12 in 300 years.
- Task 4's Observer era-10 disease audit: 4.53 per century.

### Falling era-10 world population (Task 4 finding)
Measurements on Observer era 10, 96² (the disease audit's setup, seeds `disease-0` and `disease-1`, 600 years, ledger in 50-year windows):

| disease-1 window | births | baseline deaths | famine | disease | world population at end |
|---|---|---|---|---|---|
| 0–50 | 2.47M | 1.14M | **0.62M** | 0.001M | 2.83M (start 2.17M) |
| 50–100 | 1.79M | 1.64M | **0.56M** | 0.36M (one pandemic) | 2.03M |
| 150–300 | about 1.25M per 50 years | about 1.2M per 50 years | 0.01–0.05M | small | 1.77–1.85M |
| 300–450 | 1.15–1.32M | 0.93–1.09M | **0.28–0.35M** | 0.006–0.07M | 1.47M |
| 450–600 | 0.67–1.10M | 0.51–0.91M | **0.32–0.52M** | 0.005–0.12M | **0.64M** |

disease-0 shows the same pattern: famine is 0.55–1.03M in every 50-year window to year 150, then 0.27–1.16M from year 250, with 1.16M in years 500–550; the world falls from 4.39M at year 50 to 0.94M at year 600. Pandemics take 3.4% a century (Task 4), so they are a minor part.

**Why famine grows** (`disease-1`, year 0 against the year-500 checkpoint, whole-map count):
- Farm tiles: 388 → 316.
- Mean soil fertility on farms: 185 → 156.
- Mean crop suitability of farm tiles: 0.82 → 0.65. Farms ended up on worse land.
- Farm potential: 266 → 156 (−41%).
- Water tiles: 5,773 → 6,639 (+866 flooded by sea-level rise).
- Fossil power plants: 10 → 230.
- Climate: CO₂ 832 ppm at year 50, 1,296 at 100, 2,015 at 200, peak 2,211 at 300. Anomaly 2.7 °C at 50, 5.2 at 100, 8.8 at 350. Heat stress lowers yields where tile temperature plus anomaly exceeds 30 °C.

On the reference 128² map (God era 10, year-100 checkpoints), CO₂ is 978 and 1,447 ppm and the anomaly 4.1 and 5.4 °C. That is a rise of **7–12 ppm a year**. For comparison, observed CO₂ rose about 1.5 ppm a year over 1960–2010 (317 → 390 ppm, Mauna Loa) and about 2.4 ppm a year in the 2010s.

The first 50 years also show **start-transient famine**. Pop-weighted TFR before hunger is 3.0 at year 0 and 2.1 by year 50, so births run at about 2.5% a year at first. Small towns with few farms and an empty national food stock starve first. For example, Goulaikhoaz had 39k people on 12 farms and lost 22% in one year.

**The Realistic part is fixed.** The climate and land part is not: see concern 1.

### Asymmetric pandemic audit (supplement item)
`scripts/pandemic-asymmetry.ts` (new): an era-10 64² world with 2 nations. Nation B is stripped to the techs of era 5 and earlier, so it is now era 5. The two largest towns are linked. The same 200 drawn severities (`drawSeverity`) are seeded once in each nation. Data: `docs/data/round10/pandemic-asymmetry.txt`.
- **Protection** (share of transmission / lethality left): A (era 10, 658k) 0.816 / 0.435; B (era 5, 285k) 1.240 / 0.956; world mean 0.944 / 0.592.
- **Normalising by the world mean** gives A **0.73×** and B **1.61×** the drawn lethality.
- **Seeded in A:**
  - A loses a mean of 0.70% (median 0.08%, max 20.8%).
  - B loses a mean of 1.05% (median 0.16%, max 46.1%). B/A = 1.5.
- **Seeded in B:**
  - A loses a mean of 0.70% (max 20.6%).
  - B loses a mean of 1.57% (median 0.19%, max **54.9%**). B/A = 2.3.
- **Draws of ≥ 1% of the world (56 runs):** A loses a mean of 4.3%, B 8.1%.

Task 4's "up to 11×" is the bound with a fully protected world mean (lethality factor 0.09). In this world the modern nation itself keeps 0.435, so B faces 2.2× A's lethality. The worst single draw, half of a pre-industrial nation, is in the range of virgin-soil epidemics. Whether the tail is acceptable stays Task 4's open design question (its concern 2). I changed nothing.

## 8a. Realistic village

### Measured cause
- **Reproduced the old failure** (`docs/data/round10/mode-audit-realistic-fantasy-6.txt`, made at code 94d3960) in a scratch git worktree at 94d3960, tracing the band yearly.
- **Site:** `dropLife` takes the first fresh-water tile in scan order at least 20 tiles from the edges, which is the cold north. The band was placed on Snowfield at (31,21) and moved between tundra and hills.
- **Composition:** 19 people, **5 women**, 3 aged 15–44, all 3 partnered.
- **Food was never short:** 0 famine deaths in 85 years, band food stock 12–21, forage capacity 105–199.
- **Demography:** 5 births and 24 deaths, then extinct in year 85. Births only come to partnered women of 15–49 (`individualMonth`), so 3 fertile women in a pre-modern mortality regime were not enough.
- **Verdict:** not a sim defect. A founding group this small and this skewed can die out by chance. `spawnBand` draws each person's sex independently, and P(≤ 5 women of 19) = 3.2%.

### Current code
- `npx tsx scripts/mode-audit.ts realistic 6` at 639ab4a gives **village 6/6**. World 0 now settles in year 180: the history changed with Tasks 4–5, and its band drew 8 women of 19.
- After fix 1: village 6/6, and every seed's metrics are identical to the run before the fix (population 636, 63, 672, 4,632, 217, 1,181). Prehistoric Realistic worlds are unchanged.
- **Wider sample** (24 Realistic seeds, the audit's own placement, 120 years, current code): **0/24 bands died out**, 10/24 settled by year 120 and 14/24 were still foraging (Slow pace, within the 250-year promise). The bands with only 6 women of 18 (k2 and k17) were the weakest: 13 and 144 people at year 120.

### Fix
None. The promise holds (6/6), and the old failure was demographic chance, not a broken mechanism.

**Option for the owner/controller (not implemented):** `spawn_human` could place a band made of families, with a roughly even adult sex ratio. That would be realistic: forager residential groups are built of conjugal families (Hill et al. 2011, *Science* 331:1286). But it changes every era-1 history, because `spawnBand` is also used at bootstrap, so I left it.

## Commits
- `9c08792` fix(pace): the Slow birth lever cut modern fertility below replacement (developed starts advance was 33/36, now 36/36)
- `a9dc6ef` data(audit): developed-start advance audit before/after, asymmetric pandemic audit, Realistic village rerun

## Verification (run on 9c08792; a9dc6ef adds only a script and data, which tsc also checks)
- `npx tsc --noEmit`: clean (rerun after a9dc6ef's script was added).
- `npm test`: **69 files, 845/845 passed**, including the determinism and pace tests (log in t8a-evidence/npm-test-1.txt).
- `npm run e2e` was **not run**: no UI or start (bootstrap) code changed. The fix is in the settlement demography and pace modules.
- Determinism: same seed, same result. Standard-pace reruns after the fix were identical to the runs before it (God era 10 worlds 0–1 and God era 7 world 0); the Realistic prehistoric mode audit was identical too.

## Commands
```
npx tsx scripts/advance-audit.ts <god|realistic> <4|7|10> 6          # CHECKPOINT=<dir> to resume
npx tsx scripts/pandemic-asymmetry.ts 200 64 5
npx tsx scripts/mode-audit.ts realistic 6
npx vitest run tests/sim/pace.test.ts
npx tsc --noEmit ; npm test
```
Scratch probes (not in the repo, in the session scratchpad):
- `poptrace.ts` and `climtrace.ts`: ledger and climate by 50 years.
- `famineprobe.ts`: famine by town.
- `farmdecomp.ts`: farm land at year 0 against year 500.
- `trace8a.ts` and `bandfate.ts`: band traces.
- `override.ts`: a BALANCE override harness.

## Files changed
- `src/population/demography.ts`: `fertilityTransition` factored out of `tfrFor`.
- `src/sim/pace.ts`: `birthPaceMult`.
- `src/civilizations/settlement.ts`: uses `birthPaceMult`.
- `src/config/balance.ts`: `slowBirthMult` doc.
- `tests/sim/pace.test.ts`: two tests.
- `scripts/advance-audit.ts`: new.
- `scripts/pandemic-asymmetry.ts`: new.
- `docs/PARAMETERS.md` and `public/guide/facts.json`: regenerated.
- `docs/data/round10/advance-audit-before.txt`, `advance-audit-after.txt`, `pandemic-asymmetry.txt`, `mode-audit-realistic-8a.txt`: data.

## Concerns
1. **Climate drives the long-run era-10 population fall, and it is not fixed (needs a decision).** On the reference map, CO₂ rises 7–12 ppm a year in era-10 starts, against about 1.5–2.4 observed. Warming reaches 4–5 °C in 100 years and 8.8 °C by year 350, and fossil plants reach 230 on a 96² map. Through sea-level flooding, worse farmland and heat stress, this turns into famine. Fixing it means recalibrating `emissionToPpm` ([S]) and/or the fossil build-out against historical CO₂. That changes every modern history and the warming figures documented in R7–R9. **Recommendation:** a separate item that calibrates an era-10 start's first 50 years to about 75–120 ppm (history: +73 ppm over 1960–2010) and rechecks natural worlds and the R8 climate levers.
2. **Start-transient famine in developed starts.** TFR is 3.0 at year 0, falling to 2.1 by year 50, and small towns run short of food: 0.6–1.0M famine deaths in the first 50 years of a 2–4M era-10 world. Developed starts still advance, so the promise is unaffected. This is worth a look with concern 1.
3. **Realistic era-10 worlds still decline**, by 5–23% over 300 years in 5 of 6 worlds. Fertility is near replacement after the fix (the lever still takes about 5% at a transition of about 0.85), and famine and climate do the rest, as in Observer.
4. **The fix changes Realistic history in every era past the prehistoric**, and in prehistoric Slow worlds once towns begin the transition (dev > 0.25). The early calibration window is unchanged by construction.
5. **Cost:** `fertilityTransition` now runs twice per settlement-month (once inside `tfrFor`, once for the lever). It is a few arithmetic operations; I did not time it.
# Task 8 Part A report (8f developed starts advance, 8a Realistic village)

BASE 639ab4a.

## Progress notes (resume from here)
- started; reading tools
- wrote scripts/advance-audit.ts (checkpointed); baseline runs -> t8a-evidence/before-<start>-<era>.txt (ck in t8a-evidence/ck)
- 8a trace (scratchpad trace8a.ts): on current code (639ab4a) world 0's band does NOT die: dropped on tundra at (26,14), survives, settles year 180. Need mode-audit realistic 6 rerun.
- BASELINE 8f (advance-audit, 6 worlds each, 128²): god 4/7/10 all gain an era (see files); realistic 4: 6/6; realistic 7: 5/6; realistic 10: 1/6 with world pop 5.1M→0.37M etc.
- Realistic era-10 poptrace (96² disease-1): births 687k vs deaths 1.49M in y50-100 -> natural decrease; famine small. Hypothesis: slowBirthMult 0.65 applied to modern TFR (~2.1) -> TFR ~1.4.
- Observer era-10 poptrace (disease-0/1, 600y): fall driven by FAMINE (300k-1.1M per 50y in centuries 4-6), not pandemics; small towns with few farms and civ food stock 0.
- experiment running: OVERRIDE slowBirthMult=1 realistic 10 (exp-birth1-realistic-10.txt); mode-audit realistic 6 rerun (before-mode-audit-realistic-6.txt)
- FIX 1 implemented (uncommitted): birthPaceMult (pace.ts) + fertilityTransition (demography.ts); settlement.ts uses it. RED ratio 0.651, GREEN 0.886 (tests/sim/pace.test.ts 'Slow pace in a developed world').
- after1 runs (ck-after1): realistic 4/7/10 ×6, god 10 ×2 (determinism check vs before)
- 8a old failure reproduced at 94d3960 (worktree in scratchpad): band of 19 with 5 F; 0 famine; 5 births vs 24 deaths; extinct y85. Current code: mode-audit realistic village 6/6.
- climate: era-10 128² god worlds CO2 978-1447 ppm by y100 (anomaly 4.1-5.4); observer 96² farmPot 357->96 over 600y, anomaly to 8.8.
- after1 (partial): realistic-10 w0 gain y112 pop 5.09M->5.13M; w1 gain y155; realistic-7 w0-2 gain y199/173/186; god-10 identical to baseline (Standard pace unchanged).
- asymmetry audit done: t8a-evidence/pandemic-asymmetry-200.txt (B/A mean share 1.5x seeded in A, 2.3x seeded in B; B lethality mult 1.61x vs A 0.73x)
- old 8a band (94d3960 k0): size 19, women 5 (15-44: 3, partnered 3), births 5, deaths 24, famine 0, extinct y85
- balance.ts slowBirthMult comment updated; param-registry rerun. Subset tests running before commit 1.
- COMMITTED 9c08792 fix(pace) (33/36 -> 36/36). Subset tests sim/population/config 94/94.
- after1 final: realistic-10 6/6 (gain y111-167), realistic-7 6/6 (y172-199), realistic-4 6/6 (y89-130)
- bandfate 24 seeds (current code, 120y): 0 extinct, 10 settled, 14 alive unsettled (Slow pace)
- farm decomposition (observer disease-1, y0 vs y500): farm tiles 388->316, fert 185->156, crop suit 0.82->0.65, farmPot 266->156, water tiles 5773->6639 (+866 flooded), POWER_FOSSIL 10->230, anomaly 8.5
- running: after1-mode-audit-realistic-6, after1-god-7 (determinism check)


## Fix round 1

### Important 1: Slow calibration re-measured; no gate added
**Command.** `CHECKPOINT=<dir> npx tsx scripts/pace-calibrate.ts 1600 slow <seed>`, one process per seed, five seeds. It ran on the fixed code (9c08792) and, in a scratch worktree, on its base 639ab4a, so the fade's own effect can be separated from earlier history changes. Data: `docs/data/round10/pace-calibrate-8a-round1.txt`.

| Seed | Documented (563a06d): village / city | Base 639ab4a: village / town / city / era | Fixed 9c08792: village / town / city / era | Most bands at a century mark (base → fixed) |
|---|---|---|---|---|
| pace-a | 132 / 829 | 98 / 533 / 818 / 3 | identical | 2 → 2 |
| pace-b | 58 / 1,035 | 122 / 526 / 755 / 3 | identical | 3 → 3 |
| pace-c | 61 / 1,056 | 145 / 525 / 778 / 4 | identical | 6 → 6 |
| pace-d | 147 / 954 | 147 / 639 / 892 / 4 | identical | 48 → 48 |
| pace-e | 139 / 1,056 | 151 / 516 / **849** / 5 | 151 / 516 / **855** / 5 | 66 → 70 |

- **The fade did not move the calibration.**
  - pace-a to pace-d are identical line for line between base and fix: every milestone and every century mark.
  - pace-e is identical to year 700. It then diverges (by year 800 the largest town is 4,300 against 4,831), and its city comes 6 years later (855 against 849). Its towns reach era 5 there.
- **The calibration had already drifted before this fix.** At base 639ab4a, 3 of 5 cities come before the documented window (818, 755 and 778, against 829–1,056). pace-e's village (151) falls just outside 58–147. Most bands reach 48 and 66, against at most 28. All of this is identical or nearly identical with the fix, so it comes from the history changes in Tasks 3–5, not from the fade.
  - Every seed still meets the METHODS §2.4 targets: villages within 40–250, cities within 600–1,600, and no band died out.
  - The largest checkpoints were 13.7 MB (pace-d) and 13.1 MB (pace-e), both at year 800, against at most 16 MB. These are the last saves, taken when the band counts peak.
  - **This drift is for the controller.** VALIDATION §R10's calibration table is stale against the current code.
- **Where the fade starts** (`docs/data/round10/t8a-probes/lever-by-era.ts`; Realistic starts, 128², mean over people after one year; full lever 0.65):

| Start era | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|
| People in towns with transition > 0 | 0% | 47% | 90% | 100% | 100% | 100% | 100% | 100% |
| Mean birth lever | 0.650 | 0.653 | 0.672 | 0.701 | 0.759 | 0.807 | 0.848 | 0.886 |

  The reviewer is right that classical and medieval towns begin to lose the lever: era 4 by 0.5%, era 5 by 3% and era 6 by 8%. The calibrated window (first village to first 10,000 city, eras 3–5) is untouched in 4 of 5 seeds and moved by 6 years in the fifth.
- **Decision.** I added no gate. The ruling was to gate only if the fade moved the city year out of the window, and it did not: the move predates the fix. A gate could start the fade only once a town has contraception, which comes first with era-9 modern_contraception. It would keep the full lever in eras 4–8. The cost is that industrial towns at Slow keep about −35% births, which would likely slow Realistic era 7 again (it gained in years 172–199 with the fade). I did not measure that variant. If the controller wants the gate anyway, it is a one-line change in `birthPaceMult`'s caller plus a re-run of the advance audit.
- **36/36 still stands.** No simulation behaviour changed in this round: `townFertility` is a pure extraction with the same arithmetic, and the full suite passed (below).

### Important 3: direct test of the town birth rate
- `src/civilizations/settlement.ts`: `townFertility(sim, s, civ, q0, adequacy)` is extracted from `settlementMonthly`. It is exactly the old expression, `tfrFor × birthPaceMult(fertilityTransition)`, and `settlementMonthly` now calls it.
- New test in `tests/sim/pace.test.ts`: "town fertility: a fixed modern town keeps its fertility at Slow pace; a fixed pre-modern town gets the full lever". There is no world run: one fixed town in each case, with its fields set and the civ's contraception capability set, evaluated under Slow and Standard.
  - **Modern** (era-10 civ, education 0.9, prosperity 2, population 300k, q0 0.004, contraception 0.7, the most the tech tree gives): Standard TFR 1.976; Slow/Standard = **0.96325**. The test asserts TFR < 2.6 and a ratio > 0.95.
  - **Pre-modern** (era-3 civ, education 0, prosperity 1, population 2,000, q0 0.06, contraception 0): Standard TFR 6.435; Slow/Standard = **0.65**, equal to `slowBirthMult` to 12 decimals.
  - **RED:** `TypeError: townFertility is not a function`. My first draft also failed with `expected 0.9203749999999998 to be greater than 0.97`. That was my own wrong expectation: the era-10 civ drew only 0.35 contraception, so I fixed the capability in the test.
  - **GREEN:** `npx vitest run tests/sim/pace.test.ts` gives 11/11 passed.
- **The world-level ratio test is kept** ("modern towns have nearly as many births at Slow pace as at Standard pace", > 0.85, measured 0.886). It is the only test that shows `settlementMonthly` really applies the lever in a running world. I left its threshold alone. Its weakness, that research and build pace also differ between the two runs, is now covered by the direct test, which has no world run.

### Honesty item: probe scripts and outputs committed
`docs/data/round10/t8a-probes/` holds each script with repo-relative imports, runnable as `npx tsx docs/data/round10/t8a-probes/<script>.ts`, and its output:
- **poptrace.ts** (ledger by 50 years):
  - poptrace-observer-disease-0-600y.txt and poptrace-observer-disease-1-600y.txt (run as `CHECKPOINT=<dir> npx tsx .../poptrace.ts <k> 600 96 observer`);
  - poptrace-realistic-disease-1-300y.txt (base code 639ab4a, before the fix).
- **climtrace.ts:** the same ledger plus anomaly, CO₂ and farm potential. Output: climtrace-observer-disease-1-600y.txt.
- **famineprobe.ts** (famine by town):
  - famineprobe-disease-0-y0-40.txt;
  - famineprobe-disease-1-y500-530.txt (`LOAD=<the year-500 poptrace checkpoint>`).
- **farmdecomp.ts:** year 0 against year 500. Output: farmdecomp-disease-1-y0-vs-y500.txt (its argument is the year-500 checkpoint that `poptrace.ts 1 600 96 observer` writes with CHECKPOINT set).
- **ckclim.ts:** reads CO₂ and the anomaly from the advance-audit checkpoints. Output: ckclim-god-128-year100.txt (God era 10 worlds 0 and 1, era 7 world 0, at year 100).
- **trace8a.ts** (yearly trace of the placed band):
  - trace8a-realistic-0-94d3960.txt (the old failure, run in a scratch worktree at 94d3960);
  - trace8a-realistic-0-9c08792.txt (current code: settles in year 180).
- **bandfate.ts** (fate of the placed band):
  - bandfate-realistic-0-94d3960.txt (k0: 5 women, extinct in year 85);
  - bandfate-realistic-0-23-9c08792.txt (24 seeds, 120 years: 0 extinct, 10 settled).
- **lever-by-era.ts:** lever-by-era.txt.

I checked every figure quoted in the main report against these files. The farm decomposition, the old band and the current trace were re-run for this commit and matched.

### Background runs
All Part A runs had finished. The two scratch worktrees (94d3960 and 639ab4a) are removed after use.

### Verification
- `npx tsc --noEmit`: clean.
- `npx vitest run tests/sim/pace.test.ts`: 11/11.
- `npm test`: **69 files, 846/846 passed** (t8a-evidence/npm-test-2.txt).
- `node tools/guide-facts.mjs` was rerun.
- e2e was not run: no UI or start code changed.

### Fix round 1 commits
- `815402e` test(pace): direct town-fertility test for the Slow birth lever (review fix round 1)
- `462da62` data(audit): Slow calibration after the birth-lever fix; Part A probe scripts and outputs (review fix round 1)
