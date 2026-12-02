# Task 7 report: realistic disaster and disease visuals

**Status:** DONE_WITH_CONCERNS (concerns at the end). Commit `3e222c5` on top of `7427f54`.

## What I implemented
- **New sprites** in `src/rendering/art/effects_disaster.ts`, on the master palette at 8 art px per tile:
  - `fx.squall`: a dark cloud with slanted rain; lightning on 1 frame of 6 (about one flicker a second).
  - `fx.hurricane`: a two-armed northern-hemisphere spiral with an eye. It turns 45° a frame.
  - `fx.eruption`: a vent glow, a rising ash column, an umbrella cloud with falling ash, then dark smoke.
  - `fx.airburst`: a flash, then a fireball in a white shock ring about 1.4 tiles up, then a cooling smoke ball.
  - `fx.pall`: a dithered grey-green veil, so the town shows through, with a red plague cross.
  - `fx.sick`: the same red cross, used as a one-frame badge.
  - `fx.aurora`: a 64-px tileable green ribbon with fading streaks and a purple top.
  - `fx.heat`: drought, shown as cracked ground under heat waves.
  - `fx.blizzard`: a snow cloud with wind-driven snow.
  - Redrawn: `fx.flood` (muddy spreading water), `fx.wave` (a tsunami crest that rises, curls and breaks) and `fx.quake` (a fissure that throws up dust).
- **Raster helpers** moved out of `effects.ts` into `art/pixelDraw.ts`, which both sheets share. `effects.ts` merges `DISASTER_EFFECTS`.
- **Motion** lives in `src/rendering/fxMotion.ts`, as pure functions that can be tested:
  - `fxFrame`: weather and sickness loop; blasts play once; under Reduce motion the frame is `STILL_FRAME`.
  - `stillKind`: a sequence under Reduce motion collapses to its characteristic step (eruption, airburst) rather than to the smoke after it.
  - `sickMarker`: shown when `infectedShare > 0.01`, with a 2 s pulse and alpha 0.55–0.95; fixed at 0.9 under Reduce motion.
  - `auroraAlpha`: a fade in and out; fixed at 0.6 under Reduce motion.
- **Mappings** (`src/sim/conceptFx.ts`):
  - **Storms:** `storm` → squall. A new `hurricane` entry is chosen by `disasterFx()` when r ≥ `HURRICANE_RADIUS` (5) and the tile is water or coastal. `fx.tornado` is kept and listed in `UNUSED_SPRITES` for future tornado events.
  - **Eruptions:** `volcano` and the supervolcano power → eruption, then dark smoke.
  - **Airburst:** a new `airburst` entry plays meteor → fireball and ring (white flash) → smoke. `asteroidImpact(…'airburst')` passes it through a new optional `look` parameter on `triggerDisaster`, which only changes what is drawn.
  - **Disease:** `epidemic`, `infertility_outbreak`, `dis_plague` and `DISASTER_FX.plague` → pall. Skulls stay on horrors, monsters, famine and engineered or bio weapons.
  - **Pandemic:** `pandemic` → the pall plus a one-time `flash: 'sick'`. The 'sick' flash is a new tint in the pall's colour (rgb 170,186,128); no event colour existed in the UI, so the pall colour stands in for it. `closePandemics` emits `STATE_FX.pandemicTown` (pall, cap 1) on every reached town. This is presentation only and draws no random numbers.
  - **Aurora:** `geomagnetic_storm` and `superflare` → aurora (a new `world` flag; placeless events now play world effects). The Solar storm power is followed by the aurora.
  - **Drought and blizzard** → `fx.heat` and `fx.blizzard`.
- **Renderer** (`src/rendering/renderer.ts`):
  - Frames come from `fxFrame`.
  - The pall's area ring is pale green-grey instead of gold.
  - New `FLASH_RGB` table.
  - `drawSickTowns()` draws a cross about 11 screen px tall just right of each sick town's centre, at any zoom. Test hooks: `data-sick` and `data-sick-pulse`.
  - `drawAurora()` works in screen space at 4 px per art px, over a night-sky wash, hanging just below the top HUD. `Game.tsx` measures `.hud-top` into `renderer.topInset` with a ResizeObserver. Test hook: `data-aurora`.
