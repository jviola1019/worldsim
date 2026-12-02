# Task 8 Part B report: 8b, 8c, 8d, 8e and the mode-audit rerun

BASE 462da62, HEAD b6beca0. Working evidence (git-ignored): `.superpowers/sdd/2026-11-25-starts-disease-predators/t8b-evidence/`. Committed probes and outputs: `docs/data/round10/t8b-probes/` (scripts) and `docs/data/round10/t8b-probes/out/` (outputs).

## Summary

| Item | Promise | 462da62 (6 seeds) | Final (6 seeds) | Cause | Fix |
|---|---|---|---|---|---|
| 8b | a monster slain | 2/6 | **5/6** | Only towns within 3 tiles fought. The towns monsters actually met were hamlets (median 10–35 people). | Sim: the strongest town within 10 tiles sends a hunting party each month. |
| 8c | coal-rich industrialise first | 2/6 | **4/6** | The measurement was broken (details below). Coal does matter in the sim: removing all coal lowers industrial adoption in 6/6 worlds. | Audit measurement only; no model change. |
| 8d | space station / colony | 1/6 / 0/6 | **4/6 / 1/6** | Chip fabs came only with microprocessors (era 11), so era-10 economies made no electronics, and spaceports waited decades. Remaining cause: electricity meets 1–10% of demand. | Sim: transistors (era 10) unlock the chip fab. Colony horizon: proposal only (see 8d). |
| 8e | an international organization | 4/6 | **6/6** | The goal check `founded > startYear` skipped organizations founded in year 0. | Goal check: the seeded bloc is flagged `atStart`; every other organization counts. |

## 8b. Fantasy: "a monster slain by a settlement"

**Measurement** (`t8b-probes/fantasy-probe.ts`; `out/fantasy-probe-before.txt` and `-after.txt`). It steps the audit's own worlds tick by tick and records every monthly monster pass.
- **Encounters at 462da62.** Monsters had a settlement within 3 tiles in 85–564 monster-months per world (6–50 episodes, longest 8–58 months).
- **Who they met.** The largest town in reach had a median of **10–35 people** (90th percentile 17–391). Its nation had a median of 10–494 people.
- **Big towns almost never met a monster.** A town of 2,000 or more (the calibration target of `monsterDamage`) was in reach for **0–5 months in 200 years**.
- **Damage was tiny.** Towns dealt 0.06–1.93 hp per contact month against 90–400 hp, and wounds heal between episodes.
- **Kills: 2 in 6 worlds** (a spirit and a giant).

**Cause.** A fight needed the monster to wander within 3 tiles of a town. Monsters roam wild country, where the only towns are frontier hamlets. The strong towns that could kill one are elsewhere and never fought.

