# Round 11 plan: finish round 10, then the visual and UX overhaul (VS Code handoff)

> **For the agent:** this is the editing plan for Claude Code in VS Code. The prompt that starts it is `docs/handoff/VSCODE-PROMPT.md`. Use superpowers:subagent-driven-development (or superpowers:executing-plans) task by task. Steps use `- [ ]` checkboxes. Part 2 is a direction, not a finished design: brainstorm it with the owner and write its spec before any code (superpowers:brainstorming → writing-plans).

**Goal.**
1. Close round 10 honestly: the open review, the climate and electricity tuning, the long audits, every parked follow-up, then docs and the gate.
2. Redo EPOCH's look and usability:
   - WorldBox-style 8-bit art that gains detail as you zoom;
   - real, validated city layouts and postcards drawn from the actual map;
   - weather that moves at a designed rate;
   - a simpler world-creation and settings flow with preview images;
   - currencies and money over time;
   - WCAG 2.2 AA.
   It must hold a steady frame rate and never crash.

**Owner's request (verbatim, 2026-12-02):** "All designs should be redone (buildings, people, etc. should look more themed, similar to WorldBox with 8-bit, high-quality graphics that increase when zoomed in. Cities should have a distinct, validated set up with realistic looking roads, buildings, should look similar to a PokeMon esq. concept (again, realistic looking with shading, shadows, etc.) but also make sure validations, running the game will stabilize over a recommended FPS and does not lag/crash. All of the finished tasks should be validated, clouds/natural disasters need to look realistic and move at a designed rate. Consider any other possibilites, upgrades (new buildings, fixing UI, tabbing system, architecture of UI/UX, building architectures, civilization concepts, increase in population with time, time value of money, monetary systems (different dollar values for each city, mostly for design and bonus), making the postcards look much more realistic with visible differences. Make sure all settings, systems are easy-to-use, include images for sample worlds when creating, and further showcasing settings and how they will work (some of the world creation settings, other settings seem redundant or confusing for regular users). All ADA guidelines and spacing should be validated. Examples of new postcards are above; each should be different, include buildings and roads, rivers, water where they actually are in the real map."

Also from the owner: fold in every follow-up flagged in round 10 (Part 1.5). Use any skills or plugins that improve the output; Tailwind may be used. Work in VS Code.

**Starting state (2026-12-02):**
- `main` = `acb0d6b`: round 10, plan tasks 1–7 and Task 8 parts A and B, all reviewed.
- The work branch `claude/epoch-civilizations-unbound-dap8pc` adds Task 8 part C (`acb0d6b..e46c79c`). Part C is built but **not reviewed**.
- The suite at `e46c79c`: tsc clean, 868/868 tests (72 files), e2e 135/135.

## Global constraints (keep them all)
- **Determinism.** The same seed and settings give the same world. Histories may change; measure and document every change. Rendering is presentation only: it draws no simulation RNG and changes no saved state. Prove this with a byte-identical encode of 3 seeds (with `meta.createdAt` zeroed) before and after every rendering task.
- **Honest docs.** Use measured numbers only and cite sources; say when a source was read only as an abstract or summary. Emulation is not physical-device testing: label every phone result "emulated" unless it was measured on a real phone.
- **Parameters.** Every new BALANCE coefficient gets an `[E]/[S]/[C]/[T]` class; rerun `node tools/param-registry.mjs`. After adding source files, rerun `node tools/guide-facts.mjs`.
- **Original art.** Use WorldBox and Pokémon-style towns as style cues only (top-down ¾ view, readable 8-bit, warm shading). Never copy their sprites, tiles, characters, names or UI. The postcard images in `docs/design/references/postcards/` are owner-supplied composition references. Do not ship them as assets: the game draws its own postcards from the world.
- **Accessibility.** WCAG 2.2 AA:
  - text contrast ≥ 4.5:1 (3:1 for large text and UI parts);
  - targets ≥ 24×24 CSS px (aim for 44);
  - visible focus, full keyboard use, screen-reader names;
  - Reduce motion gives still frames;
  - no flashing above 3 per second.
  `npm run a11y` (axe-core) must pass in Chromium and WebKit. Manual checks are recorded in `docs/DESIGN-REVIEW.md`.
