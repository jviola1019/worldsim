# Task 5 report
Implemented in src/ecology/ecology.ts: pickTarget head-home branch (fed pack with hab<0.2 -> best habitat tile within 12), step 1 home prey within 12 (habitat>=0.2), step 2 ranging within 24 (realm rule: aquatic flag equal, herbivore, not flying, owner 0, standable tile), then existing random habitat search. Feeding: hunger = fed>=0.5 ? 0 : hunger+1 (predators only). 12/24 are module constants (HOME_SEARCH/RANGE_SEARCH), no BALANCE change, no param-registry rerun.
Tests (tests/ecology/predation.test.ts, new describe "design 6.3"): a,b,c,d,e, realm test, 24-month no-prey containment. RED before implementation: (b),(d),(e) failed as expected. GREEN after: tests/ecology 28/28. Full suite 67 files / 780 tests pass; tsc clean.
Re-measured test: "a great cat does not chase prey up into a cold mountain" previously had the cold herd as the only prey; by design (b) it is now a valid second-step target, so the test now adds a home deer herd and asserts the cat prefers it.
Life audit (life-t5.txt): 140/153 vs baseline 141/153. Land predators: still 0/9 persist (wolf, bigcat, crocodile home all dead). Seals home: 3/3 now extinct (baseline declined with 1/22/6 survivors: 1, 22, 6 -> 0,0,0 at end), seal hostile rows differ slightly. Humans: one new miss, desert life-2 (grows, expected fails; seed-chaotic shift, rng stream changed; humans otherwise same verdicts). Herbivores unchanged. Net: not better, so docs/data/round10/life-audit.txt NOT overwritten.
Concern: change does not fix land-predator persistence; seals are slightly worse (likely ranging 24 tiles into warm water). Root cause of the 0/9 is elsewhere (not diagnosed). The seal/human desert shifts need a decision.

## Root cause and fixes

