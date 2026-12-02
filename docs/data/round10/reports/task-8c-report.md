# Task 8 Part C report: 8g (predators) and 8h (catastrophe realism)

**Status: DONE_WITH_CONCERNS.** Start: acb0d6b. End: 7489fa6. Nothing pushed.

Probe scripts and outputs are in `docs/data/round10/t8c-probes/` (outputs in `out/`). All runs are 96² Realistic natural worlds unless stated.

## Commits

| commit | what |
|---|---|
| 473ad51 | fix(ecology): crocodiles fish (hand-placed crocodiles 12/30 -> 27/30 at that commit) |
| ff0a3ca | fix(ecology): the step-1 prey filter takes only prey the pack eats (omnivore picks 40/449 -> 0/430) |
| b459bcb | fix(ecology): great cats live in forest (hand-placed great cats 18/30 -> 25/30) |
| 6e6635a | fix(ecology): seals seeded against sea prey by head (worlds with seals 3/6 -> 6/6) |
| 0ebff2e | test(economy): the elder-care test checks every tick of a month (history-sensitive; broke at 6e6635a) |
| eb8012b | fix(catastrophes): an airburst leaves no crater (airbursts with a crater 2/2 -> 0/2) |
| 76e944e | fix(catastrophes): a geomagnetic storm always shows its aurora (pre-electric storms with an aurora 0/10 -> 7/7) |
| decc202 | test(economy): the electricity twin sums energy over 15 years, and fuel order runs 8 worlds (both broke at 6e6635a) |
| 48630a8 | data(ecology): probes, 30+30 drops, life audit, wild audit, seal and catastrophe outputs, guide facts |
| 7489fa6 | docs(ecology): a comment-only fix (the great-cat comment was in the wrong place and named IUCN, which was not read) |

## 8g. Predators

### Baseline and cause-finding experiments (no code change)
The baseline is acb0d6b with 30 extra drops: `preds.ts` uses the life audit's placement, removes natural members of the same species, counts only the placed lineage, and calls a drop persistent when it ends at 0.8 of its start or more.
- **Result:** wolves 30/30, great cats 18/30, crocodiles 12/30. This matches Task 5. Output: `out/base-p30.txt`.

Then other species were removed from the clone before the drop (preds.ts `NORIVALS`):

| removed | great cats | crocodiles |
|---|---|---|
| none (baseline) | 18/30 | 12/30 |
| every other land predator | 27/30 | 28/30 |
| wolves only | 27/30 | 20/30 |
| great cats only | — | 22/30 |

What this shows:
- **Great cats:** the competitor is wolves.
- **Crocodiles:** both wolves and great cats compete with them.
- **Not the cause:** start size and temperature do not predict failure. Crocodile packs of 6 failed 7 times in 10. Failures happened at 19-27 °C.

### Fix 1: crocodiles fish (473ad51)
- **Cause:** crocodiles had no niche of their own. They hunted only land herbivores. These were shared by need with every wolf and cat within 8 tiles, so crocodiles were ground down in shared territories (traces: `out/trace-croc-pred4-base.txt`, `trace-croc-pred6-base.txt`).
- **Fix:** a new species flag `fishes` (crocodile only) and a shared rule `hunts(sp, q)` in ecology.ts: herbivores of the hunter's own realm, not birds, plus fish shoals for a hunter that fishes. The rule is used in:
  - the monthly feeding;
  - `huntDemand`;
  - `preyInTerritory`;
  - and, after fix 2, the step-1 filter.

  Ranging and dispersal stay on land. Seeding is unchanged for crocodiles.
- **Justification:** Wallace & Leslie 2008 (J. Herpetology 42: 361-368, Okavango, 286 crocodiles). The diet changes with size, and subadults, the largest class sampled, ate mainly fish. Source: abstract and search summary, not the full text. Added to research-notes §1 and the search log.
- **Test** (`tests/ecology/predation.test.ts`), "a crocodile on a warm shore lives on the fish shoal beside it, while wolves on the same shore still take no fish". It compares three clones with the same draws.
  - **RED:** `fish taken by crocodiles: expected 0 to be greater than 0.1`.
  - **GREEN:** 40/40 in the file. The realm regression test, where wolves take no fish, still passes.
- **Before/after (30 drops):** crocodiles 12/30 -> 27/30 at this commit (`out/fix1-croc.txt`); wolves 30/30; great cats 21/30.