- **Performance budget** (confirm the numbers with the owner in Phase 2.0):
  - 60 fps on desktop at 1920×1080, with p95 frame ≤ 16.7 ms;
  - ≥ 30 fps on an emulated mid-range phone, with p95 ≤ 33 ms;
  - no frame over 100 ms in normal play;
  - memory steady over a 30-minute soak (heap growth < 10%);
  - no crash or tab kill over a 2-hour Fast-speed soak.
  Measure with `npm run bench:browser`, `tools/perf-closeup.mjs` and Chrome DevTools performance traces. Record the results in `docs/PERFORMANCE.md`.
- **Process.**
  - Use TDD: a failing test first, for every behaviour change.
  - Use systematic-debugging for every surprise, and verification-before-completion before any claim.
  - Put long runs under `CHECKPOINT=<dir>`.
  - End every commit with the attribution lines that Claude Code's own instructions give. Put no model identifiers in repo files.
  - Work on a branch (`round11`); merge to `main` only after the final review.

---

## Part 1 — Finish round 10

> **Status 2026-12-04:** Part 1 is complete and merged into `main` at `9961743` (CI green). Evidence: VALIDATION §R11 (Part 1.3 audits, play-through), STATUS; decisions: `.superpowers/sdd/2026-12-02-round11/progress.md` (git-ignored ledger). Rendering items and the Pace-lock question moved to Part 2.

### 1.1 Review Task 8 part C (`acb0d6b..e46c79c`)
Evidence: `docs/data/round10/reports/task-8c-report.md` and `docs/data/round10/t8c-probes/`. The supplement is `docs/data/round10/reports/task-8-supplement.md`.

What part C did:
- crocodiles eat fish;
- great cats live in forest;
- packs no longer target omnivores;
- seals are seeded against nearby fish and eat fish only (no whales);
- land and sea herds have separate caps;
- herds avoid goals in, and routes through, country they cannot live in (`clearPath`);
- airbursts leave no crater;
- auroras show without electricity.

Final numbers:
- wild audit: 19/19 predators, 107/107 herbivores, 0 lost to predation, seals 6/6;
- 60 drops: wolves 56, great cats 42, crocodiles 50, seals 60;
- life audit: 149/153.

- [x] Run a task review (spec and quality) of the range. Named risks:
  - `clearPath` changes every natural history;
  - the cost of recomputing `herdCaps()` on every call;
  - the realm cap and save size (measured at 622 KiB).
- [x] **Decide with the owner: the land herd cap.**
  - The bounded cap (land 200–214 herds) costs drop rates (wolves 56/60, cats 42/60).
  - "Cap A" restores them (60/46/52) but makes herds +63%, saves +14% and runs about 2× slower.
  - A middle option is a land cap of about 250.
- [x] Fix the review findings in the usual loop, then add one line to the ledger.

### 1.2 Task 8 part D — climate, electricity, coal, early famine
Source: `docs/data/round10/reports/task-8-supplement.md` §Part D. The probes behind the findings are in `docs/data/round10/t8a-probes/`.
- [x] **CO₂ rate.** CO₂ rises 7–12 ppm a year against about 1.5–2.4 observed (NOAA Mauna Loa), warming worlds up to 8.8 °C and starving them.
  - Find where the excess comes from: per-capita emission, the sink, or the fuel mix.
  - Calibrate to the observed rate and cite sources.
  - Keep the round-8 climate response, mitigation and finite feedback store working.
- [x] **Electricity.** Era-10 electricity meets only 1–10% of demand.
  - Era-7 nations own fossil plants but mine no coal, and one mines coal with no plants.
  - So the chip fabs produce almost nothing, and Space Race worlds 0 and 3 build no spaceport.
