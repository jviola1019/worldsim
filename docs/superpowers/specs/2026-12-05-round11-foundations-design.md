# Round 11 Part 2, sub-project 1: Foundations (style bible, zoom tiers, renderer split, frame budget)

Status: draft for owner approval, 2026-12-05; builder check done (5 points, all settled as calls below). Parent plan: `docs/superpowers/plans/2026-12-02-round11-vscode.md`, Part 2 (2.1, 2.2, 2.12).

## Intent

The owner asked for every design to be redone in a WorldBox-like 8-bit style. The graphics should get more detailed as you zoom in. Towns should read like a Pokémon town but look realistic, with shading and shadows. The game must hold a recommended frame rate without lag or crashes (owner request, 2026-12-02, verbatim in the parent plan).

This sub-project builds what every later art, city and postcard sub-project stands on:
- one style bible;
- three zoom levels with clear art scales;
- a renderer split into layers that can each be measured;
- a measured frame and memory budget.

It draws almost no new characters or buildings. It makes sure that when they are drawn (sub-project 2), they have a scale to be drawn at, a layer to live in and a budget to meet.

Order of Part 2 (owner, 2026-12-05):
1. Foundations (this document).
2. Art: people, animals, buildings, terrain.
3. City layouts.
4. Postcards.
5. Weather.
6. Currencies.
7. World creation and menus.
8. Civilization concepts.

Each sub-project gets its own short spec and plan.

## Owner decisions (2026-12-05)

| Topic | Decision |
|---|---|
| Zoom levels | Three levels on today's thresholds, with hysteresis. **Far:** colour per tile plus city silhouettes. **Mid:** 8-px tiles, redrawn. **Close:** 32 px per tile for **everything**: terrain, water, nature and cities. |
| Art pipeline | Art is drawn in code, exported to PNG sprite sheets at build time and loaded by name. Any sprite can later be replaced by a hand-drawn PNG with the same name and size, with no code change. |
| Outside art | **CC0 only** (free for any use). It is used as reference and as starting shapes, then redrawn into our palette, outlines and 32-px scale. Every imported file is logged in `docs/ASSETS.md` with its source URL and licence, and a test rejects image files that are not logged. Code art stays the main source. Nothing from WorldBox, Pokémon or any other specific game. |
| Frame budget | Binds the merge:<br>• desktop 1920×1080: 60 fps, p95 frame ≤ 16.7 ms;<br>• emulated mid-range phone: ≥ 30 fps, p95 ≤ 33 ms;<br>• no frame over 100 ms in normal play;<br>• 30-minute soak: heap growth < 10 %;<br>• 2-hour soak at Fast speed: no crash or tab kill.<br>Phones are tested by **emulation only**, labelled "emulated". Quality may step down automatically on slow devices to stay in budget. |
| Approach | Extend the Canvas2D caches (approach A below). |

## Today (facts the design builds on)

**Camera** (`src/rendering/camera.ts`):
- `TILE = 8` art px; `zoom` is CSS px per art px, at most 12 (96 screen px per tile). The floor is set per map by `fit()` (`min(fit zoom × 0.8, 0.5)`, camera.ts:22).

**Renderer** (`src/rendering/renderer.ts`, 1,138 lines):
- below 2.6 px per tile it draws the 1-px-per-tile overview (`pixelCache.ts`);
- above that it draws 8-px terrain chunks (`terrainLayer.ts`);
- from 20 px per tile the city detail layer fades in over 20–26 px (`cityLayer.ts`, `detailAlpha`). That layer holds 32×32 blocks per city tile (`DETAIL = 4`), cached in 8×8-tile chunks, LRU-capped at 48 (`CityLayer.CAP`), at most 2 redrawn per frame, nearest first, and a chunk that is not ready shows the map through;
- actors switch to readable scale from 20 px (`closeup.ts`, `READABLE_PX = 3`);
- there is **no hysteresis** at any threshold;
- terrain stays 8 px at close zoom, next to 32-px cities.

**Sprites:**
- 708 static sprites, written as letter grids over one palette (`art/palette.ts`, `art/raster.ts`) and rasterized into `Atlas` at startup;
- `npm run sprites:sheet` already renders a contact sheet in Node.