- **`tools/fx-capture.mjs`** starts its own Vite dev server and wraps `Renderer.frame` to reach the world. It then sets off 17 effects through the real code paths (powers, `triggerDisaster`, `asteroidImpact`, `logEvent`, `closePandemics`) and shoots each at 6 moments, at 2×. Options: `REDUCED=1` for stills, `ONLY=`, `OUT=`.
- **Docs:** a row for `fx-capture.mjs` in GUIDE.md, and `public/guide/facts.json` regenerated (`node tools/guide-facts.mjs`). No BALANCE change.

## Per-effect verdicts
All captures are in Chromium at deviceScaleFactor 2. Before: `fx/before/`. After: `fx/after/`. Reduce motion: `fx/reduced/`. Per-effect strips are in `*/strips/`. All paths are relative to `.superpowers/sdd/2026-11-25-starts-disease-predators/`. I also inspected the sprites at 10× while drawing them, from rasterized sheets in the session scratchpad.

| Effect | Verdict before | Change | Verdict after |
|---|---|---|---|
| storm (inland) | Wrong: a small tornado for every storm | Rain squall, looping, lightning about once a second | Good: reads as a storm cloud with rain (`after/storm-inland-0900.png`) |
| storm (coastal, r ≥ 5) | Wrong: tornado | Hurricane spiral, turning | Good: a hurricane over the coast (`after/storm-coastal-1600.png`) |
| volcano | Wrong: the generic explosion fireball | Eruption → dark smoke | Good at a vent (`after/strips/volcano.png`). At a town the town's name label covers the top of the column (concern 1) |
| airburst | Wrong: identical to a ground meteor (explosion, crater-style) | Meteor → fireball and shock ring in the sky (white flash) → smoke | Good: distinct and sits below the town label after lowering the anchor (`after/airburst-1600.png`) |
| epidemic | Off-theme: a tiny green germ cloud, poison-like | Pall plus plague cross; pale ring | Good: a veil over the town with a cross, and the marker beside it (`after/epidemic-0900.png`, zoom 3.5) |
| divine plague (power) | Same germ cloud | Pall | Good (`after/plague-power-*.png`) |
| pandemic | One germ cloud at the origin only | Pall on every reached town plus one 'sick' flash | Good: palls on 5 towns at zoom 1.2 (`after/pandemic-0900.png`) |
| sick-town marker | Did not exist | Pulsing cross while infected > 1% | Good. Placement fixed after the first capture (it sat far right of the town) |
| geomagnetic storm | Nothing shown (no entry) | Aurora band below the HUD for 10 s | Good after 4 redraws: the first versions read as grass and hedges; the final ribbon-and-streak version on a night wash reads as an aurora (`after/geomagnetic-2000.png`) |
| solar storm (power) | Cyan ring only | Ring, then aurora | Good (`after/solar-storm-power-*.png`) |
| flood | Weak: an 8×4 ripple, invisible at 2× | Muddy spreading floodwater (16×8) | Fair to good: reads as muddy water; still small against the radius-5 ring |
| tsunami | Weak: a 5×2 wave, invisible; then the small flood | Rising, curling, breaking crest (16×8), then the new flood | Good (`after/tsunami-1600.png`) |
| drought | Wrong: the 6×4 dust sprite could not be seen at all | Cracked ground under heat waves | Good (`after/drought-0900.png`) |
| blizzard | Wrong: the 2×2 snow sprite could not be seen at all | Snow cloud with driven snow | Good (`after/blizzard-0900.png`) |
| earthquake | Weak: a faint dark crack, hard to see | Fissure that opens and throws up dust | Good (`after/earthquake-1600.png`) |
| wildfire | Good: tile fires flicker convincingly | None | Good (unchanged) |
| lightning, meteor | Good | None | Good (unchanged) |
| Reduce motion | n/a | A still frame per effect | Confirmed in browser: eruption f2, squall f1, hurricane f0, airburst f1, pall f0 and aurora 0 at 0.60. All identical at 300 ms and 1500 ms (`reduced/`) |

## Tests and results
- `npx tsc --noEmit`: clean.
- `npm test`: **68 files, 823/823 passed**.
- `npm run e2e` (Chromium): **135/135**, then **137/137** on a rerun after the final comment-only edits. The check count varies by optional checks.
- `BROWSER=webkit npm run e2e`: **136/136**.
- `npm run a11y`: **84/84** (Chromium). `BROWSER=webkit npm run a11y`: **84/84**.
- New e2e checks, on phone, desktop and reduced profiles in both engines, through the real dock:
  - A plague on the followed capital shows `fx.pall`, no skull, and the sick marker.
  - The pall drifts and the marker pulses (5 samples); both are still under Reduce motion.
  - The pall ends, and the marker goes when the town recovers at max speed.
  - An eruption plays `fx.eruption`, not the explosion, and animates (5 samples, at least 2 sprite frames); it is one still under Reduce motion.