### Fix 2: the step-1 prey filter (ff0a3ca)
- **Cause:** `edible` in `pickTarget` step 1 accepted anything that was not a predator, including boar and bears. The monthly feeding never takes them.
- **Fix:** `edible` uses `hunts(sp, q)`.
- **Test:** "a hungry wolf pack passes over a boar sounder beside it for the deer further off".
  - **RED:** `heads for the deer: expected 13 to be <= 4`.
  - **GREEN.**
- **Before/after:** `omni.ts`, 30 natural worlds at year 25, every wild land predator made hungry, then one `pickTarget`. Picks aimed at omnivores: 40/449 before, 0/430 after (`out/omni-before.txt`, `out/omni-after.txt`).
- **30 drops** (`out/fix2-omni.txt`): wolves 30, great cats 18, crocodiles 25. This is within the spread between runs.

### Fix 3: great cats live in forest (b459bcb)
- **Cause, from loss accounting** (`acc-instrumentation.patch`, a temporary hook, not committed; `out/acc-cat.txt`, `acc-cat-nowolf.txt`, `acc2-cat.txt`):
  - With wolves in the world, cats spent 34% of herd-months fed 0.5-0.75, where they do not grow. Without wolves it was 13%.
  - Hungry months: 2,450 with wolves against 918 without. Starvation losses: 428 against 216.
  - At the cats' prey, wolves standing on their own good ground (forest, steppe and hills) needed 139,748 prey units, twice the cats' own 69,381. Wolves on marginal ground needed 27,724.
  - The drop sites are cold grass at 12-17 °C beside forest and steppe, which is prime wolf country. Cats could not use that forest: it counted 0.25 for them, so they grew at a quarter of the rate and kept off it.
  - Trace evidence: `out/trace-cat-pred7-fix1.txt` against `trace-cat-pred7-nowolf.txt`, and `trace-cat-pred6/9-base.txt`.
- **Fix:** add `T.FOREST` to the great cat's biomes. The model's great cat stands for lion, tiger, leopard and jaguar. Wikipedia's habitat sections say "the tiger mainly lives in forest habitats", the leopard lives in woodlands and riparian, rain and temperate coniferous forest, and "the jaguar prefers dense forest". These pages were read through a page summary, first part only; the IUCN accounts they cite were not read. Steppe and hills stay at 0.25.
- **Test:** "warm forest is home ground for a great cat …; steppe and hills are not".
  - **RED:** `forest: expected 0.25 to be 1`.
  - **GREEN.**
- **Re-measured test:** "a great cat hunting deer that stand in forest beds down on savanna" now puts the deer on hills, because forest is cat country now. Its intent is unchanged.
- **Measured and not adopted** (outputs kept):
  - Kill priority by body size, i.e. interference competition: the dominant hunter takes its share first (`exp-rank.patch`). Wolves 27, great cats 20, crocodiles 29 (`out/exp-rank.txt`). Cats did not gain and wolves lost.
  - Splitting only at 2 × start[1]: wolves 29, great cats 17, crocodiles 25 (`out/exp-split.txt`).
- **Runtime check before the change:** with forest added at runtime, great cats 25/30 and wolves 30/30 (`out/exp-catforest.txt`).
- **After the commit:** wolves 30, great cats 25, crocodiles 25 (`out/fix3-catforest.txt`).

### Fix 4: natural seal seeding (6e6635a)
- **Cause** (`seals.ts`, the 6 wild-audit worlds at 128², `out/seals-base.txt`):
  - The 1:100 biomass rule weighed prey by `meat`. A fish-shoal unit's meat (0.01) is a fishing catch value: a whole shoal is less food than one whale.
  - The best seal spot in each world held 30-40 biomass units of fish. A founding group of 10 seals needs 150.
  - The 3 worlds that had seals got them only from whale biomass, and seals do not eat whales.
- **Fix:** for a sea predator, prey is weighed by head, one prey unit per predator unit, which is how the monthly feeding counts it. Land seeding is unchanged.
- **Test:** "natural worlds with cold coasts and fish start with seals, placed against the fish around them". Four worlds; every seal herd stays at or below 1% of the sea prey units within 12 tiles.
  - **RED:** `wild-0 seals at most 1% … expected 12.9 to be <= 8.6`; three of the worlds had no seals at all.
  - **GREEN.**
- **Rejected alternative:** seeding by the feeding cap alone gave about 150 seal herds and about 3,600 seals per world.
- **Before/after:**
  - Worlds with seals at year 0: 3/6 -> 6/6, with 18-26 herds and 228-340 seals each (`out/seals-head.txt` at 547493c; the year-0 counts match `out/wild-audit-final2.txt`). Before Task 5 it was 6/6 with about 10-24 seals each. (corrected in round 11 review, item 4)
  - In the wild audit, seals grow to about 900-1,450 by year 50 and hold there.