**Fix.** `ecology.ts` `monstersMonthly`: after the fights at the gates, the strongest town within `monsterHuntRadius` also strikes the monster with its usual defence (garrison + 1% of its people, landTier multiplier). That is one party per monster per month, and never the same town twice in a month.
- `monsterHuntRadius` = 10 tiles (about 100 km, a few days' march), class **[S]**.
- Justification: threatened communities hunted man-eaters down rather than waiting at the gate (Corbett, *Man-Eaters of Kumaon*, 1944).
- The radius was chosen before measuring, not tuned to the result.
- Monster harm to towns is unchanged.
- No new RNG draws. Only worlds with monsters change: Fantasy and Alien (Alien sets the fantasy flag).

**Test** (`tests/ecology/monsters.test.ts`): "a town of 2,000 sends hunters after a giant roaming 8 tiles away and slays it within three years".
- RED: `after 36 months hp 220: expected true to be false`.
- GREEN after the fix.
- I changed two existing tests:
  - "hamlet of 150 cannot slay a giant in a year" now sets every other town to 10 people, so no strong neighbour sends hunters. The test's intent is unchanged.
  - The healing test's distance guard is now `> monsterHuntRadius²`.

**Before → after.** slay **2/6 → 5/6**. Kills **2 → 12** in 6 worlds; 3 of them are dragons. World 2 still has none: its monsters (a giant, a spirit and a kraken) never came within 10 tiles of a strong town. I did not force it.

## 8c. Industrializing: "coal-rich nations industrialise first"

**Measurement** (`t8b-probes/coal-probe.ts`; `out/coal-probe-before.txt`). It runs each audit world twice: as generated, and with every coal deposit removed before year 1.
- **Era labels.** Every nation starts in era 7: `developedCiv` hands even coal-less nations the steam engine at adoption 1. Coal-less nations lose steam within about 30 years and dip to era 6, then regain era 7. Only 4 of the 14 era-7 techs need coal, and the label needs 5. At year 120, 0–4 nations per world are in era 8, and the rest are tied at 7.
- **The old check was broken in three ways:**
  1. It ranked ties by array order: `spearman([1,2,3,4],[7,7,7,7])` returned 1.
  2. It kept only nations with at least one coal tile (`snapshot().coal` has no zero entries).
  3. It used the era label, which is tied and reachable without coal.
- **Coal does drive industrialisation in the sim** (removing all coal):

| World | Mean era-7/8 adoption, as generated → no coal | GDP per head, as generated → no coal |
|---|---|---|
| 0 | 16.3 → 13.4 | 3.25 → 2.85 |
| 1 | 16.2 → 11.4 | 3.71 → 2.71 |
| 2 | 19.3 → 11.1 | 3.34 → 2.68 |
| 3 | 15.9 → 11.6 | 3.38 → 2.76 |
| 4 | 14.7 → 13.1 | 3.33 → 2.75 |
| 5 | 18.9 → 14.8 | 3.60 → 2.40 |

  Mean techScore also falls in 6/6 worlds. Within worlds, Spearman(coal, era-7/8 adoption) is 0.79, 0.70, 0.43, −0.38, 0.75 and −0.22.
- **Verdict.** Not a sim defect: coal has a clear causal effect, so the model is unchanged. The promise was mis-measured.

**Fix** (`scripts/mode-audit.ts`):
- `spearman` now gives ties their average rank (Pearson on ranks).
- New `industrialisation(civ)`: adoption summed over the era-7 and era-8 techs.
- The coal check now covers every starting nation still alive (`st.known`), comparing coal tiles at the start with industrialisation at the horizon.

**Test** (`tests/modes/coalPromise.test.ts`):
- RED: `expected 1 to be +0` (ties) and `expected false to be true` (coal-less nations were left out).
- GREEN after the fix.

**Before → after.** coal **2/6 → 4/6**, with identical histories. Worlds 3 and 5 are negative: there the coal-rich nations lag, a within-world confound. The causal effect still shows in their counterfactuals.

## 8d. Space Race at era 10: station and colony

**Measurement** (`t8b-probes/space-probe.ts`, 450 years, checkpointed; `out/space-probe-before.txt` and `-after.txt`). First year of each milestone:

| World | Station before | Station after | Colony before | Colony after |
|---|---|---|---|---|
| 0 | 234 | never in 450 years (spaceport lost about year 155 and never rebuilt) | never | never |
| 1 | 202 | **129** | never | never |
| 2 | 123 | **86** | 261 | **148** |
| 3 | 284 | never in 450 years (no spaceport) | never | never |
| 4 | 190 | **101** | 354 | 368 |
| 5 | 196 | **147** | 436 | never |

**Launch gate** (`space-gate-probe.ts`, `out/space-gate-1-before.txt`). In world 1, Losvia knew rocketry in year 1, but there was no spaceport until about year 205. Electronics stocks sat at 0–1,500 against the spaceport's 300.

**Electronics** (`electronics-probe.ts`, `out/electronics-probe-before.txt`). **No nation had a single chip fab for 40 years.** The fab was unlocked only by microprocessors (era 11). Yet era-10 households buy electronics, and era-10 buildings need them: the spaceport, airport, lab and nuclear plant.

**Fix** (`techData.ts`). Transistors (era 10) now unlock `CHIP_FAB`, and microprocessors no longer do. Semiconductor plants date from the transistor (first commercial silicon transistors in 1954; Riordan & Hoddeson, *Crystal Fire*, 1997).

**Test** (`tests/civilizations/modern-civ.test.ts`): "an atomic-age economy can make electronics: chip fabs come with transistors".
- RED: `Selolarese Tribe: expected false to be true`.
- GREEN after the fix; the integration part requires a fab in world 1 within 15 years.

**Before → after (150-year audit).** Station **1/6 → 4/6**, colony **0/6 → 1/6**.

**Remaining cause, not fixed (routed to Part D).** Electricity supply in these era-10 worlds meets only **1–10% of demand** (`energy-probe.ts`).
- At 462da62, world 1 at year 9.5: energy produced against wanted was 27k/320k, 150k/3.77M, 31k/495k, 6k/952k and 128k/1.55M.
- After the fix it is the same order of magnitude (`out/energy-probe-*.txt`).
- So fabs exist but make almost nothing: 0–124 electronics a year from 2–7 fabs. Spaceports in worlds 0 and 3 still cannot be built or rebuilt.
- This sits in Part D's fuel-mix and energy area, so I did not change it.

**Colony promise: proposal only, no horizon change.**
- The colony needs `offworld_settlement`, an era-14 tech, which is 4 eras above the start.
- God-mode era-10 starts gain one era in 65–106 years (Part A), and even 450 years gives a colony in only 2/6 worlds.
- In real history there is still no off-world colony 69 years after Sputnik.
- So a 150-year colony promise is unrealistic from era 10. It was set when the scenario started at era 13.
- **Options:**
  - (a) give the colony promise its own horizon in the audit (about 450 years would show 2/6 today);
  - (b) reword it as a long-term goal and audit what the round-10 spec named for Space Race ("a launch happens and the rivals compete");
  - (c) keep it at 150 years and record it as not expected.
- **Recommendation: (b).** The station stays at 150 years, which is realistic: Sputnik to Salyut took 14 years. This is the owner's or controller's call.

## 8e. Long Standoff: "an international organization"

**Measurement** (`t8b-probes/standoff-probe.ts`, `out/standoff-probe-before.txt`).
- In worlds 2 and 3, every nation held the capability and had 2–5 friends with it for all 110 years, yet the audit scored no organization.
- A direct check of world 3: the "Gleimtly Assembly" was founded at **tick 111, in year 0**.

**Cause.** The goal check `o.founded > startYear` was meant to skip the bloc a developed start seeds at creation. Founding is yearly, so a real founding in year 0 has `founded === startYear` and was skipped too. (The Standoff never seeds a bloc at all.) This was a measurement defect; the sim was fine.

**Fix:**
- `IntlOrg.atStart?: boolean`, set by `seedDiplomaticPast` (bootstrap).
- The objective counts `!o.atStart`.
- No history changes.

**Test** (`tests/politics/startDiplomacy.test.ts`): "an organization founded in the first year of play counts".
- RED: `expected false to be true`.
- GREEN after the fix.
- The existing "seeded bloc does not count" test still passes.

**Before → after.** org **4/6 → 6/6**. Founding years are 14, 8, 0, 0, 6 and 2. An earlier commit called this goal "honestly uncertain (1/3)". The sim in fact founds an organization in every world; the low count came from the check.

## Mode-audit rerun: `docs/data/round10/mode-audit-3.txt`

**How it was run.** Each mode ran as its own process (`npx tsx scripts/mode-audit.ts <mode> 6`), and the outputs were concatenated in MODES order. This is identical to `all 6`, because each mode's worlds are independent. It ran 4 in parallel because the script has no checkpointing.

**Baselines.**
- The same run at 462da62: `t8b-probes/out/mode-audit-baseline-462da62.txt`.
- The latest previous full file is `mode-audit2.txt` (ed3d91f, 3 seeds). The latest 6-seed files are `mode-audit-realistic-8a.txt` (Realistic) and `mode-audit-realistic-fantasy-6.txt` (Fantasy).

| Mode | Promise | mode-audit2 (3 seeds) | latest 6-seed file | 462da62 | **mode-audit-3** |
|---|---|---|---|---|---|
| realistic | empty / life_only / tech / real | 3/3 each | 6/6 each | 6/6 each | 6/6 each |
| realistic | village | 2/3 | 6/6 | 6/6 | 6/6 |
| observer | peoples / no_powers / village / real | 3/3 each | – | 6/6 each | 6/6 each |
| primitive | bands / village | 3/3 | – | 6/6 | 6/6 |
| kingdoms | kingdoms / temples / rivalry | 3/3 | – | 6/6 | 6/6 |
| industrial | gunpowder / steam | 3/3 | – | 6/6 | 6/6 |
| industrial | coal | 1/3 | – | 2/6 | **4/6** |
| modern | atomic / alliances / borders | 3/3 | – | 6/6 | 6/6 |
| collapse | ruins / lost / relearn / survivors | 3/3 | – | 6/6 | 6/6 |
| alien | biomes / beasts / species | 3/3 | – | 6/6 | 6/6 |
| random | runs | 3/3 | – | 6/6 | 6/6 |
| cradles | rivers / agri / writing / city | 3/3 | – | 6/6 | 6/6 |
| islands, islands4 | sail / sea_trade | 3/3 | – | 6/6 | 6/6 |
| standoff | org | 1/3 | – | 4/6 | **6/6** |
| standoff | no_nukes / brink | 3/3 | – | 6/6 | 6/6 |
| space_race | station | 3/3 | – | 1/6 | **4/6** |
| space_race | colony | 3/3 | – | 0/6 | **1/6** |
| fantasy | peoples / monsters | 3/3 | 6/6 | 6/6 | 6/6 |
| fantasy | slay | 0/3 | 2/6 | 2/6 | **5/6** |

**What got worse.** Against mode-audit2, only Space Race fell: station 3/3 → 4/6 and colony 3/3 → 1/6. Part B did not cause this. mode-audit2 was run when the scenario started at era 13. Task 1 moved it to era 10, which gave 1/6 and 0/6 at 462da62, and Part B raised it from there. Nothing got worse against 462da62.

**Histories changed against 462da62:**
- **modern and standoff** (the transistor fab): every promise holds.
  - Modern population at year 60 changed by −6% to +0.5%: seed 3 6.69M → 6.30M, seed 5 6.43M → 6.21M, the others within 1%.
  - Standoff population at year 110 changed by −6% to +12%.
- **space_race**: as in 8d.
- **fantasy, alien**: the hunting party. Alien changed slightly: seed 1 has 10 → 12 settlements.
- **random**: uses `Math.random` by design (`randomizeConfig`), so its rows differ in every run whatever the code.
- **All other modes are identical.**

## TDD evidence

| Root cause | Test | RED | GREEN |
|---|---|---|---|
| 8e year-0 founding | startDiplomacy "founded in the first year of play counts" | expected false to be true | passes |
| 8b hunting party | monsters "sends hunters … 8 tiles away" | after 36 months hp 220 | passes |
| 8c ties and coal-less nations | coalPromise (2 tests) | expected 1 to be +0; expected false to be true | passes |
| 8d fab at transistors | modern-civ "chip fabs come with transistors" | Selolarese Tribe: expected false to be true | passes |

## Verification (on b6beca0's code; the data commit adds no source)
- `npx tsc --noEmit`: clean.
- `npm test`: **70 files, 851/851 passed** (`t8b-evidence/npm-test.txt`).
- `npm run e2e`: **136/136 checks passed**. I ran it because the scenario and bootstrap files changed.
- `node tools/param-registry.mjs`: rerun, giving 126 parameters with `monsterHuntRadius` [S].
- `guide-facts`: not needed (no new source files).

## Commits
- `184dea6` fix(scenarios): the Standoff goal skipped organizations founded in the first year of play (organization was 4/6, now 6/6)
- `e591351` fix(ecology): only towns within 3 tiles fought a monster, and those were hamlets (a monster slain was 2/6, now 5/6)
- `5b4bbf7` fix(audit): the coal check ranked ties by array order, left out coal-less nations and used the era label (coal-rich nations industrialise first was 2/6, now 4/6)
- `d525d04` fix(technology): chip fabs came only with microprocessors (era 11), so era-10 economies made no electronics for their spaceports (a space station was 1/6, now 4/6)
- `b6beca0` data(audit): mode-audit-3 (all modes, 6 seeds) on the final Part B code; Part B probe scripts and outputs

## Files changed
- **Source:**
  - `src/ecology/ecology.ts`
  - `src/config/balance.ts`
  - `src/technology/techData.ts`
  - `src/scenarios/scenarios.ts`
  - `src/sim/bootstrap.ts`
  - `src/sim/types.ts`
  - `scripts/mode-audit.ts`
- **Tests:**
  - `tests/ecology/monsters.test.ts`
  - `tests/modes/coalPromise.test.ts` (new)
  - `tests/civilizations/modern-civ.test.ts`
  - `tests/politics/startDiplomacy.test.ts`
- **Docs and data:**
  - `docs/PARAMETERS.md` (regenerated)
  - `docs/data/round10/mode-audit-3.txt`
  - `docs/data/round10/t8b-probes/*` (7 probes and 14 outputs)

## Commands
```
npx tsx scripts/mode-audit.ts <mode> 6
npx tsx docs/data/round10/t8b-probes/fantasy-probe.ts 6 200
npx tsx docs/data/round10/t8b-probes/coal-probe.ts 6 120
npx tsx docs/data/round10/t8b-probes/standoff-probe.ts 6 110
CHECKPOINT=<dir> npx tsx docs/data/round10/t8b-probes/space-probe.ts 6 450
npx tsx docs/data/round10/t8b-probes/space-gate-probe.ts <seed> 210
npx tsx docs/data/round10/t8b-probes/electronics-probe.ts 1
npx tsx docs/data/round10/t8b-probes/energy-probe.ts
```

## Concerns
1. **Era-10 electricity supply is 1–10% of demand** (energy-probe, before and after). This caps chip-fab output and keeps Space Race worlds 0 and 3 without a spaceport. It probably also bears on Part D's fuel mix, emissions and early famine. Routed to Part D, not fixed here.
2. **The colony promise is unrealistic from era 10 at 150 years.** Options and my recommendation are in 8d; this is the owner's or controller's decision.
3. **The fab change alters every history that reaches transistors.** Modern population at year 60 is −6% to +0.5%. Part A's era-10 advance audits (36/36) were not rerun. They ran 150 or 300 years, longer than this budget allowed; the controller may want a rerun after Part D.
4. **Industrializing wording.** "steam: someone reaches the industrial era" cannot fail, because the start is already era 7. The description ("Gunpowder empires on the brink of the steam age") does not match the era-7 start. The start also hands coal-less nations steam engines that then decay. I left all of this alone because it is wording or owner territory.
5. **Hunting parties take no losses** and only strike the monster, so a dragon 8 tiles away cannot hurt its hunters. That is acceptable for an [S] stylisation, but it is a simplification.
6. **Space Race world 2's world population** reaches 122–247M by years 400–450 through colony independence and new civs (18M before the fix, too). This is outside the horizon, but worth a look.

## Progress notes (kept from the run)
- Baseline `mode-audit <fantasy|industrial|standoff|space_race> 6` started at 462da62 (t8b-evidence/before-*.txt).
- Baseline at 462da62 (6 seeds): fantasy slay 2/6; industrial coal 2/6; standoff org 4/6; space_race station 1/6, colony 0/6.
- Probes written: fantasy-probe.ts (done, before), space-probe.ts (450 y, checkpointed), coal-probe.ts (real vs no-coal counterfactual).
- 8e DONE: cause = goal check `founded > startYear` skipped orgs founded in year 0 (worlds 2, 3). Commit 184dea6. standoff org 4/6 -> 6/6 (after-standoff.txt).
- 8c measured: counterfactual (no coal) lowers mean era-7/8 adoption, techScore and GDP/head in 6/6 worlds; era label is 7 for nearly all (ties). Audit check drops coal-less nations and ranks ties by array order. Next: measurement fix + test.
- 8b DONE: commit (fix(ecology) hunting party, monsterHuntRadius 10). slay 2/6 -> 5/6; kills 2 -> 12 (fantasy-probe-after.txt).
- 8d in progress: cause found = CHIP_FAB unlocked only at microprocessors (era 11); era-10 economies make no electronics, spaceport (300 elec) waits decades. Fix staged (techData + modern-civ test, RED/GREEN done), not committed; measuring space-probe-after1 (ck-after) and after1-space_race.
- 8c DONE: commit 5b4bbf7 (audit measurement). coal 2/6 -> 4/6, histories unchanged.
- 8d fix committed (fab at transistors): station 1/6 -> 4/6, colony 0/6 -> 1/6 at 150 y. Remaining cause: era-10 electricity supply 1-10% of demand, fabs idle (energy.ts scratch) -> route to Part D. Colony horizon: propose, not change.
- Next: mode-audit all 6 (CHECKPOINT not supported by mode-audit; ~15 min) -> mode-audit-3.txt.

## Follow-up (controller rulings)

Commit `acb0d6b`. Histories are unchanged: the per-seed metrics match mode-audit-3 exactly.

**1. Space Race colony**
- **New copy** (written with the ux-copy skill): "Atomic-age rivals race to orbit. Who gets there first, and who one day settles another world?"
- **Objectives** (`scenarios.ts`):
  - new `race`: "Two rival nations launch rockets into space" (at least 2 nations with `space.launches > 0`);
  - `station` is unchanged;
  - the colony is relabelled "Long-term goal: a permanent off-world colony is founded".
- **Mode audit:** the promises are now `race` and `station`. The colony is no longer pass/fail. It appears in each seed's metrics as `colony` (first year, or null), through a new optional `ModeSpec.report`.
- **Results (6 seeds, 150 years):**
  - race 3/6;
  - station 4/6;
  - colony years null, null, 147, null, null, null;
  - long run (450-year probe): a colony in 2/6 worlds, in years 148 and 368.
- **Why race is only 3/6:** it follows the electricity shortage (concern 1). Spaceports need electronics, which the fabs cannot make without power.
- **Test** (`tests/modes/promiseCanFail.test.ts`):
  - the race fails with no launches, and with one nation launching alone;
  - it passes with two nations;
  - the colony is not a promise, and its label says long-term.
  - RED: the promise ids did not exist (4/4 failed). Now GREEN.

**2. Industrializing**
- **New copy:** "Steam-age nations at the dawn of industry. Coal decides who pulls ahead."
- **Promises:**
  - `gunpowder` (Renaissance at the start) becomes `industrial`: every nation starts in the Early Industrial era. Result 6/6.
  - `steam` becomes `late`: someone reaches the Late Industrial era (8) within 120 years. Result **3/6** (worlds 2, 3 and 5, in years 101, 115 and 99).
  - Historical yardstick: Britain went from early steam (about 1760) to the second industrial revolution (about 1870) in about 110 years.
  - `coal` is unchanged at 4/6.
- **Test:** `late` fails with every nation at era ≤ 7, and with only a fallen nation at era 8. It passes when a living nation reaches era 8. `steam` no longer exists.

**3. `monsterHuntRadius`**
- The description now says the [S] hunt ignores war, hostility and reachability (a town can hunt across water) and that its hunters take no losses.
- `node tools/param-registry.mjs` rerun (126 parameters).

**Mode audits**
- `npx tsx scripts/mode-audit.ts industrial 6` and `npx tsx scripts/mode-audit.ts space_race 6` were run on the follow-up code.
- Those two sections of `docs/data/round10/mode-audit-3.txt` were **updated in place**, with a header note.
- These runs take about a minute each, and `mode-audit.ts` has no checkpointing. Both finished before the worker restarted (`t8b-evidence/fu-*.txt`).

**Verification**
- `npx tsc --noEmit`: clean.
- `npm test`: 71 files, **855/855 passed**.
- `npm run e2e`: **135/135 passed**. The one check fewer than in Part B ("phone: older posts load on scroll") runs only when the random e2e world has 20 or more posts; it did not fail.

**Note:** STATUS item 7 and VALIDATION §R10 still quote the old Space Race and Industrializing promises. They are for Task 10.