- All of this is Playwright emulation, not physical-device testing.

## TDD evidence
- RED: `npx vitest run tests/sim/conceptFx.test.ts tests/rendering`
  ```
  × a storm is a rain squall; … expected 'fx.tornado' to be 'fx.squall'
  × triggerDisaster draws a hurricane … expected [ 'fx.tornado' ] to deeply equal [ 'fx.hurricane' ]
  × a volcano erupts … expected 'fx.explosion' to be 'fx.eruption'
  × natural disease shows the sickness pall … epidemic: expected 'fx.plague' to be 'fx.pall'
  × a geomagnetic storm shows the aurora … expected false to be 'fx.aurora'
  × an airburst is a fireball … expected [] to include 'fx.airburst'
  × a pandemic lays the pall on each town … Draixford: expected false to be true
  FAIL tests/rendering/disasterFx.test.ts — Cannot find module '../../src/rendering/fxMotion'
  Test Files 2 failed | 9 passed (11); Tests 7 failed | 90 passed (97)
  ```
  The determinism test passed at RED, as a guard should.
- GREEN: the same command → `Test Files 11 passed (11); Tests 107 passed (107)`.
- New tests:
  - In `tests/sim/conceptFx.test.ts` (8): the mappings, hurricane versus squall through `triggerDisaster`, the airburst through `asteroidImpact`, the aurora through `logEvent`, pandemic palls per town with a single 'sick' flash, and a no-history-change test for storms, eruption, airburst, aurora and pandemic close.
  - In `tests/rendering/disasterFx.test.ts` (10): sprites exist, animate and are used; the marker appears above 1% and not at 0 or exactly 1%; the pulse is slow and still under Reduce motion; each effect returns its still frame; sequences collapse to their characteristic still; the aurora fade; existing effects behave as before.

## Determinism check
I ran the same script (`det.ts`, scratchpad) at the base commit `7427f54` (a git worktree) and on the working tree. It uses three seeds (era 5 and era 8 for 40 years, era 1 for 60 years) on a 96-tile map with disaster frequency 3. Each run adds a natural coastal storm, a volcano, an airburst and a geomagnetic storm, then encodes the world with `meta.createdAt` zeroed.

| seed | digest base / after | encode sha256 base / after |
|---|---|---|
| det-a | 8b113245 / 8b113245 | d7c1fb4985105e0f / d7c1fb4985105e0f |
| det-b | 1cbc78e4 / 1cbc78e4 | 3f8f021aa17fa408 / 3f8f021aa17fa408 |
| det-c | 01ea061c / 01ea061c | e2418940e02449e2 / e2418940e02449e2 |

Two notes on method:
- `meta.createdAt` is wall-clock time, so a raw encode differs between two identical runs even at base. I confirmed that it was the only differing field before zeroing it.
- No pandemic was drawn in these runs, so the pandemic path is covered by the unit test instead. That test compares a world with effects against the same world with every effect dropped, and requires the encodes to be byte-identical.

## Files changed
- New:
  - `src/rendering/art/effects_disaster.ts`
  - `src/rendering/art/pixelDraw.ts`
  - `src/rendering/fxMotion.ts`
  - `tests/rendering/disasterFx.test.ts`
  - `tools/fx-capture.mjs`
- Modified:
  - `src/rendering/art/effects.ts`: helpers moved out; old flood, wave and quake removed (redrawn).
  - `src/rendering/renderer.ts`
  - `src/sim/conceptFx.ts`
  - `src/sim/context.ts`: `FxFlash` with 'sick'; `FxSpec.world`.
  - `src/world/environment.ts`: `disasterFx`, `look` parameter.
  - `src/world/catastrophes.ts`
  - `src/population/pandemic.ts`
  - `src/ui/game/Game.tsx`: HUD inset.
  - `tests/sim/conceptFx.test.ts`
  - `tests/e2e/run-e2e.mjs`
  - `docs/GUIDE.md`
  - `public/guide/facts.json`