### Re-measured, final code (76e944e)

**Hand-placed predators persisting 100 years:**

| species | pred-0..29 before (acb0d6b) | pred-0..29 after | pred-30..59 before | pred-30..59 after | 60 drops before → after |
|---|---|---|---|---|---|
| wolf | 30/30 | 30/30 | 30/30 | 30/30 | 60/60 → 60/60 |
| great cat | 18/30 | 25/30 | 17/30 | 22/30 | 35/60 → 47/60 (78%) |
| crocodile | 12/30 | 22/30 | 8/30 | 26/30 | 20/60 → 48/60 (80%) |
| seal | 30/30 | 30/30 | — | — | — |

Files: `out/base-p30.txt`, `final-p30.txt`, `base-p30b.txt`, `final-p30b.txt`, `base-p30-seal.txt`.

**Crocodile spread:** the pred-0..29 crocodile result moved between 27, 25 and 22 over the commits that followed fix 1. The drops are chaotic, so a change anywhere moves single outcomes. A run with seals removed also gave 22/30 (`out/exp-final-noseal.txt`), so seals are not the cause. 24 of 30 crocodile sites have fish within 8 tiles (`out/crocfish.txt`), and the failures also mostly have fish nearby.

**Life audit** (`npx tsx scripts/life-audit.ts 3 100 96`, copied to `docs/data/round10/life-audit.txt`):
- **Total:** 152/153, against 148/153 in Task 5.
- **Land predators at home:** all 9 meet.
  - wolves: 10→28, 5→24, 4→18;
  - great cats: 6→14, 3→8, 2→5;
  - crocodiles: 6→8, 3→10, 2→17.
- **Seals at home:** 3/3.
- **The one miss:** humans in desert, life-2. This is known (6ddd15a, Task 5).

**Wild audit** (`npx tsx scripts/wild-audit.ts 6 200 128`, copied to `docs/data/round10/wild-audit.txt`):

| | Task 5 (02da987) | now |
|---|---|---|
| predator species persisting | 13/16 (great cats lost in wild-0 and wild-1, crocodiles lost in wild-0) | **19/19** |
| seal populations | 3/3 seeded | 6/6 seeded, all persist |
| herbivore species persisting | 106/107 | 104/107 |
| herbivore species lost to predation | 0 | **2** (elephant in wild-2: 114 → 0, control 25; buffalo in wild-5: 51 → 0, control 99) |

Variants (`wild-variant.ts`):

| variant | species lost to predation | other result |
|---|---|---|
| seals removed in both runs (`out/wild-noseals.txt`) | 0 | — |
| no forest for great cats (`out/wild-catnoforest.txt`) | 1 (camel) | great cats and crocodiles lost in one world each |
| crocodiles do not fish (`out/wild-nofish.txt`) | the same 2 | — |

`slots.ts` shows the mechanism (`out/slots-final.txt`):
- Every world runs at its herd limit of 546 from year 25.
- Seals hold about 22-25 of those slots from year 0 onwards.
- The predator-free control also removes the seals, so it has those slots free for land herds.
- So the "lost to predation" count is confounded with competition for herd slots (see concern 1).

## 8h. Catastrophe realism

### Airburst (eb8012b)
- **Cause:** `asteroidImpact('airburst')` called `triggerDisaster('meteor', r 2, look 'airburst')`. The look changed only the drawing, so the simulation still ran a ground strike: crater tiles at d² ≤ 1.5 and scattered ignition.
- **Fix:** `airburst` is its own disaster kind in `environment.ts`, with radius `AIRBURST_RADIUS` = 2.6.
  - **Source:** Tunguska flattened more than 2,150 km², which is 21 tiles at about 100 km² a tile.
  - **Effects:** vegetation drops to 30% on land across the radius; fire starts on the ground-zero tile only (more than 100 km² was charred and the blast put most fires out); buildings are wrecked with chance 0.4 × closeness.
  - **Unchanged:** the death rule (the meteor rule, severity 1), and there is no crater and no terrain change. The reach did change: it grew from 2 to 2.6 tiles, so towns just outside 2 now take deaths, and the effect on them is unmeasured. (corrected in round 11 review, item 1)
  - **Drawing:** `DISASTER_FX.airburst` (fireball in the sky, then smoke) is unchanged and is now picked by the kind.
  - **Sources:** Wikipedia's Tunguska event page (summary, first part) and Britannica's 100 km² figure through a search summary. Added to research-notes §3.
- **Test** (`tests/world/catastrophes.test.ts`), "flattens the forest over about 2,150 km² … and burns only near ground zero, with no crater".
  - **RED:** `no crater: expected 62 not to be 62` (62 is `B.CRATER`).
  - **GREEN.**