**Measurement:**
- `npm run bench:browser` reports frame rate only;
- `tools/perf-closeup.mjs` reports median and p95 frame times under a ×4 CPU throttle: close zoom 33.4 / 83.3 ms, normal map 66.6 / 116.6 ms (round 6, `docs/PERFORMANCE.md`);
- desktop frame times were never recorded;
- there is no soak test.

**Test hooks:** `setData('tilePx' | 'cityChunks' | …)` on the canvas, read by e2e.

## Goals

1. **Measure first.** Add a frame-time and FPS readout, a frame-time hook for tests, a tier benchmark and soak tests. Record a baseline before any art changes.
2. **Split the renderer** into layers with one owner each and a fixed draw order. It must stay pixel-identical to today.
3. **Three tiers with hysteresis.** No flicker, ever.
4. **A close layer at 32 px per tile** covering terrain, water, nature and cities, drawn by deterministic code *painters*.
5. **Mid and far tiers redrawn to the style bible.** Mid has roofs, roads and walls; far has colour plus city silhouettes.
6. **A style bible** (document plus palette ramps plus contact sheets) that sub-projects 2–4 follow.
7. **A PNG export and override pipeline**, with the asset manifest test (the CC0 rule).
8. **Meet the frame budget** at every tier and record it in `docs/PERFORMANCE.md`.

## Non-goals (later sub-projects)

- New people, animals, vehicles or building art, and new buildings (sub-project 2). This one only proves the scale with the terrain painters and a few reference sprites.
- City layout generation and validation (3).
- Postcards (4).
- Clouds and moving disasters (5).
- UI panels and Tailwind (7).
- An OffscreenCanvas/worker baker, unless step 7's measurements show the main thread cannot meet budget (see "Escalation").
- Moving to WebGL.

## Anti-goals (a failure even if it works)

- **The simulation changes.** Rendering never reads or advances simulation RNG or state. History hashes must be byte-identical before and after.
- **A visible pop or flicker** at a tier boundary, or a blank (unpainted) chunk at any zoom.
- **The close tier looks like two games:** 32-px cities on 8-px terrain, or downloaded art that doesn't match the palette.
- **A regression in accessibility:** Reduce motion still freezes animation, axe passes, and the e2e hooks keep working.
- **A budget claim without a measurement file** behind it, or emulation described as a phone.
- **Any asset whose licence isn't CC0** or our own.

## Constraints