- [x] **Early famine.** Era-10 starts lose 0.6–1.0M people to famine in the first 50 years. Suspects are starting food stocks, farmland or trade at creation.
- [x] **Re-measure:**
  - era-10 population and warming over 300 years (6 worlds);
  - `scripts/advance-audit.ts`: no regression from 36/36;
  - `mode-audit all 6`: Space Race "two nations launch" was 3/6.
  - The old R7–R9 warming figures are superseded; record the new ones.

### 1.3 Task 9 — audits and long runs
The text is in `docs/superpowers/plans/2026-11-25-starts-disease-predators.md` §Task 9.
- [x] Add `scripts/events-audit.ts` modes `empty` (Realistic from one band, 6 × 1,000 years) and `era10` (6 × 300 years). Record:
  - fiction, which must be none;
  - disasters, epidemics, pandemics, AI and nuclear events.
- [x] Rerun:
  - the life audit;
  - the pace calibration (5 seeds). It has drifted: 3 of 5 cities come early (755–818 against a window of 829–1,056), and bands reach 48–70 against the documented maximum of 28. Re-document it or fix the cause.
  - balance 4 × 1,000 years against round 10 (`tools/balance-compare.mjs`);
  - multi-seed 20 × 600.
- [x] Explain every shift beyond ±15%, or report it as not causally traced.
- [x] Measure large-map performance with natural worlds now seeded at about 70% of the herd cap. `pickTarget` scans grew, and the suite got 11% slower.

### 1.4 Round-10 docs (fold into Part 3's docs pass if this runs straight on)
Update:
- **VALIDATION** §R10 second addendum. Include the Slow table, predator numbers (supersede "0/9"), the disease and pandemic audit, and the mode-audit-3 numbers. State that the coal 4/6 combines a sign test on 4–6 nations with a 6/6 causal counterfactual.
- **STATUS** items 7, 9, 10, 11:
  - item 9: "developed starts advance: fixed 36/36; population fall: climate (1.2)";
  - item 10: pandemics in modern starts are confirmed (5–17 per 300 years);
  - item 11: predators.
- **MODEL** (disease, pandemic, predators, ecology caps and paths, starts) and **METHODS** (disease audit, wild audit, events modes).
- **ARCHITECTURE**, **DESIGN-REVIEW** (effects), **README** (three starts, era setting, disease) and **GUIDE**.
- **SECURITY**: no new inputs is expected; record it either way.
- **CLAUDE.md**.

### 1.5 Every flagged follow-up (owner: "do the suggested task and put into the plan")
Fix each one with a test, or record why not. The two marked **★** must be fixed before merge.

**Tests that can pass for the wrong reason:**
- [x] **★** In `tests/e2e/run-a11y.mjs`, the era-dialog step can pass without the dialog ever opening (`waitFor(...).catch`). Add `check('dialog opened')`.
- [x] The e2e focus-trap check passes with or without the custom trap, because the native modal traps focus anyway.
- [x] Silent `.catch(() => {})` calls in e2e setup steps can hide failures.
- [x] `tests/config/starts.test.ts`:
  - the realism check uses optional chaining, so it is vacuous on unknown ids;
  - "createWorld clamps" should also assert that the era-10 start produced developed civs (≥ 9);
  - no test ties `eraPeopleDefault` to `START_VARIANTS.startCivs`;
  - `randomizeConfig` output is not covered by the real-world-lock loops.
- [x] Predation tests:
  - the test titled "a seal ignores deer" only tests the cat, and it is conditional on `sea >= 0`;
  - the no-prey test has a filler `expect(m.w) > 0` and a starvation branch that can skip.