- **Before/after** (`catastrophe.ts` part 1, identical clones of an era-8 world; `out/catastrophe-{before,after}.txt`):

  | site | craters | flattened land tiles | burning tiles | standing buildings (within 4) | deaths |
  |---|---|---|---|---|---|
  | capital | 5 → 0 | 5 → 16 | 0 → 1 | 33 → 28 before, 33 → 31 after | 12,298 both |
  | wild woodland | 5 → 0 | 5 → 19 | 0 → 1 | — | — |

### Aurora (76e944e)
- **Cause:** `solarStorm` logged its event only `if (hit || superflare)`. The aurora is drawn by the event, so a storm in a world with no electrified nation drew nothing.
- **Fix:** the storm is always logged, with importance 2 when it hits no grid and 3 when it does. Grids and electronics are still damaged only in electrified nations, and the title says how many ("1 nation" or "N nations"). A superflare that hits no grid no longer says "0 nations".
- **Sources:** Carrington 1859 (auroras at low latitudes before any grid) and the 1989 Québec blackout, both through a search summary. Added to research-notes §3.
- **Tests:**
  - "in a world with no electrified nation the storm is logged and the aurora drawn, and nobody loses power". **RED:** `expected +0 to be 1` (no event). **GREEN.**
  - "electrified nations still lose their grids, and the storm says how many" (a guard; it passed before the change too).
- **Before/after** (`catastrophe.ts` part 2, 6 Realistic prehistoric worlds × 300 years at 64²):
  - **Before:** 10 storms drawn, 0 logged.
  - **After:** 7 storms drawn, 7 logged and an aurora drawn for each.
  - The totals differ because the histories diverge.
  - Every natural airburst now also changes history: no permanent crater tiles, a wider flattened area, and different random draws.

### Effects kept working
The existing `tests/sim/conceptFx.test.ts` aurora and airburst checks pass, as does "the new effects change no history". e2e passes 135/135.

## Re-measured tests (each failure was investigated and bisected first)
All three started failing at 6e6635a. The seal herds change every natural world's random history. I bisected over every Part C commit (a worktree for each).
- **`tests/rendering/closeup.test.ts` elder care** (0ebff2e):
  - The test stepped one tick, and only the towns on that tick's monthly slot update. After the change those were fully employed, while 4 of the other 9 ticks still showed the care effect.
  - It now checks every tick of one month from the same history.
- **`tests/integration/causal2.test.ts` #5** (decc202):
  - The nation given electricity built 52 plants and used energy (111k at year 10). It then ran out of fuel at war (it mines no coal), so the final month read 0 against 0.
  - Energy use is now summed month by month over the 15 years.
- **`tests/economy/fuelOrder.test.ts`** (decc202):
  - The preconditions (owns fossil plants and mines coal) held in 1 of the test's 4 worlds.
  - It now runs 8 worlds. 4 qualify and all 4 make energy (`fuel.ts 8`, `out/fuel-head.txt` at 547493c). (corrected in round 11 review, item 3)

## Verification (once, on the final code)
| command | result |
|---|---|
| `npx tsc --noEmit -p .` | clean |
| `npm test` | 72 files, 862 tests passed (271 s) |
| `npm run build`, `npm run preview -- --port 4173`, then `npm run e2e` | 135/135 checks passed |
| `node tools/param-registry.mjs` | no change (no new BALANCE coefficients) |
| `node tools/guide-facts.mjs` | `public/guide/facts.json` regenerated (corrected in round 11 review, item 6: it does not run on Windows) |

Commit 7489fa6 is comment-only. After it, `tsc` and the ecology tests (56/56) were rerun.

## Files changed
- **Source:**
  - `src/ecology/ecology.ts`
  - `src/ecology/species.ts`
  - `src/sim/bootstrap.ts`
  - `src/world/catastrophes.ts`
  - `src/world/environment.ts`
- **Tests:**
  - `tests/ecology/predation.test.ts`
  - `tests/world/catastrophes.test.ts` (new)
  - `tests/rendering/closeup.test.ts`
  - `tests/integration/causal2.test.ts`
  - `tests/economy/fuelOrder.test.ts`
- **Data:**
  - `docs/data/round10/research-notes.md`
  - `docs/data/round10/life-audit.txt`
  - `docs/data/round10/wild-audit.txt`
  - `docs/data/round10/t8c-probes/**`
  - `public/guide/facts.json`

STATUS and VALIDATION were not touched.