- TypeScript, Vite, Preact, Canvas2D. **No new runtime dependency.**
- Determinism as above. Render-side variation uses position hashes (`hash3`), never the sim RNG.
- Memory:
  - close chunks stay capped at 48 (today's cap) unless a measured soak shows headroom;
  - each 8×8-tile close chunk at 32 px is 256 × (256 + 64 pad) × 4 B ≈ 0.33 MB, so the cap is about 16 MB.
- WebKit must pass (`BROWSER=webkit npm run e2e`).
- WCAG 2.2 AA throughout. The new readout and settings are keyboard and screen-reader operable.
- Every new BALANCE coefficient gets a class (`node tools/param-registry.mjs`). None is expected, since this is render-only.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| **A** | **Extend the Canvas2D caches.**<br>• Measure first.<br>• Split renderer.ts into layers.<br>• Grow today's 32-px city detail chunks into a full close layer (terrain, water and nature by code painters; cities on top).<br>• Redraw mid and far.<br>• Add a background worker only if measured necessary. | No dependencies; keeps every test hook. The main thread does all baking, which may be tight on phones; the measurements decide. | **Chosen by the owner** |
| B | **WebGL (PixiJS) renderer rewrite** | The most headroom, but a new dependency and a rewrite of ~3,800 lines of rendering plus the e2e hooks. WebKit and old-phone risk, and weeks before any art shows. | Rejected |
| C | **A, plus an OffscreenCanvas worker from day one** | Smoother close-zoom scrolling, but more moving parts and a fallback path to test before it is known to be needed. | Folded into A as a measured escalation |

## Design

### 1. Measurement harness (built first, before any visual change)

- **Frame stats** (`src/rendering/frameStats.ts`):
  - a ring buffer of the last 600 frame times;
  - it exposes p50, p95, max and FPS;
  - the renderer publishes `data-frame-p50`, `data-frame-p95`, `data-frame-max` and `data-tier` once per second through the existing `setData`.
- **Readout:** a debug FPS and frame-time overlay behind a Settings toggle ("Show frame rate", off by default).
  - It is text in a live region that is **not** announced (`aria-live="off"`), so it never spams screen readers.
  - Keyboard reachable via Settings only.
- **Tier bench** (`benchmarks/tier-bench.mjs`, wired as `npm run bench:tiers`): a fixed seed, era 10, large map (256²) and Fast speed.
  - For each of far, mid and close (a capital), it measures 10 s of frames and prints p50, p95, max and FPS.
  - It runs on desktop (1920×1080, no throttle) and emulated mid-range phone: the Lighthouse mobile convention (412×823 viewport, DPR 1.75, touch, CDP ×4 CPU slowdown). This is my call; the round-1 bench used the iPhone 13 profile, which is not mid-range.
  - Raw output goes to `docs/data/round11/perf/`.
- **Soak** (`benchmarks/soak.mjs`), at Fast speed:
  - `--minutes 30` samples `performance.memory`/CDP heap every 60 s and fails if the last-5 mean exceeds the first-5 mean by ≥ 10 % (after a forced GC where CDP allows);
  - `--minutes 120` fails on crash, page error or tab kill;
  - the camera tours all three tiers on a loop, so caches churn past 48 chunks. This also covers the missing browser check from the parent plan, which drives the chunk cache past 48.
- **CI:** `long-run.yml` gains the 30-minute soak (it **fails** on heap growth ≥ 10 % or a page error) and the tier bench, which only **records** results (shared, software-rendered runners make a 16.7 ms gate meaningless). The 2-hour soak runs locally and on `workflow_dispatch`, since it would exceed the 120-minute job limit.
- **What "budget met" means:** the tier bench and soaks run on the development machine (named with its CPU in PERFORMANCE.md, as today), alone, with no other heavy jobs. The merge requires those files to show the budget. CI numbers are trend data only.
- **Baseline:** run the tier bench and the 30-minute soak at the start commit, and record them in `docs/PERFORMANCE.md` §R11 before any later step lands.

### 2. Renderer split (pure refactor)

Split `renderer.ts` into layer modules under `src/rendering/layers/`. Each module has:
- `draw(ctx, view)`;
- an optional `bake(budget)`;
- `invalidate(chunk)`.

`renderer.ts` becomes the frame loop that calls the layers in **today's order** (renderer.ts:138–192), which this step must keep exactly:

1. ground: overview (far) or terrain chunks, with the base map under ready city chunks;
2. city detail (close, faded);
3. map-mode overlay, then trade routes;
4. animated tiles;
5. city details: smoke, flags;
6. ambient people, herds, bands;
7. traffic, agents, armies, monsters, weather. At far zoom this group is armies only, the second `drawArmies` call;
8. effects, sick towns, selection, tool brush, hover hand;
9. in screen space: aurora, labels, flash.

A change of order (for example, shadows as their own layer in step 5) is a later, visible change with its own screenshots, not part of this step. The new terrain drawing functions are called **painters** (`src/rendering/painters/`), not "brushes", because `drawBrush` already names the tool brush.

**Acceptance:** screenshots at fixed seeds, paused, at five zooms (far, mid, the 20–26 fade, close, maximum) are **pixel-identical** before and after. All existing `data-*` hooks keep their names and meanings.

### 3. Tiers with hysteresis (`src/rendering/tiers.ts`)

A pure function `nextTier(prev, tilePx)` decides the tier:

| Tier | Enter when | Leave when |
|---|---|---|
| far | tilePx < 2.4 | tilePx > 2.8 |
| mid | (between) | (between) |
| close | tilePx ≥ 22 | tilePx < 18 |

These values are my call. The bands straddle today's 2.6 and 20 thresholds.

- The close tier keeps a cross-fade (today's `detailAlpha`), but the fade is driven by time (about 150 ms), not zoom, so a slow pinch never sits half-faded. Under Reduce motion it switches instantly.
- The tier is published as `data-tier`.

**Acceptance:** unit tests sweep tilePx up and down through each band and assert no oscillation. An e2e test pinches back and forth across each threshold ±0.3 px and asserts `data-tier` changes at most once per crossing.

### 4. The close layer: 32 px per tile, everything

The close layer generalizes `CityLayer` into a `CloseLayer`. Each 8×8-tile chunk is baked at 32 px per tile in this order:

1. terrain painter;
2. water painter (shores, rivers);
3. nature (trees, rocks, crops, with the existing vegetation sprites scaled up only as placeholders until sub-project 2);
4. city blocks (today's `cityBlocks.ts`, unchanged).

Rules:
- Cap 48 chunks LRU, at most 2 baked per frame nearest first. A chunk that is not ready shows the mid tier underneath, never blank.

**Painters** (`src/rendering/painters/`) are pure, deterministic functions of the form `(tileType, neighbours8, x, y) → 32×32 RGBA`:
- variation comes from `hash3(x, y, salt)`;
- they autotile (8-neighbour) edges for coast, riverbank, forest edge, snowline, sand and cliff;
- every terrain type in `world/terrain.ts` (`T`, 24 types) has a painter. An unknown type falls back to a flat ramp fill and fails a coverage test.

**Painter cost:**
- painters bake into small per-(type, edge-mask, variant) caches (32×32 tiles), and chunks are composed from those tiles;
- a chunk bake is mostly `drawImage` calls, not per-pixel code;
- **Budget:** one chunk bake ≤ 4 ms on desktop and ≤ 12 ms on the emulated phone, measured by the tier bench, which logs bake times.

### 5. Mid and far tiers

- **Mid (8 px):** terrain tiles redrawn to the style bible (the same ramps and light direction as the close painters, so the zoom transition doesn't change colours). Buildings keep today's sprites until sub-project 2, recoloured to the new ramps where a key changes.
- **Far (1 px per tile):** the overview colours come from the same ramps (each terrain's mid-ramp shade). Each settlement gets a city silhouette: a small skyline mark sized by population band and tinted by the nation's colour, drawn crisp at screen scale.

### 6. Style bible (`docs/design/STYLE-BIBLE.md`)

- **Light** from the top left. Hard pixel shadows offset down and to the right: 1 px at mid, 2 px at close. Air objects get a soft ground shadow.
- **Palette:**
  - ramps of 4–6 shades per material: grass, dry grass, sand, stone, rock, snow, timber, thatch, terracotta, slate, brick, concrete, glass, water (deep, shallow, foam) and ice;
  - per-era accent sets;
  - day/night and season tints;
  - effects never reuse terrain keys (the aurora lesson).

  The ramps live in `art/palette.ts` as named arrays (`RAMPS.grass[0..5]`), used by painters directly. Letter-grid sprites keep their single-character keys.
- **Outlines:** dark coloured outlines (the darkest ramp shade, never pure black) on characters and buildings at the close tier; none at the far tier.
- **Readability rules:**
  - at close zoom a building's door faces its road;
  - roofs are ¾ top-down;
  - every material has a lit face and a shaded face.
- **Deliverables:**
  - contact sheets per tier (`npm run sprites:sheet -- --tier close|mid|far`);
  - a painter sheet showing every terrain type with every edge mask;
  - before/after captures at 2×;
  - a design critique of the captures against the bible.

### 7. PNG export and override (`tools/export-sheets.ts`, `src/rendering/overrides.ts`)

- **Build step:** `npm run sprites:export` writes PNG sheets per family plus a JSON index (id, frame, x, y, w, h) to `public/sprites/` from the code art. These are generated, git-ignored and produced in `npm run build`. They are the template an artist would edit.
- **Overrides:**
  - Hand-made or CC0-derived PNGs go in `public/sprites/overrides/<id>.png`, listed in `public/sprites/overrides/manifest.json`. The manifest is generated at build from the folder, so there is no 404 probing at runtime.
  - **Drift note (as built):** there is no manifest fetch. The overrides manifest is a bundled generated module (`src/rendering/overrides.manifest.ts`), not a fetched `public/sprites/overrides/manifest.json`. Override PNGs are same-origin image loads from validated relative URLs. The app still makes no runtime network calls (SECURITY.md §Network use).
  - At startup, `Atlas` loads every override in the manifest. If its size matches the code sprite (frames × w × h), it replaces that sprite. Otherwise it is skipped with a console warning, and a build-time test fails.
- **Asset licence test** (`tests/assets/manifest.test.ts`): every image file under `public/` and `src/` is either generated (git-ignored), an app icon, or listed in `docs/ASSETS.md` with source URL, author and licence CC0. Otherwise the test fails.

### 8. Quality step-down (budget guard)

A `quality` setting: Auto (default), High or Low.

In Auto:
- the device class is `matchMedia('(pointer: coarse)')`: coarse means phone (33 ms budget), otherwise desktop (16.7 ms). The emulated phone profile sets touch, so it tests the phone path;
- if p95 exceeds that budget for 5 consecutive seconds, drop one level;
- raise one level only after 30 s comfortably under budget (p95 < 70 % of budget).

Levels:
- **Low** halves actors and effects drawn and bakes 1 chunk per frame;
- **High** draws everything.

The current level is shown in the frame-rate readout and published as `data-quality`.

**Known gap:** today's close zoom is p95 83 ms under the ×4 slowdown, 2.5× the phone budget. Low quality or the worker escalation will probably be needed; the measurements decide, and the result is reported as measured.

**Acceptance:** with the ×4 throttle, Auto settles and does not oscillate (at most 2 changes in a 60-s run).

### Escalation

If, after steps 4–8, the emulated phone still misses p95 ≤ 33 ms at the close tier, add an OffscreenCanvas worker that bakes close chunks (painters are pure, so they can move), with a main-thread fallback where OffscreenCanvas 2D is missing. This is decided by the measurement file, and recorded as a ruling.

**Outcome (owner decision 2026-12-09):** the phone missed (close presented p95 133.3 / 150.0 ms), but work p95 was 93.7 / 132.5 ms with baking only 28.2 / 19.9 ms. The worker would move about a fifth of the cost, so it was not added. Instead the plan's Task 12 measures every draw pass and cuts the three largest, then re-measures. The result is reported as measured.

## Sequence (each step verified and committed before the next)

| Step | Content |
|---|---|
| 1 | Measurement harness + baseline (PERFORMANCE §R11 "baseline") |
| 2 | Renderer split, pixel-identical |
| 3 | Tiers + hysteresis |
| 4 | Style bible + palette ramps |
| 5 | Close-layer painters (terrain, water, nature) |
| 6 | Mid/far redraw + silhouettes |
| 7 | PNG export, overrides and the asset licence test |
| 8 | Quality step-down; re-measure; full gate; docs |

## Acceptance (all required to call sub-project 1 done)

1. History hashes byte-identical to the start commit with the renderer running (probe seeds as in VALIDATION).
2. Step 2 screenshots pixel-identical.
3. Tier hysteresis unit and e2e tests pass. No unpainted chunk in a 5-minute pan/zoom tour: a **new** hook `data-unpainted` counts visible chunk rectangles where no tier drew anything in that frame (the mid tier showing under a close chunk that is not ready counts as painted), and it must stay 0.
4. Every terrain type has a painter; the painter sheet covers every edge mask.
5. The frame budget is met at each tier on desktop and emulated phone (tier bench files). The 30-minute soak heap growth is < 10 %; the 2-hour Fast soak has no crash. All labelled "emulated" where they are.
6. The asset licence test and the override size test pass.
7. Full gate: `tsc`, `npm test`, build, e2e (Chromium and WebKit), `npm run a11y`, viewports.
8. Docs: PERFORMANCE §R11 (baseline and after), STYLE-BIBLE, ASSETS (pipeline, overrides, CC0 rule), ARCHITECTURE (layer list and draw order), VALIDATION §R11 Part 2.1, GUIDE facts regenerated.

## Left to the builder

- Module names inside `layers/` and `painters/`.
- The exact ramp hex values (following the bible's rules; a reviewer checks contrast and cohesion on the contact sheets).
- How painters compose sub-tiles.
- The tour path in the soak.
- How the readout looks, within AA contrast.