## Self-review findings and concerns
1. **Labels cover tall effects at towns.** Town name labels are drawn in screen space over effects, so an eruption god-powered onto a town has the top of its ash column under the label. Natural eruptions happen at vents (usually not towns) and look right there. I lowered the airburst so it clears the label. A full fix would hide or nudge a town's label while a tall effect plays there; I left that out of scope.
2. **The airburst still leaves a crater.** A real airburst (Tunguska) leaves none, but `triggerDisaster('meteor', …)` places `B.CRATER`. Changing that changes world history, so I left it alone. Owner or Task 8 decision.
3. **No aurora without electrified nations.** A geomagnetic storm in a world with no electrified nations logs no event (`solarStorm` logs only when `hit > 0`), so no aurora shows, although real auroras would. Again this is history-side, so left unchanged.
4. **The aurora sits below the top HUD** (`topInset`, capped at a third of the view). On a phone in landscape the HUD layout differs. It was checked in the e2e runs but not inspected by eye at phone sizes.
5. **The 'sick' flash is my reading of "the event colour".** No per-event colour existed, so I used the pall's pale green-grey. As before, flashes never play under Reduce motion and play at most once every 2 s.
6. **File sizes.** `renderer.ts` grew to 1,044 lines (+78); the new logic sits in focused methods, with the motion rules in `fxMotion.ts`. `effects.ts` shrank to 716, and the new sheet is 321.
7. **Small effects.** Flood and squall stay small (2 tiles) against radius-5/6 rings at mid zoom. They are readable, but the ring carries the area.
8. **An e2e frame check that may pass for the wrong reason.** In the e2e, the eruption's sprite-frame check takes the first `f…` in the motion hook. That is the newest effect (drawn first), but a natural disaster during the max-speed wait could, in principle, share the samples.
9. **Order of runs.** e2e (WebKit) and a11y in both browsers ran before two comment-only edits, the GUIDE row and the guide-facts regeneration. After those, the Chromium e2e and tsc were rerun on the final build.

---

# Fix round 1

There are two commits:
- **Part A** (`43a30cd`): the review's two Important findings and rulings A, B and C.
- **Part B** (`93021d4`): the owner's request for full size, depth and spacing.

Each passed the full gate on its own build.

## Part A: Important 1 (hurricanes), Important 2 (aurora), rulings A, B and C

**Important 1: hurricanes.**
- **Rule:** `disasterFx` (`src/sim/conceptFx.ts`) now shows the hurricane only for a storm of radius ≥ 5 over sea or on the coast, where the storm tile's annual mean temperature plus `climate.anomaly` is at least `CYCLONE_SEA_TEMP = 26.5 °C`. Any other storm shows the rain squall.
- **Source:** the code comment cites Gray 1968 (Mon. Wea. Rev. 96: 669–700), with the threshold restated by Dare & McBride 2011 (J. Climate 24: 4570–4576). The map keeps no sea temperature, so the coastal tile's temperature stands in for the sea beside it.
- **Presentation only:** `isStormSite` and `NATURAL_STORM_RADIUS` in `environment.ts` only name the existing placement rule and the radius 5. The yearly draw consumes the same random numbers, and the determinism check below is unchanged.
- **Natural storm sites in generated worlds:** 4–42% of qualifying sites per world are at least 27 °C, across 6 seeds at 128×128.
- **Storm-look shares over natural runs** (6 worlds × 100 years, eras 1, 5 and 8, disaster frequency 5): **55 natural storms; 10 hurricanes (18%), 45 squalls (82%)**.

  | World | Hurricanes | Squalls | Warming anomaly |
  |---|---|---|---|
  | Era 1, world a | 2 | 8 | 0.00 °C |
  | Era 1, world b | 0 | 5 | 0.00 °C |
  | Era 5, world c | 0 | 11 | 0.11 °C |
  | Era 5, world d | 0 | 8 | 0.03 °C |
  | Era 8, world e | 5 | 4 | 2.89 °C |
  | Era 8, world f | 3 | 9 | 2.53 °C |

  Warmer worlds show more hurricanes.

**Important 2: aurora.**
- **Palette:** off the grass keys. The curtain is cyan-green `G`/`H` light fading through `z`/`q` into a sparse `Q`/`P` purple top. The base line is soft: bright only where the curtain is strong, every other pixel elsewhere.
- **Glow:** the curtain is drawn with `globalCompositeOperation = 'lighter'` over a stronger night wash (alpha 0.95 → 0.9 → 0), so it glows rather than paints.
- **Reduce motion:** the alpha is 0.9, so the land under the band is properly darkened.