## Concerns
1. **Herbivores lost to predation in the wild audit went from 0 to 2** (elephant and buffalo, both slow breeders).
   - **Evidence:** with seals removed from both runs it is 0, and every world runs at its herd limit of 546, where seals hold about 23 slots.
   - **Cause:** the global herd cap, a performance limit, makes sea predators compete with land herds for slots. The predator-free control frees those slots, so the metric blames predation.
   - **Options:**
     - (a) give each realm its own herd cap: land herds already exceed their area share (249 against 214), so this alone would cut land herds;
     - (b) leave seals out of the herd cap;
     - (c) seed fewer, larger seal colonies;
     - (d) accept it and document it.

     Recommendation: (b) or (d). This is the owner's or controller's call; I did not change the cap.
2. **Seals are now a large population:** about 230-340 at the start and about 900-1,450 by year 50 in each 128² world. The model's fish supports them, but it is far more than before Task 5 (10-126). Seals also count whales as prey in the model (a herbivore of their realm), which is not real; I left it alone and only removed its effect on seeding.
3. **Single drops are chaotic.** The crocodile pred-0..29 result moved between 22 and 27 with unrelated changes. The 60-drop figures (great cats 78%, crocodiles 80%) are the fairer measure. The 27/30 in the 473ad51 commit message is the value measured at that commit.
4. **Fuel, for Part D:** in `int-elec` worlds, era-7 nations own 22-49 fossil plants with no coal mined (int-elec, -1), and one mines 52k coal a year with no plants (int-elec-4). The electricity twin test failed because of exactly this fuel starvation. It is the energy system Part D will look at.
5. **Sources:** the crocodile diet, cat habitat, Tunguska and Carrington material came from abstracts, search summaries or the first part of a page summary, not full texts. The research notes say so for each row.
6. **Experiment patches:** `acc-instrumentation.patch` and `exp-rank.patch` are investigation patches stored as evidence. They are not applied to the game; `exp-rank.patch` is against the 473ad51 version of ecology.ts.

## Pre-review fix (coordinator rulings 1 and 2)

**Status: DONE_WITH_CONCERNS.** The wild-audit targets are met. Two trade-offs remain, described under "What got worse" below. Start: 7489fa6. End: e46c79c. Nothing pushed.

| commit | what |
|---|---|
| 3b625d0 | fix(ecology): seals eat fish only |
| 7e92ec4 | fix(ecology): separate land and sea herd caps |
| 2209bbb | fix(ecology): herds avoid goals in, and routes through, country they cannot live in |
| 7635049 | test(politics): the Standoff check is robust to history changes |
| e46c79c | data |

Outputs are in `docs/data/round10/t8c-probes/out/`.

### Ruling 2: seals eat fish only (3b625d0)
- **Cause:** `hunts()` let a sea predator take any sea herbivore, whales included.
- **Fix:** a new species field `eats`; the seal has `eats: ['fish']`. The rule applies everywhere `hunts` is used:
  - the monthly feeding;
  - `huntDemand`;
  - `dispersalTarget`;
  - the seeding's prey biomass and its feeding cap.
- **Source:** NOAA Fisheries species pages. Grey seals eat mainly fish, with crustaceans, squid and octopus; harbour seals eat mainly fish, with shellfish and crustaceans. These were seen through a search summary only. Added to research-notes §1.
- **Test:** "seals beside a whale pod with no fish take no whales …".
  - **RED:** `whales taken by seals: expected 0.0114 to be less than 1e-9`.
  - **GREEN.**
  - The seeding test now counts fish only.
- **Why seals reach about 1,000-1,700 per world.** It was neither whales nor the seeding:
  - **Whales:** seal seeding barely changed without them (228-340 seals at year 0, `out/seals-nowhale.txt`), and the numbers still rose after the whale fix.
  - **What limits them** (`balance.ts`, wild-2 and wild-3, final code, `out/balance-final.txt`): seals start at 0.6% of fish units by head. By year 100 they reach 2.9-3.0%, with herds at 75-79% of herd capacity and the fish in reach covering 74-81% of their need. Growth needs fed ≥ 0.75, so they are food-limited at the same rule every predator follows.
  - **Comparison with land predators:** land predators sit at 2.1-4.2% of their prey by head, and 0.6-1.1% by biomass. The roughly 1% by biomass on land is the 1:100 rule, so seals are at the same balance as land predators in the model's own measure (prey units per predator).
  - **Why no biomass ratio for seals:** a fish-shoal unit's `meat` is a catch value, not biomass. Seals × 0.15 against fish × 0.01 would read about 40%, which is meaningless.