- [x] The e2e "pall drifts" check compares the whole `fxMotion` string, including the ring radius. Assert on the frame `f…` instead.
- [x] The e2e "epidemic" step uses the Plague power, not an `epidemic` event.
- [x] The e2e cache comment (about line 229) still describes overflow. No browser check drives the chunk cache past 48; the cap is unit-tested in `tests/rendering/cityLayer.test.ts`.
- [x] The lethality test exercises unchanged code (a guard only).
- [x] There is no integrated test for a pandemic closing when it disappears, or for `pandemicYearly`'s real draw.
- [x] The elder-care test steps one tick, and depends on the settlement-id residue class. Step a whole month instead.
- [x] Tight margins:
  - the explorers sea-trade margin is one world (≥ 3 of 6), with a 900 s `beforeAll`;
  - the modern-town fertility margin is 0.963 against > 0.95;
  - `fuelOrder` takes 4 worlds × 15 years with a 600 s timeout.
- [x] Add a test pairing "a hamlet cannot slay a giant" with "a strong neighbour does hunt".

**Simulation correctness:**
- [x] **★** A force-closed pandemic keeps killing (`d.pandemic` stays true), and those deaths are logged nowhere. Clear the flag on a forced close.
- [x] The stored `Disease.r0` is the base value, not the drawn R. Fix the audit column and UI labels.
- [x] Pandemic inequality: a pre-industrial nation faces 1.61× the drawn lethality and a modern one 0.73× (`docs/data/round10/pandemic-asymmetry*`). This is historical; document it. Revisit only if play shows it to be unfair.
- [x] `preyReplaceable` ignores the prey's fed state. In `preyShare`, `counted` lacks a realm check (unreachable today).
- [x] Crocodile `upkeep` 0.1 and the seal `eats` field live in `species.ts`, outside the parameter registry. Classify them.
- [x] Monster hunts ignore war, hostility and reachability (a town can hunt across water) and have no hunter losses. This is documented as `[S]`; consider real costs.
- [x] Old saves count the seeded Standoff bloc as founded in play. Migrate `atStart` on load.
- [x] `createWorldAsync` clamps by mutating the caller's config. Turning Alien off leaves `startCivs` at 6 and clears a pre-set fantasy toggle. The initial `SCENARIOS[0].apply` is not clamped. The `randomizeForStart` comment is misleading.
- [x] The Slow birth lever fades slightly in classical and medieval towns (−0.5% to −8%). Accepted, but recheck after 1.3.

**Effects and rendering** (most are superseded by Part 2; fold them in):
- [ ] *(moved to Part 2)* Under Reduce motion, the Solar storm power (EMP then aurora) collapses to the aurora, so the EMP ring is never drawn (`renderer.ts` about lines 716 and 731).
- [ ] *(moved to Part 2)* At far zoom the sick marker can touch capital labels: `sickMarkerY` uses the near-zoom anchor, and its test covers near zoom only.
- [ ] *(moved to Part 2)* Visual weaknesses:
  - effect sprites are small against their rings (the supervolcano is 2×3 tiles in r8);
  - the pall at r2 covers about 36% of its ring and is faint;
  - drought tiles read as chequered rugs, and tsunami crests as snowy peaks;
  - the squall field repeats one sprite, and the aurora streaks look like a comb;
  - the shadows are anti-aliased ellipses, not pixel-crisp;
  - the pall's sickbed is drawn at 1× while the marker is about 11 px;
  - `fxLayout` runs its grid search every frame (cacheable);
  - different effects on one spot are layered, not offset.
- [ ] *(moved to Part 2)* `triggerDisaster` takes 10 positional parameters; use an options object. `topInset` is re-measured only on resize. `renderer.ts` is about 1,110 lines; split it (Part 2.2).