**Ruling A: the sickness symbol.**
- **Marker:** `fx.sick` is now a figure in a sickbed (face on a white pillow, pale blue blanket, brown bed, dark outline). It contains no red keys.
- **Pall:** `fx.pall` carries no symbol. It is a solid pale yellow-green veil (`Y`/`k`/`l`), drawn at 0.55 alpha so the town shows through. This fixes the grey-rubble look.
- **One symbol per town:** the renderer tops a pall with the sickbed only where `pallShowsSymbol()` finds no town within 2 tiles already carrying the sick-town marker.

**Ruling B: the capture tool.**
- **Pinned seed:** `tools/fx-capture.mjs` pins `SEED = 'fx-capture-6'`, which I chose because its world has 8 volcanic vents (`fx-capture-1` had none). The volcano is captured at a real vent (146,19), and natural storms on a warm coast (159,83) and a mild coast (155,77).
- **Before set:** recaptured at the base commit `7427f54` with the same tool and seed, in `fx/before/`. The original unpinned before set is kept in `fx/before-unpinned/`.
- **Correction to the first report:** I claimed the volcano was "Good at a vent", citing `after/strips/volcano.png`. That image came from a separate `ONLY=volcano` run whose random world happened to have a vent. The full after set that went with the report found no vent ('vent null'), so it captured the volcano at a town. With the pinned seed every after set now captures it at a vent.

**Ruling C: sea-level rise.** `sea_level` now plays `fx('foam', 2.5)`, foam lapping the coast. The breaking crest stays for tsunamis only.

## Part B: owner's request (full size, depth, spacing)

The sizing and shadow rules are in a new module, `src/rendering/fxLayout.ts` (172 lines). `renderer.ts` grew by 68 lines to 1,112, as one `drawBody` method plus the label fade.

**Full size.** `fxLayout(kind, ringTiles, w, h)`:
- **One big body at a whole-number scale:**
  - Hurricane: 0.95 of the ring's diameter, scale 3 at r 5 and 4 at r 6.
  - Airburst: scale 1 at its r 2.
  - Eruption plume: scale `round(r/2)`, clamped to 2–4. That is 48 px (6 tiles) at r 3–4, 72 px at r 5, and 96 px (12 tiles) for the supervolcano.
- **Tiled copies at their own pixel scale** (×2 at r ≥ 8): squall, blizzard, flood, heat, quake, pall and smoke follow-ups.
  - They sit on a staggered grid that widens until it fits each effect's cap.
  - A fixed per-copy jitter breaks the rows. It uses no randomness, so the layout is identical every frame.
  - Ground copies alternate mirrored. Wind-driven squall and blizzard are never mirrored.
  - Looping copies run out of step, except under Reduce motion, where every copy shows the still frame.