- **Are the numbers realistic in absolute terms?** They are low, not high. UK waters hold about 160,000 grey and 44,000 harbour seals (SCOS 2022/2021, via a search summary), about 0.25 a km² over roughly 800,000 km². The rough area figure is not from SCOS. A 128² world's roughly 10,000 water tiles of about 100 km² hold about 1,100-1,700 seals, about 0.001 a km². So I did not change seal numbers further. Note added to research-notes §1.

### Ruling 1: the herd cap by realm (7e92ec4)
- **Fix:** `herdCaps()` gives land one herd per 30 land tiles and sea one per 30 water tiles, so the total stays at most the old cap. The counts are recomputed on every call rather than cached, because the coast moves and a cached count would differ after loading a save.
  - `herdsMonthly` counts each realm, including herds already split off that month. The old split check read `w.herds.size` alone and overshot to 547-550 of 546.
  - The seeding's predator pass respects the realm caps.
- **Test:**
  - "a land herd still splits when sea herds alone fill the old shared cap". **RED** on the old code: `the land herd split: expected 1 to be greater than 1`. **GREEN.**
  - "each realm stays within its own cap as a natural world runs" (a guard).
- **Herd count and save size** (one 6-world wild run, 200 years, `savesize.ts`):

  | | before (7489fa6) | after (final) |
  |---|---|---|
  | herds | 547-550 (cap 546) | exactly 546 (land 200-214, sea 332-346) |
  | largest save, raw `encodeWorld` (corrected in round 11 review, item 2) | 622.8 KiB | 622.1 KiB |
  | largest save, packed `packWorld` (the file the game writes) | not measured | 156.2 KiB |

  World: 128 × 128 tiles, 6 worlds, 200 years, Realistic, natural wildlife, no people.

  Files: `out/savesize-before.txt`, `out/savesize-capC.txt`, `out/savesize-head.txt` (all at 547493c except `before`, which is 7489fa6). (corrected in round 11 review, item 2)
- **Alternative measured, not adopted: cap A**, where land is counted alone against the whole cap (546) and sea against its area share.
  - Herds: up to 891.
  - Largest save: 711.6 KiB raw (+14%; not packed, corrected in round 11 review, item 2).
  - The same 6 × 200-year run took 106 s against 51 s (`out/timing-caps.txt`, `out/savesize-capA.txt`).
  - Wild audit: 19/19, 107/107, 0 lost (`out/wild-capA2.txt`).
  - 60 drops: wolves 60, great cats 46, crocodiles 52 (`out/exp-capA-p60.txt`).
- **This cap alone** (with the seal fix): 1 species lost to predation, elephants in wild-2 (`out/wild-capC.txt`).

### 2209bbb: herd movement (beyond the brief, explained)
**Why it was needed.** After the cap fix, elephants still died out in wild-2. As a test I made elephants unhuntable with a megaherbivore rule (`out/wild-wander.txt`). Elephants still died out by year 45 in the run with predators and survived in the control. So the loss was not predation: it came from the random stream and from how herds move.

Instrumented traces (`out/trace-*`; the hook was not committed) found the cause:
- **Camels on cold steppe** in wild-3 spent 15-43% of their months on tundra or hills at habitat ≤ 0.2, where they do not grow and lose 4% a month. This happened in both runs.
- **Elephants** in wild-2 walked straight lines across cold hills between jungle patches. Up to 75 of 120 herd-months were on habitat ≤ 0.2.
- **Three paths led there:**
  - the random goal search took the best of six random tiles, however poor;
  - herds then walked a straight line across whatever lay between;
  - a splitting herd sent its half to a random spot up to 12 tiles away.
- **The effect:** slow breeders with one or two herds left died out at random, and the predator-free control decided whether that counted as "lost to predation".

**Fix.** A herd standing on habitat ≥ 0.2 now takes only goals of habitat ≥ 0.2 that it can reach through such country (`clearPath`, now shared with dispersal); otherwise it stays put. A split-off half follows the same rule.

**Tests, each RED first:**

| test | RED |
|---|---|
| no frozen goal | 51/60 picks frozen |
| no goal across a frozen band | 46/60 across |
| a split-off half does not head into frozen country | 3 frozen when the split rule is removed |

