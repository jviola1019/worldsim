# SDD ledger — plan: docs/superpowers/plans/2026-11-25-starts-disease-predators.md
# Ledger: starts, disease, predators (round 10, second addendum)
Spec: docs/superpowers/specs/2026-11-25-starts-disease-predators-design.md (3d64458).
Owner decisions (2026-11-25):
- three starts: Realistic, God mode, Observer; era in seed settings; cap below Digital (max era 10)
- any start may begin in any era <= 10, default Prehistoric; "Are you sure" if changed from Prehistoric
- fold Kingdoms/Industrial/Modern into era stops; Collapse and Alien toggles; Random a button
- disease approach B; predators approach A; tune what is needed; fix hunger, hover hand, checkpoint names
- "caching all memory and creating a plan prior to editing"
Status: spec written, awaiting owner approval; then writing-plans.
Plan: docs/superpowers/plans/2026-11-25-starts-disease-predators.md (10 tasks). Owner approved spec 2026-11-25 with addition: theme fit, realism, gameplay validated; realistic animated graphics for disease and natural disasters (Task 7, Task 10). Awaiting plan review + execution method.
Execution: subagent-driven (owner, 2026-11-25). Working on branch claude/epoch-civilizations-unbound-dap8pc in place (not main).
Ruling: no separate worktree — the owner's standing rule is to work and push on this branch; long-running audits need the existing checkpoint dirs — cost: none (not main)
PREFLIGHT SCAN
| Pair / task | Produces vs consumes | Finding |
|---|---|---|
| T1→T2 | laws.ts MAX_START_ERA, eraPeopleDefault, clampStartEra, START_VARIANTS, PRESETS(3) → NewWorldScreen | consistent |
| T1→T2 e2e | T1 removes preset keys; run-e2e.mjs clicks old preset names | Ruling: T1 runs unit tests only; T2 owns e2e/a11y updates — cost: e2e red between T1 and T2 commits |
| T1→T8d | Space Race era 10 | consistent (T1 re-measures objective tests if needed, T8d tunes) |
| T3→T4 | disease.ts, balance.ts; T4 exports emergeNovel | consistent |
| T4→T6 | disease-audit.ts created in T4; checkpointPath in T6 | Ruling: T4 writes run-length into its checkpoint filename by hand; T6 converts to checkpointPath — cost: trivial rework |
| T4→T7 | conceptFx 'pandemic' entry (T4 maps to existing 'plague'), visual in T7 | consistent |
| T5→T9 | life audit predator verdicts | consistent |
| T6→T9 | events-audit checkpoint path (T6) and modes (T9) | consistent |
| T1→T9 | events audit 'era10' mode = Realistic at era 10 (allowed by cap) | consistent |
| T1 self | tests vs interfaces | consistent |
| T2 self | needsEraConfirm(cfg, scenarioEra) | consistent |
| T3 self | test 'novel r0 2.5 rises at full control' vs Step 4 (only medicine term changed): with sanitation 1, beta ≈ 2.5·1.09·0.55·0.7·0.85 ≈ 0.89 < 1 → test cannot pass | Ruling: sanitation mainly stops waterborne spread; the implementer also lowers the sanitation term for transmission (new BALANCE sanitationTransmissionCut [S], ≤0.25) so the realistic outcome holds; the test stays as written — cost: more modern outbreaks; calibrated in T4 audit |
| T4 self | severity test '≥1% world deaths share 0.05–0.25' measured on draws, not simulations | Ruling: test the draw's intended death share (drawSeverity returns targetShare); realised deaths checked by the disease audit — cost: none |
| T5 self | tests (a)-(e) vs steps | consistent |
| T6 self | consistent |
| T7 self | 'airburst impact → fireball': impact events share one type | Ruling: implementer distinguishes airburst (event data or a distinct type 'impact_airburst'), keeping old saves' events valid — cost: small |
| T8–T10 | investigation tasks; files decided per cause | consistent |
Task 1: dispatched implementer (model sonnet), BASE 86be10b, agent aff18071fd487d0ad
Task 1: implementer DONE_WITH_CONCERNS (2026061); controller ran tsc + full suite: 64 files, 753 passed. Review: spec ✅, 2 Important (developTo ignores techPermitted; helper grants techs only, limits undocumented), test count 761→753 explained by shrunk data loops (it.each(PRESETS) 9→3; realWorld SOURCES minus random).
Task 1: minor (deferred): NewWorldScreen exposes only 3 starts until Task 2 (e2e red in between)
Task 1: minor (deferred): createWorldAsync clamps by mutating the caller's config (as normalizeReal does)
Task 1: minor (deferred): starts.test 'createWorld clamps' should also assert the era-10 start produced developed civs (>= 9)
Task 1: minor (deferred): eraPeopleDefault not tied to START_VARIANTS.startCivs by a test
Task 1: minor (deferred): randomizeConfig output no longer covered by the real-world lock loops (random preset removed) — Task 2 adds Randomize button; cover there
Task 1: note: histories of 14 tests that asked for startEra > 10 changed (makeSim now starts at 10 + grants era techs); Space Race reachability at era 10 is Task 8d
Task 1: fix round 1/5 (2 addressed, 0 open — developTo techPermitted; helper limits documented + era-12 assertions; commits 2026061..c852225)
Task 1: minor (deferred): starts.test realism check uses optional chaining (vacuous on unknown ids; controller verified field names exist, 9/9 pass)
Task 1: complete (commits 86be10b..c852225, review clean)
Task 2: dispatched implementer (model opus: UI design judgment + e2e), BASE c852225, agent a3ea5f3e61a853a24
Task 2: final copy (ux-copy):
- heading "Choose a start" (Scenario screen keeps "Choose a scenario")
- Realistic: "An Earth-like world with real-world rules at a slow, lifelike pace. Everything science allows, from droughts to nuclear war, and nothing supernatural." / "You place people and animals"
- God mode: "Anything goes. Shape the land, send disasters and guide peoples, with fantasy creatures and alien worlds if you want them." / "Every power is yours"
- Observer: "An Earth-like world left to itself, with real-world rules and grounded technology. History happens on its own." / "No powers: you watch"
- slider "Start in era" (value = era name; ends Prehistoric … Atomic & Space); hint: era 1 "No towns or technology yet. Later eras start with nations already in place."; eras 4/7/10 "<old preset name>: <its description>"; other eras "Nations, towns and technology will already exist."
- toggles "After the collapse" (note = collapse variant description) and "Alien planet" (note = alien description; in Realistic/Observer "God mode only. Realistic and Observer worlds hold only what could really exist.")
- "Randomize settings" + "Rolls the era and the settings below. Your start and its rules stay."
- dialog: "Start in the {era} era?" / "Nations, towns and technology will already exist, so you skip the start from nothing." / "Cancel" + "Start in {era}"
Task 2: implementer DONE_WITH_CONCERNS (05bb15a): unit 764/764, e2e chromium 117/117 webkit 116/116, a11y 84/84 both, viewports 6/6.
Ruling: implementer calls accepted pending review — collapse toggle sets slider min 2; alien keeps era >1; Randomize Prehistoric in Realistic → 0 peoples; pace still editable in Realistic (constraint means era changes keep Slow, not a lock on the pace control) — cost: none
Task 2: minor (deferred): capture tools (gallery, gallery-r5, design-capture, perf-closeup) only syntax-checked — Task 10 runs captures
Task 2: note: STATUS/VALIDATION/REQUIREMENTS still name old presets — Task 10 docs
Task 2: review — spec ✅, quality Approved, 0 Critical/Important.
Task 2: minor (deferred): Realistic Pace control editable (pre-existing; ruling above) — final review to confirm
Task 2: minor (deferred): run-a11y era-dialog stop can pass vacuously (waitFor .catch swallows open failure) — add check('dialog opened') — FINAL REVIEW SHOULD FIX (vacuous test)
Task 2: minor (deferred): e2e trap check weak (native modal passes with or without custom trap)
Task 2: minor (deferred): silent .catch(() => {}) in e2e setup steps
Task 2: minor (deferred): Alien off leaves startCivs at 6 and clears a pre-set fantasy toggle
Task 2: minor (deferred): initial SCENARIOS[0].apply not clamped (harmless; Task 1 caps scenarios)
Task 2: minor (deferred): randomizeForStart comment says it keeps 'the chosen toggles' (it relies on randomizeConfig not touching them)
Task 2: complete (commits c852225..05bb15a, review clean)
Task 3: dispatched implementer (sonnet), BASE 05bb15a, agent a47f32a328736de41; carried ruling sanitationTransmissionCut ≤0.25
Task 3: implementer DONE_WITH_CONCERNS (fb9d821); controller full suite 66 files 768/768, tsc clean. sanitationTransmissionCut 0.2, medicineTransmissionCut 0.3, epidemicLogShare 0.005. Re-measured: explorers sea trade (6 worlds ≥3), closeup elder-care (5 worlds, 4 lower, means 0.0310 vs 0.0316).
Task 3: review — spec ✅ code; Needs fixes: (I1) elder-care counterfactual unsupported (0.0310 vs 0.0316, 4/5, threshold = measured); (I2) notes 'R_eff 1.2-1.3' omits crowd/density dependence; ⚠️ confirmed gap: COVID-19 R0 not collected (Step 1).
Task 3: minor (deferred): explorers sea-trade margin one world (>=3 of 6); beforeAll 900 s
Task 3: minor (deferred): notes row 'Infection fatality, 1918' is a case fatality (IEEE Spectrum) — relabel (docs honesty: Task 10 must fix if still open)
Task 3: minor (deferred): notes 'nearly all modern outbreaks sit below the old 3% line' unsourced — flag as model observation (Task 10)
Task 3: minor (deferred): lethality test exercises unchanged code (guard only)
Task 3: fix round 1/5 (3 addressed, 0 open — elder-care deterministic; density qualifier; COVID R0 row; commits fb9d821..c499bbd). Controller full suite on c499bbd: 66 files 768/768, tsc clean.
Task 3: minor (deferred): research-notes §5 line 39 says density is clamped 0.5-1.5 — the clamp is on crowd (carried into Task 4 dispatch)
Task 3: minor (deferred): elder-care test steps one tick; depends on settlement-id residue class (step a full month instead)
Task 3: complete (commits 05bb15a..c499bbd, review clean)
Task 4: dispatched implementer (opus: calibration judgment), BASE c499bbd, agent a603ee4a619c7fee4; carried density-clamp wording fix + drawSeverity and filename rulings
Task 4: implementer DONE_WITH_CONCERNS (6ddd15a, 6ccca01): pandemic 5/5, suite 773/773 (67 files), tsc clean. Audit 6×600: era10 4.61 pandemics/world-century, ≥1% world deaths 0.72%/yr (Marani 0.27–1.9%); era1 pre-industrial 0.47/century; 0 pandemic endings; largest 16.9% of a world.
Ruling: drawn pandemic r0/lethality are scaled by the world's population-weighted protection so the draw is the REALISED severity — the historical targets (Marani) are realised deaths in worlds that had medicine; medicine still differentiates civs — cost: medicine's average effect on pandemics is calibrated away (documented in MODEL in Task 10)
Ruling: pandemicLinkSpread 10 [S] accepted as stylized (document in MODEL/PARAMETERS) — cost: spread speed unfitted
Task 4: FINDING → Task 8f: era-10 world populations fall over 600 years; pandemics (3.4%/century) do not explain it — investigate in 8f (developed starts)
Task 4: review (opus) — spec ✅, quality Approved, 0 Critical/Important; all 6 named risks checked safe.
Task 4: minor (deferred): a force-closed pandemic keeps killing (d.pandemic stays true) and those deaths are logged nowhere — clear pandemic flag on forced close (FINAL REVIEW SHOULD FIX: unlogged deaths)
Task 4: minor (deferred): protection scaling amplifies inequality (unprotected nation in a modern world faces up to 11× lethality, cap 0.9) — audit an asymmetric world in Task 8/9
Task 4: minor (deferred): stored Disease.r0 is base, not drawn R (audit column/UI labels)
Task 4: minor (deferred): explorers test comment says 'rate unchanged' but no-exploration worlds 1/36→6/36; margin 5 of 8 vs ≥4 (docs honesty)
Task 4: minor (deferred): no integrated test for close-by-disappearance or pandemicYearly real draw
Task 4: minor (deferred): nits — diseases law checked twice; worldPopulation duplicated in audit; reach undercount via decaying immunity; checkpoint name 'disease-disease-…' (Task 6)
Task 4: complete (commits c499bbd..6ccca01, review clean)
Task 5: dispatched implementer (sonnet), BASE 6ccca01, agent a68a931669ba54322
Task 5: implementer DONE_WITH_CONCERNS (3d90b23): ecology 28/28, suite 780/780 (67 files), tsc clean. Life audit 140/153 (baseline 141): land predators still 0/9; seals home now extinct in 3/3 (was 1/22/6 survivors); humans desert life-2 new miss (baseline predates Tasks 3-4 disease changes — confounded).
Ruling: the owner asked that predators can hunt where needed AND that 'hand-placed predators die out' be fixed; the mechanism alone does not achieve it, so Task 5 continues with a root-cause diagnosis (systematic-debugging) before review, on a more capable model — cost: longer task
Task 5: diagnosis dispatched (opus, systematic-debugging), agent a7365c60af355ded0, from 3d90b23
Task 5: diagnosis (51478e0, audit-only fix): life audit 142/153 (seal miscount fixed: audit subtracted natural seals); land predators still 0/9 — root cause: year-0 drop sites hold 1-3 prey herds (20-104 units in 24 tiles) vs packs needing 7.5-15/month; 2% cap > real prey growth; intake swings; cats/crocs lose 4%/month crossing hostile land. 6 experiments reverted (≤3/30 hold). Human desert life-2 miss attributed to 6ddd15a (pandemics), not predators.
OWNER DECISION (2026-11-25): predators — "Mature ecosystems + territorial hunting": seed wild prey near carrying capacity, and territorial packs (kills tied to prey's replaceable surplus; hungry packs disperse/split instead of starving). Changes every world's history; balance reruns in Task 9.
Task 5: mature ecosystems + territorial hunting (02da987, agent a7365c60af355ded0): DONE_WITH_CONCERNS. Suite 803/803 (67 files), tsc clean. Life audit 148/153 (land predators 5/9: wolves 3/3, cats 1/3, crocs 1/3; seals 3/3; herbivore/human rows unchanged). 90 extra drops: wolves 30/30, cats 18/30, crocs 12/30 (60/90 = 67%). wild-audit (6×200y): predators 13/16 species persist, herbivores 106/107, no prey lost to predation. New: omnivoreMeat 0.2, crocodile upkeep 0.1.
Ruling: accept the 67% over 90 drops as the 'clear majority' measure (the 3-seed audit is too small to read as more than 5/9); great cats and crocodiles stay weak and go to Task 8 tuning (8g) — cost if wrong: Task 8 grows by one item
Ruling: crocodiles eating fish (real diet) is a Task 8g option; it reverses an earlier review fix, so it needs its own justification and test — cost: none now
Task 5: STATUS item 11 and VALIDATION §R10 still say 0/9 → Task 10 docs
Task 5: review dispatched (opus), agent a63da75890c11f367, package review-6ccca01..02da987.diff
Task 5: review (opus) — spec ❌ (5/9 audit-of-record is a bare majority; natural great cats lost 2/6 worlds, no 6ccca01 wild baseline), quality Needs fixes: Important 1 realm test cannot catch wolves-eat-fish (bound 9.7 > max loss 7.2); Important 2 predatorsReducePrey shortened 4y→3 months hides a possible long-run failure.
Ruling: spec ❌ item 1 (clear majority) — the 'clear majority' target was the controller's wording, not the owner's; accept 60/90 now, cats and crocs go to Task 8g — cost if wrong: Task 8 does more tuning
Ruling: spec ❌ item 2 enters fix round 1 as a measurement only: run wild-audit against 6ccca01 code for a baseline so 'no worse' can be judged; any loss vs baseline goes to Task 8g
Task 5: minor (deferred → Task 8g dispatch): step-1 prey filter accepts omnivores (boar/bear) that the pack never eats; restrict to herbivores
Task 5: minor (deferred): realm test title says 'seal ignores deer' but only tests cat, and is conditional on sea>=0 (may be vacuous)
Task 5: minor (deferred): no-prey test filler assertion expect(m.w)>0 and vacuous starvation branch
Task 5: minor (deferred): bootstrap duplicates herdCapacity formula, R=12 duplicates HOME_SEARCH, fake 'spot' Herd cast with genes:[]
Task 5: minor (deferred): preyReplaceable ignores prey fed state; preyShare 'counted' lacks realm check (unreachable)
Task 5: minor (deferred): wild-audit 547–549 herds > limit 546 (pre-existing herbivore split check ignores spawn.length); dead 'void n0'
Task 5: minor (deferred → Task 9 perf): pickTarget cost grew (preyReplaceable+huntDemand scans per call); suite +11%; large-map perf unmeasured with 70% herd fill at year 0
Task 5: minor (deferred): crocodile upkeep 0.1 lives in species.ts outside the parameter registry
Task 5: minor (deferred): fuelOrder now 4 worlds × 15 y, 600 s timeout
Task 5: fix round 1 dispatched (resume a7365c60af355ded0), FIX_BASE 02da987
Task 5: fix round 1 implementer DONE (6197cfa, tests only): realm test counts each hunter's take directly (fails with realm filter removed: wolves took 2.4 fish); predatorsReducePrey back at 4 years over 12 worlds (hunted deer fewer in 9/12, 253 vs 345 total). Baseline wild-audit 6ccca01: land predators 0/2 persist (only 2 ever seeded), seals 6/6; now 10/13 land predator species persist.
Task 5: FINDING → VALIDATION/STATUS (Task 10): in one world, herd split/wander chance is as large as the predation effect; only multi-world totals show prey reduced
Task 5: FINDING → Task 8g: natural seals now seeded in 3/6 worlds (6/6 at 6ccca01) — the 1:100 biomass cap rarely places seals because fish weigh little; where seeded they persist
Task 5: re-review dispatched (sonnet), agent a4b5efc6db38fa96e, package review-02da987..6197cfa.diff
Task 5: fix round 1/5 (3 addressed, 0 open — realm test, 4-year predatorsReducePrey, wild baseline; commits 02da987..6197cfa)
Task 5: complete (commits 6ccca01..6197cfa, review clean after 1 fix round)
Task 6: dispatched implementer (sonnet), BASE 6197cfa, agent a9a6ad6cb51f32ae2
Task 6: implementer DONE (7427f54): tsc clean, suite 805/805, e2e 117/117; names drop doubled prefix (disease/events pass world number k; pace kind 'calibrate')
Task 6: review dispatched (sonnet), agent a6287e3da6c3c0cdb
Task 6: review (sonnet) — spec ✅, quality Approved, 0 Critical/Important; named risk (k for seed) checked: no collision.
Task 6: minor (deferred): parts.join('-') not injective (no collision today); argv seed with '/' gives bad path (pre-existing); unit-test example kind 'pace' ≠ script kind 'calibrate'
Task 6: complete (commits 6197cfa..7427f54, review clean)
Task 7: dispatched implementer (opus — design judgment), BASE 7427f54, agent a2fb4850bb1d483bb; ruling carried: pandemic uses the pall + one-time world flash (overrides Task 4's plague mapping, per brief)
Task 7: implementer hit API rate limit mid self-review (work uncommitted in tree); worker restarted; resumed same agent at 06:25 UTC
Task 7: implementer DONE_WITH_CONCERNS (3e222c5): tsc clean, suite 823/823 (68 files), e2e chromium 137/137, webkit 136/136, a11y 84/84 both; determinism identical to 7427f54 on 3 seeds (createdAt zeroed).
Ruling: Task 7 concerns are observations, not correctness — proceed to review. Airburst leaving a crater (unrealistic; fixing changes history) → Task 8 (8h); aurora absent when no electrified nation logs the storm → Task 8 (8h, real auroras need no electricity); pandemic flash colour = pall colour (accepted); renderer.ts 1,044 lines (noted)
Task 7: review dispatched (opus, with capture inspection), agent ae6791653fa6eb105
Task 7: controller visual check — volcano strip: ash column rises from glowing vent and spreads; readable, but small and its cap resembles a mushroom cloud (watch for confusion with nuclear). Coastal storm: white spiral rotates, readable as hurricane, ~2 tiles (small for scale). Epidemic: cross + veil readable; veil faint at zoom.
Task 7: review (opus) — spec ❌: (1) every natural storm shows the hurricane (natural storms always coastal land, r=5 ≥ HURRICANE_RADIUS) so the squall never shows unattended; (2) aurora drawn in grass palette keys, reads as a hedge. Quality Needs fixes (Important 1 = spec 1, Important 2 = spec 2). Sim-side changes verified presentation-only.
Ruling: hurricane look keyed on something the world varies, presentation-only — tropical cyclones need warm sea (~26.5 °C SST), so use tile temperature at/above a cyclone threshold (implementer picks and cites), else squall; unit test on real natural storm sites; report the share of each look over a natural run — cost if wrong: one more visual tweak
Ruling: red cross on pall/marker → replace (brief allows 'small cross or figure-in-bed'; red cross reads as aid/healing and resembles the protected emblem ICRC asks games not to use); drop the pall's own symbol where the marker shows — taken into fix round 1 though Minor, because the same sprites are being redrawn — cost: none
Ruling: capture tool pins a seed (needed to re-capture the aurora fix like-for-like; METHODS reproducibility) and sea_level maps to a gentle flood look, not the tsunami crest (owner's realism bar) — taken into round 1 as same-file small changes
Task 7: minor (deferred): pall veil reads as grey rubble (tones Y/4/5 mostly grey) — may be addressed with the symbol redraw
Task 7: minor (deferred): Reduce motion — Solar storm power (emp→aurora) stillKind collapses to aurora, EMP ring never drawn (renderer.ts:716,731)
Task 7: minor (deferred): e2e 'pall drifts' compares whole fxMotion string incl. ring radius; assert on frame f… (run-e2e.mjs:457)
Task 7: minor (deferred): report says volcano 'Good at a vent' but after.log 'vent null'
Task 7: minor (deferred): sprite sizes small vs rings (supervolcano 2×3 in r8; squall/flood ~2 tiles in r5–6); triggerDisaster 10 positional params; topInset re-measured only on resize; renderer.ts 1,045 lines; e2e epidemic uses Plague power not epidemic event
Task 7: fix round 1 dispatched (resume a2fb4850bb1d483bb), FIX_BASE 3e222c5
OWNER DIRECTION (2026-11-26): "Make sure you are fixing depth, design, full size and spacing concepts on world to look realistic and similar to WorldBox."
Ruling: folded into Task 7 fix round 1 for effects — full size (sprite body fills its ring's area, crisp pixel scaling), depth (ground shadows for air effects; tall effects above or fading labels; airburst in the sky), spacing (one symbol per town, markers clear of labels, co-located effects offset/merged), per-effect verdicts at normal and close zoom. Whole-world look (units, buildings, trees, labels: scale, depth, spacing) goes to the Task 10 play-through/design critique as a named check against the same four concepts — cost: Task 10 grows
Task 7: fix round 1 implementer DONE_WITH_CONCERNS (43a30cd review fixes; 93021d4 owner size/depth/spacing, fxLayout.ts): tsc clean, 843/843, chromium e2e 135/135, a11y 84/84 both, determinism identical (3 seeds, both commits). Natural storms 6×100y: 18% hurricane / 82% squall (55). Concern: WebKit e2e passed 1 of 3 runs (non-effect checks failed once each: nation city pictures, 1920×1080 close-up settle).
Task 7: re-review round 1 dispatched (opus), agent af461ab21bce09dfd; controller re-running WebKit e2e ×2 on 93021d4 (bg b6cdxajp4)
Task 7: fix round 1/5 (6 addressed, 0 open — natural-storm look by sea temp, glowing aurora, sickbed symbol/one per town, pinned capture seed + vent, sea_level foam, owner size/depth/spacing; commits 3e222c5..93021d4)
Ruling: different effects on one spot are drawn layered (not offset/merged) — accepted for now; each effect stays legible and merging distinct events hides information; revisit in the Task 10 whole-world design pass against the owner's spacing direction — cost if wrong: one more layout tweak
Task 7: minor (deferred → Task 10 design pass): pall at r2 covers ~36% of ring and is faint at normal zoom; drought tiles read as chequered rugs; tsunami crests like snow-capped peaks; squall field repeats one cloud sprite; aurora comb-like streaks, leans cyan-blue
Task 7: minor (deferred): sick marker can touch capital labels at far zoom (sickMarkerY uses near-zoom anchor; test covers near zoom only)
Task 7: minor (deferred): shadows are anti-aliased ellipses (not pixel-crisp); pall's own sickbed scale 1 vs marker ~11px; fxLayout grid search per frame (cacheable); stale review sheets after/sheets/a.png, b.png
Ruling: Task 8 split into Parts A (8f+8a), B (8b–8e + mode-audit-3), C (8g predators, 8h airburst crater + aurora without electricity), sequential — supplement task-8-supplement.md — cost: three review cycles instead of one
Task 7: controller WebKit e2e ×2 on 93021d4: run 1 135/135; run 2 134/135 — FAIL 'desktop: close-up settles on a 1920x1080 screen' (0 drawn, 0 pending, redraws 8→8). Same check failed once in the implementer's runs. Reading run-e2e.mjs:228-246: the zoom-out loop breaks on data-city-chunks===0 polled every 40 ms, then one wheel(-160) must re-cross the close-up threshold; '0 drawn' = it did not — timing-dependent overshoot, now right after Task 7's new diseaseAndEruption step (heavier frames, effects still playing).
Ruling: CI flakiness in the WebKit job is a real defect in Task 7's area (its new e2e step precedes the check) → fix round 2 (systematic-debugging): establish whether each of the two intermittent WebKit checks is new vs 7427f54, then make the check deterministic (reach the close-up zoom by a measured condition, wait for effects to end) without weakening what it asserts — cost: one more round
Task 7: fix round 2 dispatched (resume a2fb4850bb1d483bb), FIX_BASE 93021d4
Task 7: round 2 implementer hit API rate limit (base 7427f54 fails the 1920×1080 check 1/3 runs → long-standing flake); resumed 19:56 UTC
Task 7: round 2 implementer DONE (639ab4a): cause = earthquake can flatten the prehistoric world's only village chunk (3/6 worlds) so the check measured an empty view; city-pictures picked a settlement-less tribe. Check moved to its own era-6 world, zoom by measured data-tile-px; nation steps pick first nation with a settlement. WebKit 135/135 ×3, chromium 135/135, rendering 105/105.
Task 7: re-review round 2 dispatched (sonnet), agent a8dc6dcd798dc3eca — asked to judge whether the 1920 check still tests cache pressure (now 9–24 chunks, never fills the 48 cap)
Task 7: fix round 2/5 (1 addressed, 0 open — WebKit flake: quake could flatten the only village chunk; nation picks a settlement-less tribe; commits 93021d4..639ab4a)
Task 7: minor (deferred): e2e comment ~229 still reads as cache-overflow; no browser check drives the chunk cache past 48 (cap covered by tests/rendering/cityLayer.test.ts:58-61,86-106)
Task 7: complete (commits 7427f54..639ab4a, review clean after 2 fix rounds)
Task 8A: dispatched implementer (opus — debugging), BASE 639ab4a, supplement task-8-supplement.md
Task 8A: agent aa43980cb7839233e
Task 8A: implementer DONE_WITH_CONCERNS (9c08792 Slow birth lever fades across the demographic transition — developed starts advance 33/36 → 36/36; a9dc6ef audit data). tsc clean, 845/845. 8f cause: Slow pace cut births 35% in modern towns too (TFR ~2.1 → ~1.4), Realistic era-10 lost >90% in 300 y. Realistic era 10: 1/6 → 6/6; era 7: 5/6 → 6/6; God mode 18/18 already. Standard pace: research never stalled. Pandemics in modern starts: 5–17 per 300 y (Realistic era 10). Asymmetric pandemic: pre-industrial 1.61× lethality vs modern 0.73×; loses 1.5–2.3× the modern share, worst 55% (unchanged). 8a: band died by chance in year 85 (5 women of 19, no famine); now 6/6, 0/24 extra seeds died — no fix.
Task 8A: FINDING: era-10 population fall is mostly climate — CO2 rises 7–12 ppm/yr vs observed ~1.5–2.4; warming to 8.8 °C; famine 0.3–1.2M per 50 y. Also famine 0.6–1.0M in the first 50 y of era-10 starts; Realistic era-10 still shrinks 5–23% over 300 y in 5/6.
Ruling: recalibrate emissions to observed rates (the owner asked for realistic rates and 'tune what is needed'; 4–5× observed CO2 growth is a realism defect, not a gameplay choice) — new Task 8 Part D after Part C, cause first, with the early-famine finding; R7–R9 warming figures will be superseded and re-documented in Task 10 — cost if wrong: owner can ask to restore the old rate (one revert)
Task 8A: review dispatched (sonnet), package review-639ab4a..a9dc6ef.diff
Task 8A: review dispatched (sonnet), agent a0701f43fb6ec2ad2; Part D appended to task-8-supplement.md
Task 8A: review (sonnet) — spec ✅, quality Approved; Important: (1) fade starts at dev>0.25 so classical/medieval Slow towns lose the lever and the Slow 1,000-year calibration (pace-calibrate) was not re-run; (2) era-10 population fall only part-fixed — record STATUS 9 as 'gain-an-era fixed; population fall open → Part D'; (3) births-ratio test margin thin (0.886 vs >0.85, 3 y, one world) — test settlement TFR for one fixed modern town.
Ruling: Important 2 is controller bookkeeping — recorded here for Task 10 STATUS 9 wording; not an implementer fix
Task 8A: minor (deferred): fertilityTransition computed twice per settlement-month (DRY); advance-audit labels God runs 'pace undefined'
Task 8A: fix round 1 dispatched (resume aa43980cb7839233e): Important 1 + 3, plus commit the scratch probe outputs behind the climate/famine claims to docs/data/round10 (honesty minor, cheap) — FIX_BASE a9dc6ef
Task 8A: fix round 1 implementer DONE_WITH_CONCERNS (815402e townFertility direct test: modern 0.963 vs pre-modern 0.65; 462da62 calibration + probes in docs/data/round10/t8a-probes/). Slow calibration 5×1,600 y vs base 639ab4a: identical pace-a..d, pace-e city 849→855. Drift vs documented window already at base (Tasks 3–5): 3/5 cities early (818/755/778 vs 829–1,056), pace-e village 151 (vs 58–147), up to 66–70 bands (doc max 28); METHODS targets met; checkpoints ≤13.7 MB.
Ruling: no contraception gate — the fade does not move the calibration (4/5 identical, 1 seed +6 y), and a gate would likely re-slow Realistic era 7; the −0.5% to −8% fade in classical/medieval towns is accepted as an early, partial transition — cost if wrong: one gate later
Task 8A: FINDING → Task 9 pace rerun + Task 10 docs: Slow calibration drifted with Tasks 3–5 (early cities 3/5, bands up to 66–70); VALIDATION §R10 Slow table must be re-documented
Task 8A: re-review round 1 dispatched (sonnet), agent adf7551b75b92b835
Task 8A: fix round 1/5 (3 addressed, 0 open — calibration re-run (fade moves 1 seed by 6 y), direct townFertility test, probes committed; commits a9dc6ef..462da62)
Task 8A: minor (deferred): modern-town test margin 0.963 vs >0.95 (deterministic but tight)
Task 8A: complete (commits 639ab4a..462da62, review clean after 1 fix round)
Task 8B: dispatched implementer (opus), BASE 462da62
Task 8B: agent af6ce47f507c0a424
Task 8B: implementer DONE_WITH_CONCERNS (184dea6 8e orgs founded year 0 skipped by goal check; e591351 8b only towns within 3 tiles fought → strongest town within monsterHuntRadius 10 [S] sends hunters; 5b4bbf7 8c audit measurement only (no-coal lowers industrial adoption 6/6); d525d04 8d chip fabs only at era 11 → transistors unlock fab; b6beca0 mode-audit-3 + t8b-probes). tsc clean, 851/851 (70 files), e2e 136/136. 6-seed: slay 2/6→5/6, coal-first 2/6→4/6, station 1/6→4/6, colony 0/6→1/6, org 4/6→6/6; all other promises 6/6.
Ruling: era-10 electricity meets only 1–10% of demand (spaceports never built in Space Race worlds 0, 3) → Part D with emissions (same energy system) — cost: Part D grows
Ruling: colony-in-150-years at era 10 is unrealistic (needs era-14 tech; 450 y gives 2/6) → reword the Space Race colony promise as a long-term goal and audit 'a launch happens and rivals compete' instead; Industrializing 'steam' promise cannot fail and its description ('on the brink of the steam age') mismatches the era-7 start → reword/measure honestly. Both go in Part B's fix round (ux-copy) — cost: none
Ruling: the fab change alters histories reaching transistors; Part A's developed-start advance audit gets re-run in Part D's re-measure (already listed) — cost: none
Task 8B: minor (deferred): monster hunting parties take no losses (simplification)
Task 8B: review dispatched (sonnet), package review-462da62..b6beca0.diff
Task 8B: review agent aec9ad6ce15a0e83b
Task 8B: review (sonnet) — spec ✅, quality Approved, 0 Critical/Important; named risks (8c can still fail; 8e no double count; 8d fab real-world permitted, nothing else moved; 8b RNG-free, no empty hunters) checked safe.
Task 8B: minor (deferred → Task 10 VALIDATION): coal 4/6 is a sign test on 4–6 nations (noisy, survivor filter) combined with a 6/6 causal counterfactual — say so
Task 8B: minor (deferred): 8b hunters ignore war/hostility/reachability (across water); 'hamlet cannot slay' test could pair with 'strong neighbour does hunt'; old saves count seeded bloc as founded in play (Standoff only)
Task 8B: follow-up dispatched (resume af6ce47f507c0a424) for the controller rulings: Space Race colony promise → long-term goal + audit launches/rival competition; Industrializing steam promise/description honest; note [S] stylisation in monsterHuntRadius description — FIX_BASE b6beca0
Task 8B: follow-up hit API rate limit + worker restart; resumed 01:05 UTC (uncommitted work in tree)
Task 8B: follow-up DONE (acb0d6b): Space Race colony → long-term goal (reported, not scored); new promise 'two nations launch' 3/6, station 4/6; Industrializing copy matches era 7, 'Late Industrial within 120 y' 3/6, 'every nation starts Early Industrial' 6/6; monsterHuntRadius note; mode-audit-3 industrial+space_race sections updated in place. tsc clean, 855/855, e2e 135/135. Histories unchanged.
Task 8B: follow-up re-review dispatched (sonnet), agent a81e1f894b26262e1
Task 8B: follow-up re-review — all 4 rulings addressed, no breakage; laws.ts change is copy only.
Task 8B: complete (commits 462da62..acb0d6b, review clean)
Task 8C: dispatched implementer (opus), BASE acb0d6b
Task 8C: agent a91feac4b9dab3107
Task 8C: implementer DONE_WITH_CONCERNS (10 commits acb0d6b..7489fa6: 473ad51 crocs eat fish; ff0a3ca no omnivore targets; b459bcb great cats live in forest; 6e6635a seals seeded vs local fish; eb8012b airburst no crater; 76e944e aurora always; 0ebff2e/decc202 history-sensitive tests; 48630a8 data; 7489fa6 comment). 60 drops: wolves 60/60, cats 35→47, crocs 20→48; seals 30/30. Life audit 148→152/153. Wild: predators 19/19, seals seeded 6/6. Airburst craters 2/2→0/2; pre-electric auroras 0/10→7/7. tsc clean, 862/862 (72 files), e2e 135/135.
Task 8C: concern → wild audit loses 2 herbivore species to predation (elephant, buffalo; was 0): worlds at the 546-herd cap and ~23 seal herds take land slots; with seals removed none lost. Seals reach 900–1,450 per world and count whales as prey (unreal).
Ruling: correctness, address before review — sea herds must not take land herds' slots (oceans and savannas don't compete; cap per realm, or exclude marine herds from the land cap) and seals must not prey on whales (seals eat fish, squid, crustaceans); re-measure wild audit (target: 0 lost to predation), seal numbers, and the predator drops — cost: one more implementer round
Ruling: era-7 nations own fossil plants but mine no coal → Part D (energy) — cost: none
Task 8C: pre-review fix dispatched (resume a91feac4b9dab3107)