- **Tsunami:** one curved wave front across the ring.
- **Rings:** the ring of an effect that fills its area is drawn at 0.4 of its old alpha, as a faint edge.
- **Coverage at r 5** (share of the ring's diameter): hurricane 0.90, squall 0.72, eruption 0.60, flood 0.85, heat 0.88, blizzard 0.72, quake 0.63, wave 0.88, pall 0.72.
- **Wildfire is unchanged:** the real tile fires already fill the burnt area.

**Depth.**
- **Shadows:** `fxShadow` gives a soft ellipse, drawn before the sprites in palette `0` at alpha 0.14–0.22, offset down-right to match the art's top-left light (`icons.ts`, `terrain.ts`). Air effects get one: squall, blizzard, hurricane (floating), the eruption's umbrella cloud, the airburst's fireball, and smoke. Ground effects get none.
- **Airburst:** redrawn so the fireball sits about 2 tiles up and the blast wave meets the ground as a flattened ring below it (anchor on the ground ring).
- **Labels:** tall effects (eruption, airburst, hurricane, squall, blizzard) record their bodies, and `drawLabels` fades any name label they cover to 0.3 (`labelFade`; test hook `data-labels-faded`). This fixes concern 1, the ash column hidden under a label.

**Spacing.**
- **One symbol per town:** as in Part A.
- **Marker clear of the label:** `sickMarkerY` keeps the marker's top below the label's bottom edge at every zoom (tested at zooms 0.3–8).
- **Duplicates:** copies of one effect within 1.5 tiles of each other spread on a golden-angle spiral (`spreadOffset`) instead of stacking.
- **Different effects on one spot** are not offset (an offset would misplace them). The pall and the marker are merged by the one-symbol rule.

## Covering tests
- **`tests/sim/conceptFx.test.ts`:**
  - Natural storm at a real `isStormSite` site of a generated world (seed `test`, 128×128) with `NATURAL_STORM_RADIUS`: hurricane on a warm site, squall on a mild one, and a hurricane on the mild site once the warming anomaly lifts it past 26.5 °C.
  - `sea_level` plays foam, not the crest.
  - The first Task 7 storm test now uses a warm coast.
- **`tests/rendering/disasterFx.test.ts`:** the sickbed has no red keys and has a face; the pall has no red keys and at least 60% green keys; `pallShowsSymbol` returns false at a sick town and true at a recovered one or elsewhere; the aurora has no grass keys and the renderer composites it with 'lighter'.
- **`tests/rendering/fxLayout.test.ts`** (new, 14 tests):
  - Area effects cover at least 60% of the ring at r 5, and the drawn size grows with the radius.
  - Scales are whole numbers and copies stay inside the ring.
  - The hurricane is one spiral; the plume is at least 3 tiles tall and taller for bigger eruptions.
  - Effects with no area keep scale 1.
  - Tiled copies are jittered, deterministic and mirrored for ground effects only; the tsunami is one curved front.
  - Air effects have a down-right shadow of alpha 0.3 or less, ground effects none, and the shadow scales with the sprite.
  - The airburst fireball sits above its ground ring.
  - The renderer uses `fxShadow`, `fxLayout` and `labelFade`.
  - A covered label fades and a clear one does not; the marker sits below the label at every zoom; duplicates spread at least 5 px apart.

## TDD evidence
- **Part A RED:** `npx vitest run tests/sim/conceptFx.test.ts tests/rendering` gave 6 failures, `Tests 6 failed | 107 passed (113)`:
  - `expected undefined to be 26.5`
  - `expected [ 'fx.wave' ] to not include 'fx.wave'`
  - `n: expected true to be false` (×2: the red cross in the sickbed and the pall tests)
  - `pallShowsSymbol is not a function`
  - `l: expected true to be false` (grass key in the aurora)

  GREEN: 113/113. One older Task 7 test then failed by design ("expected [ 'fx.squall' ] to deeply equal [ 'fx.hurricane' ]" on a cold coast), and I updated it to a warm coast.
- **Part B RED:** `npx vitest run tests/rendering/fxLayout.test.ts` first gave `Cannot find module '../../src/rendering/fxLayout'`. Next, 3 failures: squall coverage 0.55 < 0.6, airburst `expected 11 to be less than 11` (fireball and ring in one band), and the renderer not using `fxShadow`. GREEN: 125/125. The new jitter and wave-front tests then failed (`2 failed | 12 passed`); GREEN: 127/127.

## Commands and results
- `npx tsc --noEmit`: clean.
- `npm test`: Part A 829/829 (68 files); Part B **843/843 (69 files)**.
- `npm run e2e`: Part A 135/135. `BROWSER=webkit npm run e2e`: Part A 135/135.
- `npm run a11y` and `BROWSER=webkit npm run a11y`: Part A 84/84 each.
- **Part B, on the final build:**
  - `npm run e2e`: **135/135**.
  - `npm run a11y`: **84/84**. `BROWSER=webkit npm run a11y`: **84/84**.
  - `BROWSER=webkit npm run e2e`: **passed 1 of 3 runs** (run 3: 135/135). Run 1 failed "desktop: nation overview shows key figures and city pictures — 6 figures, 0 pictures"; run 2 failed "desktop: close-up settles on a 1920x1080 screen (no thrash) — 0 drawn, 0 pending". Each check passed in the other two runs, and every effects check passed in all three.
  - **Why I read them as intermittent:**
    - `CityPictures` renders nothing when the random world's first-listed nation has no settlement to picture, and this round's changes do not touch the photos or the simulation.
    - The 1920 check zooms out until `data-city-chunks` reads 0, then zooms back in by one step. When frames are slow, the hook lags and the zoom overshoots. Even the passing run sat at the edge ("1 drawn").
  - **Not proven:** that the heavier effect drawing (copies and shadows) makes no difference to WebKit's frame times. I did not run the Part A build the same number of times to compare.
  - Logs: `e2e-w4.log`, `e2e-w5.log`, `e2e-w6.log` in the session scratchpad.
- **Determinism** (the same `det.ts`: 3 seeds, base `7427f54` against the working tree, `createdAt` zeroed), after Part A and again after Part B: identical digests (8b113245, 1cbc78e4, 01ea061c) and identical encodes (d7c1fb4985105e0f, 3f8f021aa17fa408, e2418940e02449e2).

## New verdicts (size, depth and spacing)
- **Seed:** `fx-capture-6`, 2×.
- **Capture sets:**
  - `fx/after/`: normal zoom (2.2; the pandemic at 1.2).
  - `fx/after-close/`: close zoom (`ZOOM=2`, files `*-z2-*`).
  - `fx/reduced/`: Reduce motion.
  - `fx/after-fr1a/` and `fx/reduced-fr1a/`: Part A.
  - `fx/before/`: base commit.
- **Sheets:** `after/sheets/a.png` to `d.png`, `after/strips/*.png` and `after-close/sheets/a.png`.

| Effect | Size | Depth | Spacing | Verdict |
|---|---|---|---|---|
| hurricane (warm coast) | One spiral covering its ring (scale 3) | Floats over a soft down-right shadow; covered label fades | n/a | Good: reads as a hurricane at both zooms. Scale-3 pixels are chunky but crisp |
| squall (inland, mild coast) | A storm field of jittered clouds over the ring (9 at r 5, 13 at r 6) | Rain reaches the ground; shadows | Not a grid after jitter | Good. Before jitter it read as wallpaper (fixed) |
| eruption (vent) | Plume 6 tiles tall at r 4, scale 2 | Umbrella-cloud shadow; labels fade | n/a | Good; the column is no longer lost under labels |
| airburst | Small area (r 2) | Fireball high above a flattened ground ring; fireball shadow; label fades | n/a | Good: clearly in the sky |
| flood | Muddy patches over the ring, jittered and mirrored | Ground | Even spread | Fair to good: reads as flooded ground, less like water than the sheet |
| tsunami | One curved crest front across the ring | Ground and sea | n/a | Good. As a grid the crests read as little mountains (fixed) |
| drought | Sparse cracked-earth patches with heat waves | Ground | Fewer and jittered | Fair: reads as parched ground. The patches are blocky at 2.2 zoom |
| blizzard | Jittered snow clouds over the ring | Shadows | No mirroring (one wind) | Good |
| earthquake | 7 fissures over the ring | Ground | Spread | Good |
| wildfire | Real tile fires fill the burnt area | n/a | n/a | Good (unchanged) |
| epidemic, divine plague | Pall covers the town (1 copy at r 2, 3 at r 3) | See-through haze, no shadow (ground-hugging) | One symbol: the marker on a sick town, the pall's sickbed elsewhere | Good. The haze is subtle at normal zoom; the sickbed reads at both zooms |
| pandemic | Pall on every reached town | As above | Recovered towns show the pall's sickbed; still-sick towns show only the marker | Good |
| sick marker | About 11 px badge | n/a | Right of the centre, below the label at every zoom | Good |
| aurora (and Reduce still) | A full-width band under the HUD | Glows over a night wash ('lighter') | n/a | Good: reads as light, not grass, in both (`after/geomagnetic-2000.png`, `reduced/geomagnetic-reduced-1500.png`) |
| sea-level rise | Foam (not captured: no capture scenario for it) | Ground | n/a | Mapped only; not visually reviewed in game |
| Reduce motion | Every effect one still: eruption f2, squall f1, hurricane f0, airburst f1, pall f0, aurora frame 0 at alpha 0.9 | Shadows static | Copies show the same still | Confirmed: identical samples at 300 ms and 1500 ms (`fx/reduced/`, `reduced.log`) |

## Remaining concerns
- **WebKit e2e is intermittent on Part B:** 1 of 3 runs passed, and two different non-effect checks failed once each (above). This should be watched in CI; if it recurs, compare against the Part A build.
- `renderer.ts` is 1,112 lines (+68 this round). The layout and shadow rules sit in `fxLayout.ts`.
- **Shadow direction is an assumption:** no existing unit or building shadows were found in the renderer, so the down-right direction follows the art's top-left light convention.
- **Different effects on one spot** are not offset (only duplicates of one effect are); offsetting would misplace them.
- **Drought** patches read as blocky at normal zoom.
- **Sea-level foam** was mapped but not captured.

---

# Fix round 2: the intermittent WebKit e2e checks

Commit `639ab4a`. Test-side fix, plus one presentation-only renderer test hook (`data-tile-px`). The simulation is untouched, so determinism is unaffected.

## Flake counts before the fix (`BROWSER=webkit`, 3 runs each, one at a time)

| Build | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| 7427f54 (before Task 7; temporary worktree, now removed) | 117/117 | 116/117: FAIL desktop: close-up settles on a 1920x1080 screen (no thrash) — 0 drawn, 0 pending, redraws 1 -> 1 | 117/117 |
| 93021d4 (HEAD) | 135/135 | 135/135 | 134/135: FAIL desktop: close-up settles on a 1920x1080 screen — 0 drawn, 0 pending, redraws 2 -> 2 |

- **The 1920×1080 check is long-standing:** it fails about 1 run in 3 on both builds, so Task 7 did not cause it.
- **The city-pictures check** did not fail in these six runs; it failed once in my round-1 runs. Its cause is below.

## Causes (systematic debugging)

**1920×1080 check.** The coordinator's reading was that the zoom-out loop overshoots on a lagging hook. I added a `data-tile-px` hook and probed the old loop in WebKit (`probe-zoom.mjs`, scratchpad):
- In 12 trials in a calm world, and in 12 more replaying the e2e's resize-then-zoom sequence, it stopped at the same zoom every time: 9 steps to 19.0 px, then 24.2 px after the step back.
- So hook lag did not reproduce.

The probe showed something else:
- **One village:** at close zoom the prehistoric world draws only **1 close-up chunk**, a single village. Every e2e log, passing or failing, shows "1 close-up chunks on screen" and ends with 1–2 drawn.
- **The quake:** the e2e fires an earthquake at the capital just before the check. A second probe (`probe-quake.mjs`: 6 fresh prehistoric worlds, the e2e's own sequence) found **in 3 of 6 worlds the quake left no close-up chunk** (1 → 0). The village's few city blocks were destroyed.
- **Result:** the check measured an empty view ("0 drawn, 0 pending", no redraws), whatever the zoom.
- **The cache was never under pressure:** the check's premise, a big screen wanting more chunks than the cache holds, never held in that world.

**Nations picks.** The Nations list also holds wandering tribes, sorted by population. The overview, close-up and capital steps opened the first entry. In a young world that entry can be a tribe with no settlement, whose overview has no city to picture by design. My round-1 failure was this: "6 figures, 0 pictures", then a 30 s wait for a picture that could not exist.

## Fix (tests; no assertion weakened)
- **A dedicated world for the cache check:** `cachePressure()` runs in its own WebKit or Chromium context at 1920×1080, in an era-6 world (established towns, no disaster). It centres the capital by opening it from its nation and following it once.
- **Zoom by measurement:** it zooms on the renderer's `data-tile-px` hook, waiting after each wheel step for a frame drawn at the new zoom. It goes out until ≤ 20 px per tile, then in, in small steps, to just past the close-up threshold (> 21).
- **Settle first:** it then waits, up to 15 s, for chunks drawn, nothing pending and no effect playing.
- **Same assertions:** drawn > 0, drawn ≤ 48, pending 0, no redraws in 2 s. The message now also reports the measured zoom.
- **Nation picks:** the three steps open `firstNation(page)`, the first Nations entry whose text names its settlements.

## Verification on the final build
Commands: `npm run build`, `npx vite preview --port 4173`, `BROWSER=webkit npm run e2e` three times, then `npm run e2e`.

| Run | Result | 1920×1080 check |
|---|---|---|
| WebKit 1 | 135/135 | 9 drawn, 0 pending, redraws 9 -> 9, at 21.1 px per tile |
| WebKit 2 | 135/135 | 15 drawn, 0 pending, redraws 15 -> 15, at 21.1 px per tile |
| WebKit 3 | 135/135 | 24 drawn, 0 pending, redraws 24 -> 24, at 21.1 px per tile |
| Chromium | 135/135 | 14 drawn, 0 pending, redraws 14 -> 14, at 21.1 px per tile |

The city-pictures check passed in all of them (desktop: 6 figures, 2 pictures). `npx tsc --noEmit` is clean, and `npx vitest run tests/rendering` gives 105/105.

## Limits
- **Not a cache-overflow test:** the check now sees 9–24 non-empty chunks, below the cache's 48. That is a real city, unlike the earlier single village. Overflowing the cache in a browser would need a larger, denser world; the unit frame simulation in `cityLayer.test.ts` covers the cap.
- **Four runs are not a proof of zero flake.** The random-world dependence that caused both failures is removed, though.