**History impact:**
- Every natural world moves differently. Herds keep to their own country, and their random draws change.
- **Bisected test failure:** the Standoff test (7635049). In audit-standoff-1, an era-10 world where herds touch politics only through the random stream, no organization was founded in 110 years. Worlds 0, 2, 3 and 4 founded one by year 5 and world 5 by year 40 (year 38 at 547493c), so the Standoff organization rate is now **5/6, was 6/6**. The test now takes the first of worlds 0-2 that founds one. (corrected in round 11 review, item 5)
- **No other test changed:** `npm test` gave 868/868 after 7635049.
- **Predators are unaffected by this rule.** With predators exempt, the 60 drops were identical: 56/42/50 (`out/exp-predfree-p60.txt`).
- **The megaherbivore rule was not adopted.** Once the movement fix was in, it was not needed (`out/wild-path-megaprey.txt`: 19/19, 107/107, 0 lost). It also cut natural great-cat seeding, because elephant biomass no longer counted as prey: wild-4 got one pair, which died out (17/18, `out/wild-path.txt`). It is reverted and was never committed. The research-notes search log records it.

### Re-measured on the final code

**Wild audit** (`npx tsx scripts/wild-audit.ts 6 200 128` → `out/wild-audit-final2.txt`, copied to `docs/data/round10/wild-audit.txt`):
- predator species persisting: **19/19**;
- herbivore species persisting: **107/107**;
- herbivore species lost to predation: **0** (was 2);
- seals seeded **6/6**.
- Worlds wild-6 to wild-11 (`wild-variant.ts`, `WORLDS_FROM=6`; `out/wild-path-6to11.txt`): 18/18, 107/107, 0 lost. That run was on the build with the megaherbivore rule.

**Seals per world** (years 0, 50, 100 and 200):

| world | year 0 | year 50 | year 100 | year 200 |
|---|---|---|---|---|
| wild-0 | 228 | 1,025 | 1,087 | 1,131 |
| wild-1 | 251 | 1,082 | 1,160 | 1,067 |
| wild-2 | 290 | 1,136 | 1,307 | 1,202 |
| wild-3 | 266 | 1,078 | 1,185 | 1,089 |
| wild-4 | 340 | 1,461 | 1,688 | 1,676 |
| wild-5 | 266 | 1,107 | 1,194 | 1,165 |

**60 drops** (`preds.ts`, pred-0..59, `out/final2-p60.txt`):

| species | pushed code (7489fa6) | final |
|---|---|---|
| wolves | 60/60 | **56/60** (59 alive) |
| great cats | 47/60 | **42/60** |
| crocodiles | 48/60 | **50/60** |
| seals | 60/60 | 60/60 |

**Life audit** (`npx tsx scripts/life-audit.ts 3 100 96` → `out/life-audit-final2.txt`, copied to `docs/data/round10/life-audit.txt`): **149/153** (was 152/153). The misses:
- crocodile home life-1: 3 → 0;
- great cat home life-1: 3 → 0;
- mammoth home life-2: 11 → 5, in an empty world. The old code's own run of this case swings between 5.4 and 12 (`mam.mts`, a scratch script that was not kept), so this is noise.
- humans in desert: known (6ddd15a).

**CHECKPOINT:** the long runs here were 6 × 200-year wild audits of about 3 minutes each and drops of about 15 minutes each. None was interrupted, so `CHECKPOINT` was not needed; `wild-audit.ts` and `life-audit.ts` do not support it.

### What got worse, and why
- **The cause is the land cap.**
  - Before, land herds borrowed the sea's unused share of the single cap (land 246-267 herds); now land gets its area share (200-214).
  - With land full, packs at their maximum size cannot split.
  - The wolf pred-22 trace (`out/trace-wolf-pred22-path.txt`) shows one pack held at 18.2 for 70 years, then crashing to 3 when its prey dropped.
- **Experiments that isolate it** (60 drops each):

  | variant | wolves | great cats | crocodiles |
  |---|---|---|---|
  | final | 56 | 42 | 50 |
  | no movement rule | 57 | 39 | 50 |
  | cap A | 60 | 46 | 52 |

  Outputs: `out/exp-nomove-p60.txt`, `out/exp-capA-p60.txt`.
- **The choice:** cap A restores the drop rates, but makes herds +63%, saves +14% and natural-world runs about 2× slower. I kept the bounded cap and recommend it. Raising the land cap, for example to land's old effective share (about 250), would be an owner or controller decision.
- **Extra wolf sample** (pred-60..119): 59/60 on the build with the megaherbivore rule, 60/60 on the pushed code (`out/wolves-p60to119-*.txt`). Wolves are not measured there on the final code.

### Verification on the final code
| command | result |
|---|---|
| `npx tsx docs/data/round10/t8c-probes/preds.ts wolf,bigcat,crocodile,seal 30 100 pred {0,30}` | the 60 drops above |
| `npx tsc --noEmit -p .` | clean |
| `npm test` | 72 files, 868/868 (349 s) |
| `npm run build`, `npm run preview -- --port 4173`, then `npm run e2e` | 135/135 |
| `node tools/param-registry.mjs` | no change (no new BALANCE coefficients) |
| `node tools/guide-facts.mjs` | regenerated (corrected in round 11 review, item 6: it does not run on Windows) |