Continuation after 3d90b23. Status: DONE_WITH_CONCERNS. One fix committed (51478e0, the audit's predator count). The land-predator goal (most hand-placed packs persist) is NOT met. Six model variants were tried as env-gated experiments and then reverted. None reached a majority, so the remaining causes need a bigger model change, which is the owner's decision. Evidence scripts and outputs are in `t5-evidence/` in this folder. They replicate the audit's drop exactly: same seed, same clone and the same "most prey within 8 tiles" site.

### Phase 1: instrumented evidence

**Wolf, life-0** (`trace.ts wolf life-0`). Dropped on steppe with 40 prey units within 8 tiles. The whole map holds 127 land prey units.

| month | wolves | hunger | prey in reach (5 tiles) | most it can kill | need | fed |
|---|---|---|---|---|---|---|
| 0 | 10.0 | 0 | none (deer 16 at 5.1 tiles, horse 24 at 8.2) | 0 | 3.0 | 0 |
| 12 | 5.1 | 12 | horse 27 | 0.55 | 1.54 | 0.35 |
| 60 | 2.7 | 60 | horse 19 | 0.38 | 0.81 | 0.47 |
| 120 | 1.8 | 120 | horse 13 | 0.26 | 0.54 | 0.48 |

- **First year.** The pack chose the richer horse herd at 8.2 tiles over the deer at 5.1 tiles. It aims at the herd's position at the moment of choosing, and it moves at about the speed the prey drifts (wolf 0.09 tiles a tick, horse 0.10). It had nothing in reach for 12 months, and starvation (7.5% a month) halved it.
- **After that.** The pack sits on one herd with fed just under 0.5. The 2% monthly kill cap is above the horse herd's realised growth (25% a year × genes × habitat × logistic term ≈ 1.2% a month), so the herd shrinks (27 → 13) and the pack ratchets down with it.

The other traces:

- **Great cat, life-0.** 6 → 3.0 in the first year (no prey in reach), dead at 36 months.
- **Crocodile, life-0.** 6 → 1.9 over 18 months with no prey in reach. Its speed is 0.03 against deer at 0.07. It then lived on one deer herd at fed about 0.6 and died at month 126.
- **Great cat, pred-0.** Its only prey was buffalo. Buffalo grow 12% a year, so the cap is 1% a month: 5 cats next to 20 buffalo had fed 0.09 and died in 20 months.

**Prey base at the audit's drop sites** (`preybase.ts`; prey units and herds within 5 / 12 / 24 tiles; no drop):

| site | year 0 | year 25 | year 100 |
|---|---|---|---|
| wolf life-0 | 0 / 40 (2) / 40 (2) | 0 / 69 / 298 | 41 / 150 / 485 |
| wolf life-1 | 0 / 79 (2) / 79 (2) | 94 / 485 / 812 | 161 / 474 / 801 |
| wolf life-2 | 0 / 40 (1) / 47 (2) | 0 / 0 / 75 | 0 / 24 / 92 |
| great cat life-0 | 0 / 40 / 40 | 69 / 138 / 263 | 41 / 246 / 592 |

Natural worlds are seeded with about 20 herds: 55 to 244 land prey units on 3,600 land tiles. Herbivores then grow 5 to 50 times over 100 years (`natcensus.ts`, 10 worlds). To hold (fed ≥ 0.5 at the 2% cap) a pack needs at least 7.5 prey units per predator within 5 tiles, or 15 with slow breeders. The best drop site has 0 to 41 units within 5 tiles.

**Loss accounting** (`acc-*.txt`, 10 seeds, wolf, great cat and crocodile):

- **Year-0 drops.** Starvation dominates: the pack is hungry in almost every month and dead in 1 to 5 years.
- **Worlds settled 50 years first** (prey base 1,300 to 5,000 units). Starvation is still the main loss, from boom and bust as prey herds drift in and out of the 5-tile reach. Growth is at most about 2.5% a month at habitat 1 and a quarter of that on 0.25 land, while starvation runs up to 12.5% a month. The second loss is the 4% hostile-land toll: cats and crocodiles cross cold hills between prey.

**Seals.** `seal.ts` follows the placed seals' lineage in the audit's exact clone.

| seed | audit count | placed seals | natural seals |
|---|---|---|---|
| life-0 | 0 at year 30 | 22 to 38 for 100 years | died out |
| life-1 | 0 at year 100 | 27 | 24 → 1 |

The audit counted `total − natural seals at the start`, so placed seals read as extinct whenever the natural ones died. The baseline's 1, 22 and 6 were the same artifact: at 6ccca01 the placed seals actually ended at 44, 26 and 0.

Measured properly (natural seals removed), placed seals persist in 10 of 10 worlds at both 6ccca01 and 3d90b23 (`exp0-*-pred10.txt`). Natural seals over 10 worlds: 37 and 79 at 6ccca01, 39 and 94 at 3d90b23. **3d90b23 did not harm seals.** The life-2 seal (dropped at 16 °C, the warm edge of its range) dies in both versions.

**Humans, desert life-2** (`human.ts`, the audit's exact case at each commit):

| commit | people at years 0 / 25 / 50 / 100 |
|---|---|
| fb9d821~1 | 24 / 50 / 72 / 173, moved |
| fb9d821, c499bbd | 173, moved |
| 6ddd15a | 24 / 50 / 72 / 183, stays 56% |
| 6ccca01, 3d90b23 | 183, stays 56% |

The cause is **6ddd15a (world pandemics drawn yearly)**, not predators. Human cases run in empty worlds with no herds, so the predator code never runs for them.

### Root causes

1. **Audit measurement (seals).** The audit subtracted the natural herds of the same species instead of excluding them. Fixed.
2. **Prey base at the drop.** The year-0 natural world is a seed population. Drop sites hold 1 to 3 prey herds (20 to 104 units within 24 tiles), far below what a placed pack of 4 to 10 needs (7.5 to 15 units each, within 5 tiles). Starvation kills the pack long before the prey grow.
3. **Predator dynamics** (these limit persistence even when prey is plentiful):
   - a fixed 2% monthly cap at or above most prey's realised growth, so no stable coexistence on one herd;
   - asymmetric slow growth against fast starvation, under boom-and-bust intake from herds drifting through a 5-tile reach;
   - the hostile-land toll paid on the routes between prey;
   - prey in reach that cannot feed the pack is worse than no prey for the first 3 months (no grace period).

### Experiments (reverted; land predators that hold / are alive at 100 years)

| variant | 10 seeds (pred-*) | 3 seeds (life-*) |
|---|---|---|
| HEAD | 1/30 · 1/30 | 0/9 · 0/9 |
| type-III refuge on kills, h = 15 (also tried h = 10 and 25) | 0/30 (best 2/30) | 0/9 |
| hunt reach 8 | 2/30 | 1/9 |
| re-aim monthly while hungry | 1/30 | 0/9 |
| re-aim + type III | 1/30 | 2/9 |
| reach 8 + type III | 3/30 | 0/9 |
| 3-month grace on partial prey | 2/30 | 1/9 |
| grace + type III + re-aim | 2/30 · 2/30 | 2/9 · 2/9 |
| starvation coefficient 0.25 → 0.1 (at most 5% a month) | 2/30 · 5/30 | 1/9 · 1/9 |
| world settled 50 years, HEAD code | **7/30 · 12/30** | 2/9 · 3/9 |
| settled 50 years + starvation 0.1 | **8/30 · 12/30** | 3/9 · 5/9 |
| settled 50 years + grace | 5/30 · 8/30 | 3/9 · 4/9 |

In settled worlds, wolves hold in 5 of 10 seeds. Great cats and crocodiles hold in 1 of 10: small packs of 2 to 4 die, and the hostile toll hurts them.

### Fix committed

- **51478e0** `fix(audit): count only the placed predator lineage in the life audit; audit data`. In `scripts/life-audit.ts`, natural herds of the same species are removed from the clone before the drop, and the count is the placed herd and its offspring (revision 3 in the header).
- **RED/GREEN** (a one-off check; the script has no unit test):
  - RED: `seal.ts` showed the audit count at 0 while the lineage was alive.
  - GREEN: the audit's seal rows now match the lineage, at 34 (life-0) and 39 (life-1).
- **Gate:** `tsc` clean; `npx vitest run` 67 files, 780 tests, all pass. No source code changed.

### Life audit (life-t5b.txt; copied over docs/data/round10/life-audit.txt)

- **Total:** 142/153, against 141/153 at baseline and 140/153 at 3d90b23.
- **Land predators at home:** 0/9 persist, unchanged.
- **Seals at home:** meet 2/3, against 0/3 at baseline.
- **Hostile rows:** all meet.
- **Herbivore rows:** identical to the baseline.
- **Human rows:** every verdict is the same except desert life-2, which is attributed to 6ddd15a.
- **Human counts:** several drift (for example steppe life-0, 77 → 108). These are also disease-era changes in empty worlds, and none changes a verdict.
- **Regressions caused by predator changes:** none.

### Files changed

- `scripts/life-audit.ts`
- `docs/data/round10/life-audit.txt`

### Concerns and options (the owner's decision)

- **A. Seed natural worlds nearer their herbivore carrying capacity** (`sim/bootstrap.ts seedLife`). The settled-world runs show it is the biggest single lever (1/30 → 7/30 hold, 12/30 alive). It affects every non-empty world: hunting, domestication and history.
- **B. Predator demography**:
  - starvation in line with real prey-crash declines (around 40 to 50% a year, not up to 80%);
  - a grace period for partial prey;
  - a type-III refuge.

  Together these add about one case on their own. Worth doing only alongside A or C.
- **C. Territorial hunting** (the bigger model change):
  - intake averaged over a home range rather than the herds inside 5 tiles each month;
  - packs that split or disperse when starving instead of dying in place;
  - a kill cap tied to the prey's realised surplus.
- **D. Audit expectations.** A pack of 4 to 10 dropped on 20 to 100 prey units would crash in reality too. Options: a drop sized to the local prey, a drop into a settled world, or "alive at 100 years" as the verdict for predators.
- **E. Docs.** STATUS item 11 needs updating (seals now hold where measured properly; land predators still 0/9). The baseline's 1, 22 and 6 seal numbers were an artifact.

## Mature ecosystems and territorial hunting

These are owner options A and C, in commit **02da987**. Status: DONE_WITH_CONCERNS. Land predators improved from 0/9 to 5/9 in the audit and to 60/90 over 30 more seeds, but great cats and crocodiles are still weak. Evidence scripts and outputs are in `t5-evidence/`:
- `preds.ts`: audit-style predator drops, lineage only, with an optional loss accounting through `acc.py` and `agg.py`;
- `trace.ts`: monthly trace of one drop;
- `p30-*.txt`: 30-seed runs (90 drops);
- `mature.ts`, `hunters.ts`, `wolves.ts`: census helpers.

### What was found, and the fix for each (RED, then GREEN, in tests/ecology/predation.test.ts)

**1. A natural world started as a sparse seed.** It had about 20 herds; its herbivores then multiplied 5 to 50 times in a century, so predators dropped at year 0 starved.
- **Fix A:** `seedWildlife` fills BALANCE.wildFill (0.7 [S]) of the land and water shares of the herd limit (`m.n/30`). Every herd is on habitat ≥ 0.5, at 60-100% of min(maxHerd, capacity).
- **Predators** start at BALANCE.predatorPreyBiomass (0.01 [E], Carbone & Gittleman 2002) of their realm's prey biomass within 12 tiles. Each prey herd's support is claimed once, and no pack is larger than its territory's prey can feed.
- **Seeded worlds at 96²:** about 225 herds at year 0 (was about 20); the limit is reached by year 50.
- **Tests:**
  - "wild herds fill most of the land share…" (RED: NaN, then GREEN);
  - "land predators start at about one hundredth…" (RED: 0.0021 > 1/300 failed before seeding, and 1.8% > 1% before claims were tracked; then GREEN);
  - "seeding is deterministic" (a guard).

**2. The 2% monthly cap sat above most prey's real growth.** Herds and packs ratcheted down together (phase 1).
- **Fix:** `preyReplaceable` is the herd's logistic growth at its size, at most its yield at half capacity, and times 2N/K below half (scarce prey is hard to find). The refuge is BALANCE.predationRefuge (0.25 [S]).
- **Tests:**
  - "a pack takes at most what a full herd can replace" (RED 0.81 > 0.53);
  - "a herd below the refuge is not hunted" (RED);
  - "three packs kept at full strength do not strip a herd in 20 years" (RED: 0 deer);
  - "a cropped herd grows back" (RED: 15.8, pinned).

**3. Every hunter took a herd's full surplus,** so herds were pinned at the refuge. Then equal shares rewarded splitting packs.
- **Fix:** `huntDemand` and `preyShare` share by need (`huntNeed`). Omnivores hunt BALANCE.omnivoreMeat (0.2 [S]) of their food.
- **Tests:** "two packs take no more than one" (RED 0.81) and "a pack of 12 gets six times a pair's share" (RED: ratio 1).

**4. A 5-tile reach made intake boom and bust.**
- **Fix:** huntReach 5 → 8 [S], the territory.
- **Test:** "fed by herds 6.5 tiles off" (RED).

**5. Packs starved in place.** They also all converged on the same prey, or set off across water or hostile land.
- **Fix:** `dispersalTarget` after BALANCE.predatorDisperseAfter (2 [S]) hungry months. A pack big enough (≥ 2× its smallest start) splits; otherwise it moves as one. It goes for the prey with the best share after the hunters already there, standing in its own country, by a path through habitat ≥ 0.2. A hungry pack keeps that target in `pickTarget`.
- **Tests (all RED first):**
  - split;
  - move;
  - keep going (RED: Infinity);
  - water;
  - claimed prey (RED: 36);
  - frozen waste.

**6. Cats and crocodiles wandered onto poor and hostile land.** Phase-1 traces: forest at 0.25, cold hills at 0.03-0.13.
- **Fix:** a fed pack on ground ≥ 0.5 with prey in its territory holds its range ("a fed great cat … stays", RED 6 > 1).
- **Fix:** prey anywhere in its territory counts as found, so it stays on home ground instead of ranging. Test: "a hungry crocodile … without walking out", RED 0.025.
- **Fix:** with home prey it beds down on its best ground within half its reach of the prey ("beds down on savanna", RED 0.25 ≠ 1).

**7. A little prey was worse than none.** One lean month took 12.5% of a pack; with no prey at all there are 3 months of grace.
- **Fix:** body reserves, `fed = max(fed, hunger > 3 ? 0.2 : 0.6)`.
- **Test:** "a pack fed last month loses nobody in a lean month" (RED 3.5 ≠ 4).

**8. Crocodiles are cold-blooded.** Crocodiles that failed were food-limited. Wild juvenile Nile crocodiles eat 0.2-0.5% of body mass a day; wolves about 6%.
- **Fix:** species `upkeep`, crocodile 0.1 (research-notes §1, new rows; search queries 9-11 logged).
- **Test:** "a crocodile needs a tenth" (RED 3 ≠ 0.3).

**Tried and reverted** (measured worse or no better):
- weighting each hunter's share by its habitat at the prey (niche): 53/90 drops, and 2 prey species lost to predation;
- seeding natural predators at 0.5 or 0.3 of the feeding cap: no gain;
- a re-aim interval, hunt reach alone, and a type-III refuge alone (phase 1).

### Measurements

Land predators that hold or grow at 100 years, over 30 extra seeds (`preds.ts`, the audit's drop with natural conspecifics removed). The first row is from the first report (10 seeds):

| code | wolf | great cat | crocodile | total |
|---|---|---|---|---|
| before this section (3d90b23/51478e0 code, 10 seeds pred-0..9) | | | | 1/30 |
| fixes 1-5 and 7 (fixes 6 and 8 not yet in) | 30/30 | 17/30 | 7/30 | 54/90 |
| + home-only dispersal | 30/30 | 19/30 | 9/30 | 58/90 |
| final (+ cold-blooded upkeep) | 30/30 | 18/30 | 12/30 | **60/90 (67%)** |

**Life audit** (`life-t5e.txt`, copied to docs/data/round10/life-audit.txt):
- **Total:** 148/153 (was 142).
- **Land predators at home:** 5/9 (was 0/9).
  - wolves 3/3: 4→17, 5→21, 8→53;
  - great cats 1/3: the life-2 jungle pack 4→9; the grass packs of 2 and 3 at 13-18 °C die;
  - crocodiles 1/3: life-2 4→12; the jungle packs of 2 and 3 at 19-20 °C die.
- **Seals at home:** 3/3 (78, 78, 47; baseline as measured: 0/3).
- **Hostile rows:** all meet.
- **Herbivore and human rows:** identical to life-t5b. Their cases run in empty worlds, so mature seeding does not reach them. The one human miss is still 6ddd15a.

**Wild audit** (new `scripts/wild-audit.ts`, 6 natural worlds × 200 years at 128², with a predator-free control; docs/data/round10/wild-audit.txt):
- **Predator species:** persist 13/16.
  - lost: great cats in wild-0 (20→0) and wild-1 (14→0), and a seeded pair of crocodiles in wild-0;
  - wolves and seals persist everywhere.
- **Herbivore species:** persist 106/107. The one loss (camels, wild-3) is also lost in the control.
- **Prey species lost to predation:** **0**.
- An earlier wild run, before fixes 3 and 5-8, had predators 15/15.

### Re-measured tests

Each failure was investigated before the test was changed:

- **predation.test.ts:**
  - "one month … at most the cap" and the realm test now bound the loss by the herd's yield at half capacity;
  - (e) uses a full horse herd and a pack of 1.5 (400 deer for 8 cats is no longer a meal by the new rule);
  - (a) and "beds down" set hunger 1, because a fed pack with prey now holds its range.
- **plan-tests predatorsReducePrey:** the single world's random draws swamped a 1%-a-month effect. One seed went 25.9 against 31.8; over 8 seeds B < A in 3. It is now 4 worlds × 3 months, deer on deer country, and wolves placed far away in the control (the same draws).
- **fuelOrder:** on int-elec the nation chosen now has 44 fossil plants and no coal in reach (a precondition). The other three worlds meet it (energy 88k-359k), so the test is now 4 worlds and needs at least 2 to meet the preconditions.
- **causal2 (#5) and startDiplomacy (Long Standoff)** failed once mid-way, then passed on the final code with no change. They are seed-dependent, and both pass now.
- **Gate:** full suite 67 files, 803 tests, all pass (209 s, was 188 s); `tsc` clean; param registry and guide facts regenerated.

### Files

- `src/sim/bootstrap.ts`
- `src/ecology/ecology.ts`
- `src/ecology/species.ts`
- `src/config/balance.ts`
- `docs/PARAMETERS.md`
- `docs/ARCHITECTURE.md`
- `docs/data/round10/{life-audit.txt, wild-audit.txt, research-notes.md}`
- `public/guide/facts.json`
- `scripts/wild-audit.ts` (new)
- `tests/ecology/predation.test.ts`
- `tests/integration/plan-tests.test.ts`
- `tests/economy/fuelOrder.test.ts`

### Concerns

1. **A clear majority is reached only on the larger sample.** It is 67% over 90 drops, but 5/9 in the 3-seed audit.
   - **Wolves:** 100%.
   - **Great cats and crocodiles:** 60% and 40%. They start small (2-6) at the cold edge of their range and hold in the 0.5-0.75 "fed" band without growing. A growing wolf population takes more of the shared prey.
   - **A realistic lever not taken:** crocodiles eat fish. They are excluded from the sea realm by the earlier review fix, and an amphibious realm would give them their own niche. Options left for the owner: that niche, a slower decline for very small packs, or an audit expectation of "alive" for founding groups of 2-3.
2. **Natural great cats were lost in 2 of 6 worlds** (wolves grew 70→120 and 110→240 there).
3. **Every world's history changes, and the cost rises.**
   - About 225 herds at year 0 on 96², and up to the limit on larger maps.
   - Bears and boar now hunt only 20% of their food.
   - Suite time +11%.
4. **Sources.** Biomass ratio and crocodile intake were read from abstracts and search summaries, not full texts; the notes say so.
5. **STATUS item 11 and VALIDATION §R10** still describe the old 0/9 and need updating (left to the controller).

## Fix round 1

Commit **6197cfa**. It changes tests only; no simulation code changed.

### Important 1: the realm test catches cross-realm hunting again

**The fix.** `tests/ecology/predation.test.ts`, "wolves on a coast do not eat fish, and seals do not take deer from the beach", now runs three clones with the same random draws:
- control: wolves far, seals far;
- wolves beside the prey, seals far;
- seals beside the prey, wolves far.

It asserts in this order:
1. `|control.fish − wolves.fish| < 0.05` ("fish taken by wolves");
2. `|control.deer − seals.deer| < 0.05` ("deer taken by seals");
3. wolves do take deer (> 0.05);
4. seals do take fish (> 0.5).

**Proof that the test catches the bug.** I removed `&& !!q.aquatic === !!sp.aquatic` from the prey filter in `herdsMonthly` (ecology.ts line 415), then restored it with `git diff --stat` empty:
```
npx vitest run tests/ecology/predation.test.ts -t "own realm"
(filter removed)   × wolves on a coast do not eat fish, and seals do not take deer from the beach
                   AssertionError: fish taken by wolves: expected 2.4000000000000057 to be less than 0.05
                   Tests  1 failed | 38 skipped (39)
(filter restored)  Tests  1 passed | 38 skipped (39)
```
2.4 is exactly the pack's need, 8 × 0.3.

### Important 2: predatorsReducePrey is back to 4 years

The test keeps the equal-draw design (the same 12 wolves, far away in the control) at the original 4-year horizon.

**Measured over 12 worlds** (`plan-eco`, `plan-eco-1..11`; one-off script, output in scratchpad `prp-12.txt`). Deer totals in the control and hunted runs:

| point | outcome |
|---|---|
| 3 months | hunted lower in 8 of 12 |
| 4 years | hunted lower in 9 of 12 |
| 4 years, totals | 345 control against 253 hunted (−27%) |

The 4 worlds the previous version used would have failed at 4 years (control 97.7, hunted 114.4).

**Finding, for VALIDATION and STATUS.** Wolves do reduce prey in aggregate, but a single world can go either way.
- Once the wolves' own random draws differ, each deer herd's fate diverges: whether and when it splits, where it wanders, and whether it reaches good grazing.
- In plan-eco-2 the control herd stayed as one herd, wandered and starved to 3. The hunted herd split early and kept 22.
- Under the new kill rule a pack takes about 1% of a deer herd a month (was a flat 2%), and the 12 wolves starve down to 0–3 within 2–4 years. So the predation signal is about the size of the herd-fate noise in any one world.

The test now asserts that hunted < 0.9 × control in total and that the hunted deer are fewer in more than half the worlds.
```
npx vitest run tests/integration/plan-tests.test.ts -t predatorsReducePrey   → Tests 1 passed | 13 skipped (14), 3.6 s
npx vitest run tests/ecology/predation.test.ts tests/integration/plan-tests.test.ts → Test Files 2 passed, Tests 53 passed
npx tsc --noEmit -p .   → clean
```

### Baseline: wild audit on the 6ccca01 code

Run in a temporary worktree with the script copied in, then the worktree was removed. Output: `wild-baseline-6ccca01.txt`.
```
git worktree add --detach <scratch>/wt-base6 6ccca01; cp scripts/wild-audit.ts <wt>/scripts/; npx tsx scripts/wild-audit.ts 6 200 128
```

| 6 worlds × 200 y at 128² | 6ccca01 (before task 5) | 02da987 (now) |
|---|---|---|
| land predator species seeded / persisting | 2 / **0** (one great-cat herd of 6 in wild-1, one wolf herd of 13 in wild-4; both lost) | 13 / **10** (wolves 6/6, great cats 4/6, crocodile 0/1) |
| seal populations seeded / persisting | 6 / 6 | 3 / 3 |
| all predator species persisting | 6/8 | 13/16 |
| herbivore species persisting | 66/69 (elephants lost in 2, camels in 1; all lost in the control too) | 106/107 (camels in 1, lost in the control too) |
| herbivore species lost to predation | 0 | 0 |

**Judgement.**
- Before task 5, natural worlds barely had land predators, and none lasted. Great cats lost in 2 of 6 worlds and crocodiles in 1 is a gain, not a regression.
- Fewer worlds now start with seals (3 against 6): the biomass rule (1:100) places seals only where fish biomass, weighted by the fish's tiny `meat`, is large. Where seals start, they persist.