**Tools and docs:**
- [x] `checkpointPath` joins parts with '-', which is not injective. An argv seed containing '/' breaks the path. The unit-test example uses kind 'pace' where the script uses 'calibrate'.
- [x] Capture tools (gallery, gallery-r5, design-capture, perf-closeup) are only syntax-checked. Run them.
- [x] Clean-ups:
  - `fertilityTransition` is computed twice per settlement-month;
  - `advance-audit` labels God runs "pace undefined";
  - `worldPopulation` is duplicated in the audit, and the diseases law is checked twice;
  - `bootstrap.ts` duplicates `herdCapacity`;
  - `R = 12` duplicates `HOME_SEARCH`;
  - a fake `spot` Herd is cast with `genes: []`;
  - a dead `void n0` remains in wild-audit.
- [x] Honesty fixes in `docs/data/round10/research-notes.md`:
  - "Infection fatality, 1918" is a case fatality; relabel it;
  - "nearly all modern outbreaks sit below the old 3% line" is unsourced; mark it as a model observation;
  - line 39 says density is clamped 0.5–1.5, but the clamp is on crowd.
  - Separately, the explorers test comment "rate unchanged" is wrong: worlds with no exploration went from 1/36 to 6/36.
- [x] Finding for VALIDATION: in a single world, herd-fate chance is as large as the predation effect; only multi-world totals show prey reduced.
- [ ] *(moved to Part 2)* **Open owner question:** should Realistic's Pace control be locked to Slow? It is editable today. Ask in 2.0.

---

## Part 2 — Round 11: visual, city, UX and economy overhaul