## Round 11 review corrections (2026-12-01)

Each item below fixes a claim in this report. The wrong sentence was corrected in place and marked "(corrected in round 11 review, item N)". Older numbers and files were not deleted.

1. **Airburst reach (F12, ~line 152).** The death rule is unchanged (meteor rule, severity 1), but the reach grew. Before eb8012b the airburst was `triggerDisaster('meteor', …, 2, …)`; now it is `AIRBURST_RADIUS` 2.6 (`src/world/catastrophes.ts` lines 50 and 100). `settlementsNear` (`src/world/environment.ts` lines 188-190) takes a settlement whose centre is within `r + settlement radius`, so a town whose centre is more than 2 but at most 2.6 tiles (plus its radius) from ground zero now takes deaths, with a share that falls with distance (`environment.ts` ~:299). The effect on those towns is unmeasured; no probe was run.
2. **Save size (F16, ~line 288).** `savesize.ts` printed "before the realm split" on every run. The label is now an argument. The 622 KiB figures are the raw `encodeWorld` payload. The packed `packWorld` file (gzip-framed, `src/persistence/serialize.ts` ~:304-312) at 547493c is 156.2 KiB for the largest world (128×128, 6 worlds, 200 years), from `out/savesize-head.txt`, which a rerun reproduced. Packed size is not byte-stable: the save header holds `createdAt` (a wall-clock timestamp), and two runs of the same code (wild-0, year 200) differed only in those 5 raw digits, giving 157,749 and 157,747 bytes packed. `savesize-capC.txt` was regenerated at 547493c with unchanged raw numbers (its packed figure differs by 0.1 KiB in one world). `out/savesize-capA.txt` (711.6 KiB) was made by the old script, so its figure is raw only and was not re-measured.
3. **Fuel probe (F17, ~line 191).** `out/fuel-final.txt` is from commit 48630a8, which contains neither 2209bbb nor 7e92ec4. `out/fuel-head.txt` (`fuel.ts 8`, 547493c; a rerun matched it) has the qualifying worlds `int-elec`, `-2`, `-5` and `-6`, where the old run had `-2`, `-5`, `-6` and `-7`. The headline still holds: 4 qualify and all 4 make energy.
4. **Seal counts at year 0 (F18, ~line 95).** `out/seals-after.txt` shows 229 for wild-0, and no other file has 229. `out/seals-head.txt` (`seals.ts 6 128 wild`, 547493c; a rerun matched it line for line) and `out/wild-audit-final2.txt` both show 228. The six year-0 counts are 228, 251, 290, 266, 340 and 266, so the report's range is 228-340.
5. **Standoff goal rate (F11, ~line 323 and `tests/politics/startDiplomacy.test.ts`).** The goal probe at 547493c, `out/standoff-goal-head.txt` (`standoff-goal.ts 6 110`), gives first met after 3, none, 2, 1, 2 and 38 years for worlds 0-5, so 5/6: worlds 0, 2, 3, 4 and 5 pass and world 1 does not. World 5 is 38 years, not 40. The test comment said "6 of 6"; it now gives 5 of 6 and cites this file. The assertion is unchanged. Its loop stops at the first world that founds one, so it counts exactly one world by construction. Worlds 0 and 2 both reach the goal within 60 years (3 and 2 years), so asserting two or more is supported by this probe, but that needs the loop to keep going after the first success, a test-design change not made here. The older `t8b-probes/standoff-probe.ts` counts only foundings after year 0 (its line 34), so it is not the goal rate. A rerun of `standoff-goal.ts 6 110` at 547493c matched `out/standoff-goal-head.txt`.
6. **`public/guide/facts.json` (checked in round 11; not regenerated, not committed).** `node tools/guide-facts.mjs` fails on this Windows checkout. Line 8 (`new URL(import.meta.url).pathname`) gives a `C:\C:\…` root, so the run stops at the first `scandir` (ENOENT). In a scratch copy outside the repo (not committed), with only the root line and both `split('/')` calls (lines 31 and 45) fixed, the output differs from the committed file in 524 changed lines: 520 `path` fields written with backslashes (`src\\civilizations\\…`), and two lines where the `config` and `future` keys of one dependency list swap places (likely directory-listing order; not checked). The folder fields and the `generated` date match. The committed file is unchanged, so there is no regeneration commit. The script needs a Windows-safe path fix before it can run here; that fix was not made.