### 2.0 Brainstorm, questions and spec (no code yet)
- [ ] Invoke superpowers:brainstorming. Read:
  - `docs/ARCHITECTURE.md`, `docs/DESIGN-REVIEW.md`, `docs/ASSETS.md`, `docs/PERFORMANCE.md`;
  - `src/rendering/` (renderer, cityLayer, cityBlocks, closeup, photos, terrainLayer, art/*);
  - `src/ui/` (screens, panels, game);
  - the postcard references.
- [ ] Ask the owner, one decision at a time, with a recommendation each time:
  1. **Pixel scale per zoom tier.** For example: far zoom has 1 px per tile, colour only; mid zoom uses 8-px tiles; close zoom uses 16-px tiles with 32-px buildings. Should art be authored at 2 or 3 levels of detail?
  2. **Art pipeline.** Options are hand-authored pixel sprites in code (today's `art/*.ts`), PNG sprite sheets made in an editor such as Aseprite, or both.
  3. **Frame-rate targets and test devices.** Confirm the budget above, and name a real phone if one is available.
  4. **Tailwind for UI panels**, or keep plain CSS with design tokens.
  5. **Currency realism.** Options are real historical currencies (denarius, florin, …), invented names per nation, or both. Then choose how money shows in UI.
  6. **Postcards per era.** Use the reference set's frame per era, and confirm which data each postcard must show.
  7. **Realistic Pace lock** (1.5).
  8. **Scope cut order** if time runs short.
- [ ] Write the spec `docs/superpowers/specs/2026-12-xx-round11-design.md`, with a style bible (2.1) and acceptance tests per area. Get approval, then write the implementation plan (superpowers:writing-plans).

### 2.1 Style bible (frontend-design, design-elevation, design-systems)
- **One light direction:** top-left, as the art already assumes. Use hard pixel shadows, offset down-right at 1–2 px per tier, plus a soft ground shadow for air objects.
- **Palette:**
  - Extend `src/rendering/art/palette.ts` with ramps of 4–6 shades per material: grass, sand, stone, timber, thatch, terracotta, slate, water.
  - Add per-era accent sets.
  - Add day/night and season tints.
  - Do not reuse grass keys for light effects (the aurora lesson).
- **Outlines:** dark coloured outlines (not black) on characters and buildings at close tiers; none at far tiers.
- **Levels of detail.** Every drawable has a sprite per tier: far, mid and close. Tiers switch by pixels per tile with hysteresis, so they never flicker.
  - Far: colour blocks and city silhouettes.
  - Mid: roofs, roads and walls.
  - Close: windows, doors, people, carts, signs, animated chimneys and water.
- **Deliverables:**
  - a contact sheet for each tier, per era and building family (`tools/contact-sheet.ts`, `tools/render-sprites.ts`);
  - a design critique against the style bible (design-critique skill);
  - before/after captures at 2×.

### 2.2 Rendering architecture for detail and speed (engineering:architecture, system-design)
- [ ] Split `renderer.ts` into layers: terrain, water, roads, city, units, effects, weather, labels and UI overlays. Each layer has one owner and a clear draw order (depth: ground → shadows → buildings → units → air → labels).
- [ ] Use the sprite atlas per tier and per era, and cache per chunk per tier. The existing chunk cache and `pixelCache` stay; extend them to tiers.
  - Keep the cache budget (48 chunks) and measure it under real pressure in the browser.
  - Add the missing browser check that drives the chunk cache past 48.
- [ ] Set a frame budget:
  - draw only visible chunks;
  - redraw only dirty chunks;
  - spread animated sprites over frames;
  - decouple the simulation tick from the render tick.
  - Consider an OffscreenCanvas or worker for chunk baking where supported, with a fallback.
- [ ] Add an FPS and frame-time overlay, debug-only, behind a setting, using `data-*` hooks for tests. Add the soak tests from the budget to `npm run bench:browser` and a CI job (long-run.yml).

### 2.3 People and animals
Redraw characters (`art/characters.ts`, `units.ts`) and animals (`animals.ts`) per tier:
- era clothing;
- jobs that read at close zoom (farmer, smith, soldier, merchant, scholar);
- walk cycles of 4–6 frames;
- shadows;
- crowd density that scales with town size.

Animals need distinct silhouettes at mid tier, readable herds and pack behaviour that is visible (hunting).

### 2.4 Buildings and new buildings
- [ ] Redraw building families per era:
  - houses, from huts and longhouses to row houses, apartments and towers;
  - civic buildings, venues, industry and infrastructure.
  Give them ¾ top-down roofs, walls with lit and shaded faces, and doorways facing the road.
- [ ] New buildings, chosen with the owner. Candidates:
  - granary and storehouse;
  - mint and bank (ties to 2.8);
  - market hall, stock exchange, guild hall;
  - aqueduct, lighthouse, harbour cranes, rail station, power plants by fuel type;
  - schools and universities, hospitals, police and fire;
  - parks and plazas.
- [ ] Each new building needs:
  - a sim role (a job, service or production; no decorative-only buildings unless labelled as decoration);
  - a tech or era gate;
  - a test that it appears in the right era and does its job.

### 2.5 Cities: validated, realistic layouts (Pokémon-like town readability, realistic detail)
- [ ] **Road hierarchy:** paths → lanes → streets → avenues and highways. Each level has a width and surface per era (dirt, cobbles, asphalt), with sidewalks and markings at close tier.
- [ ] **City layout generator.** Extend `cityBlocks.ts`, `cityLayer.ts` and `closeup.ts`.
  - Grow from the founding site along water and terrain.
  - Make the centre a plaza with civic buildings.
  - Give each town a distinct block grid by culture and era: organic medieval lanes, a Roman grid, radial capitals, modern superblocks.
  - Place districts (residential, market, industry, harbour).
  - Fill lots with buildings facing roads.
- [ ] **Validation tests** (property tests over many seeds):
  - every building touches a road;
  - no building sits on a road or water;
  - the road network is connected to the centre;
  - setbacks and spacing hold;
  - districts are contiguous;
  - city size follows population;
  - two cities in different cultures and eras produce visibly different layouts (a measurable layout signature).
- [ ] **Population over time:** check growth curves against the historical ranges in `docs/MODEL.md`, and make sure city footprint and density follow population.

### 2.6 Terrain, water and rivers
- Autotiled shorelines and riverbanks.
- Rivers that flow (animated, direction from the elevation gradient).
- Waterfalls on steep drops, beaches, cliffs, snowlines and forest edges.
- Seasonal tints.

### 2.7 Clouds, weather and disasters that move at a designed rate
- [ ] **Clouds as a layer:**
  - Clouds drift with a world wind vector at a set speed in tiles per in-game hour, converted to px/s by zoom and speed.
  - Clouds cast shadows and parallax slightly.
  - Clouds grow and dissipate by humidity.
  - Under Reduce motion they are still.
  - Test the motion rate numerically: displacement over N frames equals the designed speed ±5%.
- [ ] **Disasters that move:**
  - storms and hurricanes track across the map at real-scaled speeds and spiral the right way (northern hemisphere counter-clockwise);
  - eruption plumes drift downwind;
  - wildfires spread visibly along the fire front;
  - floods rise and fall;
  - tsunamis travel as a front.
  Close every Part 1.5 effect item here.

### 2.8 Economy: currencies, value over time, money in design
- [ ] **Currency.** Each nation, and optionally each city-state, has:
  - a currency: name, symbol, coin or note art, a bonus flavour;
  - a value index against a world reference;
  - inflation driven by money supply and output.
  Exchange rates move with trade balance and stability. Real-world names are used in Realistic only where historically fitting (owner decision 2.0-5).
- [ ] **Value over time.** Add interest, savings and debt for nations, and the present value of projects. Show prices in local currency, with a "world-reference" toggle.
  - Tie it to existing `src/economy/market.ts` and `production.ts`.
  - Classify every new coefficient.
  - Measure that it changes no unrelated history, or document how it does.
- [ ] **UI.** Coins and notes on city cards and postcards, a currency panel in the nation view, and exchange charts (dataviz skill).

### 2.9 Postcards: realistic, distinct, true to the map
The references are in `docs/design/references/postcards/` (eras 1–5). Each postcard must be different and show the real place.
- [ ] Build the scene from the city's actual surroundings:
  - the terrain, coastline, rivers and lakes around the city tile;
  - its roads and buildings, its landmark and era buildings;
  - the season and time of day.
  Use a 3/4 painterly-pixel composition per era: sky, distant mountains if present, midground city, foreground life.
- [ ] Frame and typography per era, like the references: name banner, population, year, era label, flag or shield, stamp with the era's emblem.
- [ ] **Validation:**
  - a river, coast or mountain within N tiles must appear in the postcard (test the scene graph);
  - no water where the map has none;
  - the building count and era match the city;
  - two cities never share an identical postcard (hash check);
  - text contrast is AA on every frame.
- [ ] Extend `src/rendering/photos.ts` and `CivPhotos.tsx`. Keep the 50-year album.
- **Owner answers (2026-12-03, verbatim):** "Both; should be as detailed as possible; frames should change based upon eras, should showcase a prominent skyline image of the city, including the nature around it. Each postcard should fully validate the overall city, showcase buildings in exact areas, if possible make two specific images, one that showcases street view and one with skyline that can be viewed in history every 50 years; make sure the menus are easy to use, can switch between types of images and exact cities and validate."
  - **Art pipeline (question 2): both**, sprites authored in code and editor-made PNG sprite sheets, with as much detail as possible. (Controller reading of "Both"; confirm in 2.0.)
  - **Two images per city:**
    - a **skyline** view: prominent city silhouette plus the surrounding nature;
    - a **street view**: buildings in their exact map positions, roads and lots as laid out.
  - **Era frames:** the frame changes with the city's era.
  - **Validation:** each image validates the whole city. Every building drawn sits where it stands on the map, and the nature drawn is what lies around the city tile. This extends the validation list above to positions, not only counts.
  - **History:** both images are captured every 50 years and viewable in the album.
  - **Menu:** easy to switch between image type (skyline / street) and between exact cities, keyboard and screen-reader operable (WCAG 2.2 AA), covered by e2e and a11y checks.
  - **Sequence:** Part 1 merges to main first; this overhaul follows as the next step (controller reading of "Both" for the merge question; confirm in 2.0).

### 2.10 UI and UX architecture, tabs, settings, world creation
- [ ] **Information architecture** (design-skills ux-strategy, interaction-design):
  - list every panel and setting;
  - remove redundancy;
  - make one tab system (keyboard and swipe, ARIA tabs pattern) used everywhere: nations, city, history, feed, stats, laws;
  - a consistent panel layout and spacing scale (4/8-px grid);
  - a component library with design tokens (design-systems skill).
  Tailwind is allowed if chosen in 2.0.
- [ ] **World creation:**
  - Basic shows the start (Realistic, God mode, Observer), era, map size and seed.
  - Advanced holds everything else, grouped, with plain-language help (ux-writing).
  - Every option shows what it does: a sample world image per start, era and map type, rendered from fixed seeds at build time (`tools/gallery.mjs`), plus a live mini-map preview of the seed.
  - Merge confusing or duplicate settings, after an audit table of each setting: what it does, who needs it, keep, merge or remove.
- [ ] **Settings screen:** the same treatment, with previews for visual settings (Reduce motion, quality tier, label density).
- [ ] **Accessibility** (accessibility-audit, design:accessibility-review):
  - run axe on every screen and tab;
  - manual keyboard and screen-reader passes;
  - check contrast and target size, and the spacing scale;
  - record the results in DESIGN-REVIEW.
- [ ] **Usability check:** a scripted first-time-player run in Playwright, from new world to the first village to the first city card. Then a design critique of the captures.

### 2.11 Civilization concepts (pick with the owner)
Candidates, each needing a sim role and a test:
- trade routes drawn on the map with caravans and ships;
- city specialisations;
- wonders per era;
- migration waves;
- dynasties and rulers on postcards;
- festivals and seasons.

Do not change starts, the era cap (`MAX_START_ERA` 10) or the real-world lock without the owner.

### 2.12 Stability and performance validation (required to merge)
- [ ] Meet the frame budget on desktop and emulated phone at every tier, with Fast speed and a large map in era 10.
- [ ] Soak tests pass: 30 minutes with steady memory, 2 hours with no crash.
- [ ] Viewports: `node tools/viewports.mjs`, phone to 4K.
- [ ] Record everything in `docs/PERFORMANCE.md`, labelled "emulated" where it was.

---

## Part 3 — Verify, document, standing to-dos, merge
- [ ] **Play-through.** In Playwright, play every start at era 1, and God mode and Realistic at era 10. Use desktop and phone at 2×. Place life and watch 200 years. Capture every tier, a postcard per era, weather and disasters. Run a design critique and fix the findings.
- [ ] **Whole-branch code review** on the most capable model (code-review skill, then superpowers:requesting-code-review). Fix the findings.
- [ ] **Docs.** Update the following with measured numbers only:
  - VALIDATION §R11, STATUS, MODEL, METHODS, ARCHITECTURE, DESIGN-REVIEW, PERFORMANCE, ASSETS;
  - README, with new screenshots;
  - GUIDE (`node tools/guide-facts.mjs`) and PARAMETERS;
  - SECURITY and CLAUDE.md.
- [ ] **Gate.** Record the counts for each:
  - `npx tsc --noEmit -p .`
  - `npx vitest run`
  - `npm run build`
  - `npm run e2e` and `BROWSER=webkit npm run e2e`
  - `npm run a11y` in both browsers
  - `node tools/viewports.mjs`
  - `npm run bench:browser`
- [ ] **Standing to-dos (CLAUDE.md).**
  - Audit GitHub Actions runs (`ci.yml`, `long-run.yml`, `pages.yml`).
  - Run `npm outdated` and `npm audit`, and upgrade, including vitest 5 and the `actions/*` versions.
  - Rerun the gate, then update SECURITY and STATUS.
- [ ] **Merge** `round11` into `main` after the review is clean. Then verify the live Pages site against a local build.
