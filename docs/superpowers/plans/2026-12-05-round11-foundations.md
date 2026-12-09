# Round 11 Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Measure the renderer, split it into layers, add three zoom tiers with hysteresis, and bake a 32-px close layer for terrain, water, nature and cities. Redraw mid and far to one style bible, add PNG export and overrides under a CC0 rule, and meet the frame budget.

**Architecture:** Canvas2D stays. `renderer.ts` becomes a frame loop over layer modules (`src/rendering/layers/`), called in today's exact order. The close tier generalizes `CityLayer` into `CloseLayer`, which composes chunks from small cached 32×32 tiles made by pure painter functions (`src/rendering/painters/`). A frame-stats ring buffer feeds `data-*` hooks, a readout, a tier bench, soaks and an Auto quality guard.

**Tech Stack:** TypeScript, Vite, Preact, Canvas2D, Vitest (node environment, no DOM), Playwright scripts (`tests/e2e/*.mjs`, `benchmarks/*.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-05-round11-foundations-design.md`

## Global Constraints

- **No new runtime dependency.** Canvas2D only.
- **Rendering never reads or advances simulation RNG or mutates simulation state.** Render-side variation uses `hash3(x, y, salt)` (`src/core/rng.ts:172`) only. `npx tsx scripts/state-hash.ts 120` output must be byte-identical to the start commit.
- **Zoom tiers:**
  - far: enter `tilePx < 2.4`, leave `tilePx > 2.8`;
  - close: enter `tilePx ≥ 22`, leave `tilePx < 18`;
  - close cross-fade ≈ 150 ms, driven by time; instant under Reduce motion.
- **Close tier:** 32 px per tile for terrain, water, nature and cities. Chunks are 8×8 tiles, LRU cap 48, at most 2 baked per frame, nearest first. A chunk that is not ready shows the mid tier, never blank.
- **Frame budget:**
  - desktop 1920×1080: p95 ≤ 16.7 ms (60 fps);
  - emulated mid-range phone: p95 ≤ 33 ms (≥ 30 fps);
  - no frame > 100 ms;
  - 30-minute soak: heap growth < 10 %;
  - 2-hour Fast soak: no crash.
- **Emulated phone:** 412×823 viewport, DPR 1.75, touch, CDP CPU slowdown ×4. Always labelled "emulated", never "phone".
- **Budget evidence** comes from the development machine, run alone; CI only records the tier bench. The 30-minute soak fails in CI on heap growth ≥ 10 % or a page error.
- **Device class:** `matchMedia('(pointer: coarse)')` means phone (budget 33 ms), otherwise desktop (16.7 ms).
- **Art licence:** only our own code art or CC0 files, each listed in `docs/ASSETS.md` with source URL, author and licence. Nothing from WorldBox, Pokémon or any other specific game.
- **Naming:** new terrain drawing functions are **painters** (`src/rendering/painters/`). `drawBrush` remains the tool brush.
- **WCAG 2.2 AA.** The readout is `aria-live="off"`. New settings are native controls with labels. Reduce motion still freezes animation.
- **Every existing `data-*` hook keeps its name and meaning:** aurora, cityChunks, cityDetails, cityPending, cityRedraws, flash, fx, fxMotion, hand, labelsFaded, overlayRepaints, overviewRepaints, people, personAt, sick, sickIds, sickPulse, tilePx.
- **Running Vitest:** run from PowerShell with an uppercase cwd, `Set-Location 'C:\Users\jviol\Downloads\worldsim'; npx vitest run <files>`. A lowercase `c:` cwd makes every file fail to load.
- **E2E:** build, preview on a free port, then `URL=http://localhost:<port>/ node tests/e2e/run-e2e.mjs`, plus `BROWSER=webkit`, `run-a11y.mjs` and `node tools/viewports.mjs`.

## Review Focus

1. **The screen is resized or rotated, or the DPR changes, at close zoom.** Expected: caches re-key, and `data-unpainted` stays 0 (Task 7 test).
2. **A save is loaded or a new world is created while close chunks are cached.** Expected: no chunk from the old world is ever drawn (Task 7 test: `setSim` empties the CloseLayer).
3. **A god power changes terrain under the camera at close zoom** (volcano, flood, terraform). Expected: that chunk rebakes with the new painter tiles within 2 frames (Task 7 test).
4. **An override PNG is missing, corrupt or the wrong size.** Expected: the code sprite is used, there is one console warning and no crash (Task 9 test).
5. **The tab is hidden and comes back** (requestAnimationFrame paused, one huge frame delta). Expected: frame stats ignore the gap, so Auto quality does not drop (Task 1 and Task 10 tests).

---

### Task 1: Frame stats, data hooks and the frame-rate readout

**Files:**
- Create: `src/rendering/frameStats.ts`
- Modify: `src/rendering/renderer.ts` (publish hooks once per second; it already measures `frameMs` at :193)
- Modify: `src/ui/screens/SettingsScreen.tsx` (`Prefs.showFps`, `DEFAULT_PREFS`, `sanitizePrefs`, a checkbox "Show frame rate")
- Create: `src/ui/game/FrameReadout.tsx`; Modify: `src/ui/game/Game.tsx` (render it when `prefs.showFps`)
- Test: `tests/rendering/frameStats.test.ts`, `tests/ui/prefs.test.ts` (create it if missing)

**Interfaces:**
- Produces:
  - `class FrameStats { constructor(capacity = 600); push(ms: number): void; p50(): number; p95(): number; max(): number; fps(): number; count(): number; reset(): void }`;
  - `GAP_MS = 1000`;
  - renderer hooks `data-frame-p50`, `data-frame-p95`, `data-frame-max` (ms, 1 decimal) and `data-fps` (1 decimal), refreshed at most once per second;
  - `Renderer.stats: FrameStats` (public, read-only use).

- [ ] **Step 1: Write the failing tests.**

  `frameStats.test.ts`:
  - `'p95 of 1..100 is 95'`: push 1..100 and expect `p95()` toBe 95; `p50()` toBe 50; `max()` toBe 100.
  - `'keeps only the last 600'`: push 700 values of 10, then 600 of 20. Expect `p50()` toBe 20 and `count()` toBe 600.
  - `'ignores a hidden-tab gap'`: push 16 ×10, then 5000. Expect `max()` toBe 16 and `count()` toBe 10, since frames ≥ `GAP_MS` are dropped.
  - `'fps is 1000 / mean'`: push 20 ×10 and expect `fps()` toBeCloseTo 50.

  `prefs.test.ts`:
  - `'showFps defaults off and only accepts booleans'`: `sanitizePrefs({ showFps: 'yes' }).showFps` toBe false; `sanitizePrefs({ showFps: true }).showFps` toBe true.

- [ ] **Step 2: Run them and see them fail** (`npx vitest run tests/rendering/frameStats.test.ts tests/ui/prefs.test.ts`; expected: module or field not found).

- [ ] **Step 3: Implement `FrameStats`, the prefs field and the hooks.** Percentiles use nearest rank on a sorted copy (600 items, once per second, not per frame).

  `FrameReadout` shows `"{fps} fps · p95 {p95} ms"`. Its root is `<div class="frame-readout" aria-live="off">`. It reads the hooks every 1 s, sits at the top right below the HUD, and uses AA contrast.

- [ ] **Step 4: Run the tests (they pass), then `npx tsc --noEmit` (exit 0).**

- [ ] **Step 5: Commit** `feat(perf): frame stats, data-frame-* hooks and the Show frame rate readout`.

### Task 2: Tier bench, soak scripts, CI and the baseline

**Files:**
- Create: `benchmarks/tier-bench.mjs`, `benchmarks/soak.mjs`, `benchmarks/lib/profiles.mjs`
- Modify: `package.json` (scripts `bench:tiers`, `soak`), `.github/workflows/long-run.yml`, `docs/PERFORMANCE.md`
- Output: `docs/data/round11/perf/baseline-{desktop,phone}.txt`, `docs/data/round11/perf/baseline-soak30.txt`

**Interfaces:**
- Consumes: the Task 1 hooks.
- Produces:
  - `profiles.mjs` exports `desktop = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }` and `phone = { viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, hasTouch: true, isMobile: true, cpuSlowdown: 4 }`;
  - `tier-bench.mjs [desktop|phone]` prints one line per tier: `tier=<far|mid|close> p50=<ms> p95=<ms> max=<ms> fps=<n> frames=<n>`, then `machine=<os.cpus()[0].model> cores=<n>`, plus `bake p95=<ms>` when the bake hook exists (Task 7);
  - `soak.mjs --minutes N [--profile desktop]` prints `minute=<m> heapMB=<x> tier=<t>` per minute and a final `RESULT pass|fail reason=<…>`, and exits 1 on fail.

- [ ] **Step 1: Write `tier-bench.mjs`.**
  - Setup follows `tools/perf-closeup.mjs`: New world, era 10 slider, map size "Large" (256²; use the New World map-size control), Create, confirm the era dialog, skip the tutorial.
  - Fast speed for 6 s, then normal speed.
  - **Far:** zoom out fully. **Mid:** about 8 px per tile (wheel until `data-tile-px` is in 6–10). **Close:** "Show capital", then zoom in until `data-tile-px` ≥ 40.
  - For each tier, wait 2 s, then sample in-page rAF deltas for 10 s and compute p50, p95, max and fps.
  - Phone runs apply `Emulation.setCPUThrottlingRate { rate: 4 }` via CDP.

- [ ] **Step 2: Write `soak.mjs`.**
  - Same setup at Fast speed.
  - The camera loops far → mid → close (capital) → pan 3 chunk-widths right, then down (so the close cache passes 48 chunks), every 20 s.
  - Every 60 s, call `HeapProfiler.collectGarbage`, then read `Runtime.getHeapUsage().usedSize`.
  - **Pass** when `mean(last 5) < 1.10 × mean(first 5)` and no `pageerror` or crash.
  - `--minutes 120` checks only the crash and pageerror conditions.

- [ ] **Step 3: Add the npm scripts and the CI steps.** `long-run.yml`, after the existing steps:
  - build;
  - `npx vite preview --port 4173 &`;
  - `npx playwright@1.65.2 install --with-deps chromium`;
  - `node benchmarks/tier-bench.mjs desktop | tee tier-desktop.txt` (record only, `continue-on-error: true`);
  - `node benchmarks/soak.mjs --minutes 30 | tee soak30.txt` (fails the job on fail);
  - upload both as artifacts.

  Add a `workflow_dispatch` input `soak_minutes` (default 30) so the 2-hour soak can be run by hand.

- [ ] **Step 4: Run the baseline on the dev machine, alone:**
  - `npm run build`;
  - preview on a free port;
  - `node benchmarks/tier-bench.mjs desktop > docs/data/round11/perf/baseline-desktop.txt`;
  - the same with `phone`;
  - `node benchmarks/soak.mjs --minutes 30 > docs/data/round11/perf/baseline-soak30.txt`.

  Expected: three files with tier lines and a `machine=` line, and soak `RESULT`.

- [ ] **Step 5: Add PERFORMANCE.md §R11 "Baseline (before Foundations)".** Quote the tier lines verbatim and the machine line, and label the phone rows "emulated (412×823, ×4 CPU)".

- [ ] **Step 6: Commit** `perf: tier bench, soak, long-run CI steps and the round-11 baseline`.

### Task 3: Renderer split, pixel-identical

**Files:**
- Create: `src/rendering/layers/types.ts`, `src/rendering/layers/{ground,cityDetail,overlay,animated,actors,traffic,fx,marks,screen}.ts`
- Modify: `src/rendering/renderer.ts` (frame loop only; target ≤ 350 lines)
- Create: `tools/render-shots.mjs`; Output: `docs/data/round11/perf/shots-before/*.png` (git-ignored), `docs/data/round11/perf/shots-compare.txt`
- Test: `tests/rendering/boundary.test.ts`

**Interfaces:**
- Produces:
  - `interface View { cam: Camera; tilePx: number; tier: Tier; vis: [number, number, number, number]; dt: number; t: number; reduceMotion: boolean; dpr: number }`;
  - `interface Layer { draw(ctx: CanvasRenderingContext2D, view: View): void; invalidate?(chunk: number): void }`.

  `type Tier = 'far' | 'mid' | 'close'` lives in `layers/types.ts` and is re-exported by Task 4's `tiers.ts`.

  `Renderer` keeps every public member it has today: `frame`, `resize`, `setSim`, `personAt`, `thumbnail`, `reduceMotion`, `showLabels`, `highlight` and the flash API.

- [ ] **Step 1: Write `render-shots.mjs`.** It opens a fixed world:
  - seed `shots`, era 7, map Medium;
  - wait for year ≥ 30 at Fast, then pause;
  - stop motion with `reduceMotion` on.

  At five zooms (`data-tile-px` ≈ 2, 8, 23, 40, 96) centred on the first nation's capital, it saves canvas PNGs to a named directory and prints `zoom=<z> sha256=<hash>`.

  Capture the before set: `node tools/render-shots.mjs before`.

- [ ] **Step 2: Write the failing boundary test** `'rendering never imports stateful sim APIs'`.
  - For every `.ts` file under `src/rendering/`, imports from `../sim/*` or `../../sim/*` are `import type`, or named imports limited to `{ CHUNK, pollutionLook }`.
  - Imports from `core/rng` are limited to `{ hash3 }`.
  - The test must pass on today's code. Prove it bites by temporarily adding `import { Rng } from '../core/rng'` to a layer file: red. Then remove it.

- [ ] **Step 3: Move the draw code into the layers.** Each `draw*` method moves verbatim into the layer that owns it. `renderer.frame` calls them in this exact order, matching renderer.ts:138–192 today:
  1. ground;
  2. cityDetail (alpha);
  3. overlay + trade routes;
  4. animated tiles;
  5. city details (smoke, flags);
  6. ambient, herds, bands (with today's tilePx and reduceMotion conditions);
  7. traffic, agents, armies, monsters, weather (far: armies only);
  8. fx, sick towns, selection, tool brush, hover hand;
  9. screen space: aurora, labels, flash.

  `setData` keys and values are unchanged.

- [ ] **Step 4: Compare.** `node tools/render-shots.mjs after`, then compare hashes. Expected: all five `sha256` values equal to before (write `shots-compare.txt`).

  Then run the full vitest suite, e2e in Chromium and WebKit, and a11y. Expected: same counts as the start commit.

- [ ] **Step 5: Commit** `refactor(render): split renderer.ts into layers, pixel-identical (5 zoom shots equal)`.

### Task 4: Tiers with hysteresis, the timed fade and `data-unpainted`

**Files:**
- Create: `src/rendering/tiers.ts`
- Modify: `src/rendering/renderer.ts`, `src/rendering/layers/ground.ts`, `src/rendering/layers/cityDetail.ts`
- Test: `tests/rendering/tiers.test.ts`; e2e: `tests/e2e/run-e2e.mjs` (a new check, "tiers do not flicker")

**Interfaces:**
- Produces:
  - `export const FAR_ENTER = 2.4, FAR_LEAVE = 2.8, CLOSE_ENTER = 22, CLOSE_LEAVE = 18, FADE_MS = 150;`
  - `export function nextTier(prev: Tier, tilePx: number): Tier`;
  - `export function stepFade(alpha: number, target: 0 | 1, dtMs: number, reduceMotion: boolean): number` (linear, reaching the target in `FADE_MS`; instant when reduceMotion);
  - hooks `data-tier` (`far|mid|close`) and `data-unpainted` (integer).

- [ ] **Step 1: Write the failing tests:**
  - `'mid→far only below 2.4, far→mid only above 2.8'`;
  - `'mid→close at 22, close→mid below 18'`;
  - `'sweeping 1→100→1 in 0.1 steps changes tier exactly 4 times'`;
  - `'wobbling ±0.3 around 2.6 and 20 never changes tier after the first crossing'` (start in mid at 2.6; start in close at 20);
  - `'a jump from far straight to close works'`: `nextTier('far', 40)` is `'close'`;
  - `'stepFade reaches 1 after 150 ms and is instant under reduce motion'`.

- [ ] **Step 2: Run the tests (they fail), then implement.**
  - The renderer keeps `tier` and `closeAlpha`. `far` replaces `tilePx < 2.6`.
  - The close detail draws when `closeAlpha > 0`, and `closeUp` is `tier === 'close'`.
  - `detailAlpha` remains exported for its existing tests, but the renderer no longer uses it.
  - **`unpainted` rule:** for each visible chunk rectangle, count it when neither the overview (far), nor a cached terrain chunk, nor the overview patch fallback (`renderer.ts:262`) drew. Publish the count each frame.

- [ ] **Step 3: Add the e2e check.**
  - Zoom to `data-tile-px` ≈ 20, then send 10 alternating small wheel steps (about ±0.3 px each).
  - Collect `data-tier` after each step. Expected: at most 1 change.
  - Do the same at about 2.6.
  - Then pan for 5 s at close zoom and assert `data-unpainted` stayed 0 at every 250 ms sample.

- [ ] **Step 4: Run the unit tests, tsc, e2e in Chromium and WebKit, and a11y.** All pass. The Task 3 shots at zoom 2, 8, 40 and 96 are still equal. Zoom 23 may differ (it sat in the old fade band); record that.

- [ ] **Step 5: Commit** `feat(render): three tiers with hysteresis, timed close fade, data-tier and data-unpainted`.

### Task 5: Style bible and palette ramps

**Files:**
- Create: `docs/design/STYLE-BIBLE.md`
- Modify: `src/rendering/art/palette.ts` (add `RAMPS`, `ERA_ACCENTS`, `TINTS`)
- Test: `tests/rendering/palette.test.ts` (extend)

**Interfaces:**
- Produces:
  - `export const RAMPS: Readonly<Record<Material, readonly string[]>>`, where `Material = 'grass'|'dryGrass'|'sand'|'stone'|'rock'|'snow'|'timber'|'thatch'|'terracotta'|'slate'|'brick'|'concrete'|'glass'|'waterDeep'|'waterShallow'|'foam'|'ice'|'soil'|'ash'|'alien'|'crystal'|'corrupt'`;
  - each ramp holds 4–6 `#rrggbb` values, index 0 darkest;
  - `export function shade(m: Material, i: number): [number, number, number]`;
  - `export const ERA_ACCENTS: readonly (readonly string[])[]` (one set per era index 0–13);
  - `export const TINTS = { night: [r,g,b,a], dawn: …, dusk: …, winter: …, autumn: … }`.

- [ ] **Step 1: Write the failing tests:**
  - `'every ramp has 4–6 shades, darkest first'`: relative luminance strictly increases along each ramp.
  - `'ramp outline shade is never pure black'`: `RAMPS[m][0] !== '#000000'`.
  - `'effects keys are not terrain ramp colours'`: no colour used by `fx.*` sprites equals any `RAMPS.grass` or `RAMPS.dryGrass` shade (the aurora lesson).
  - `'ERA_ACCENTS covers eras 0–13'`.

- [ ] **Step 2: Run the tests (they fail), then fill the values.**
  - Ramps derive from existing palette letters where a material already exists (grass, sand, stone, timber), so mid-tier colours don't jump.
  - Write STYLE-BIBLE.md from spec §6: light, shadows per tier, ramps table with swatches as hex, outlines, readability rules, per-tier content, licence rule.

- [ ] **Step 3: Run the tests (they pass) and tsc.**

- [ ] **Step 4: Commit** `feat(art): style bible and material ramps, era accents and tints`.

### Task 6: Terrain and water painters with the tile cache

**Files:**
- Create: `src/rendering/painters/index.ts`, `src/rendering/painters/terrain.ts`, `src/rendering/painters/water.ts`, `src/rendering/painters/edges.ts`
- Modify: `tools/contact-sheet.ts` (`--painters` writes `docs/images/sprites/painters.png`)
- Test: `tests/rendering/painters.test.ts`

**Interfaces:**
- Consumes: `RAMPS`, `shade` (Task 5); `hash3`; `T`, `TERRAIN_COUNT`, `isWaterTerrain` (`src/world/terrain.ts`); `RgbaImage` (`src/rendering/art/raster.ts`).
- Produces:
  - `export const CLOSE_PX = 32; export const VARIANTS = 4;`
  - `export type Group = 'water'|'sand'|'open'|'wood'|'rock'|'ice';`
  - `export function groupOf(t: TerrainId): Group`, with these groups:
    - water = DEEP, OCEAN, SHALLOW, LAKE;
    - sand = BEACH, DESERT;
    - open = GRASS, STEPPE, SAVANNA, TUNDRA, ASH, ALIEN, ALIEN_GRASS;
    - wood = FOREST, TAIGA, JUNGLE, SWAMP;
    - rock = HILLS, MOUNTAIN, VOLCANIC, CRYSTAL, CORRUPT;
    - ice = SNOW, GLACIER;
  - `export function edgeMask(terrain: Uint8Array, w: number, h: number, x: number, y: number): number`, 8 bits in the order N, NE, E, SE, S, SW, W, NW. A bit is set when that neighbour's group differs. Off-map neighbours count as the same group;
  - `export function paintTile(t: TerrainId, mask: number, variant: number, river: number): RgbaImage` (32×32, pure);
  - `export class PainterCache { constructor(cap = 1024); get(t, mask, variant, river): RgbaImage; size(): number }` (LRU).

  The `river` argument is quantised to 0–3 from `TileMap.river`.

- [ ] **Step 1: Write the failing tests:**
  - `'every terrain id has a painter'`: for each `t` in 0..TERRAIN_COUNT−1, `paintTile(t, 0, 0, 0)` returns 32×32 and is not a single flat colour (more than 3 distinct colours).
  - `'pure and deterministic'`: two calls give byte-equal data.
  - `'variant changes pixels, terrain colours stay in ramp'`: every pixel of `paintTile(T.GRASS, 0, v, 0)` is a shade from RAMPS.grass, RAMPS.soil or RAMPS.dryGrass (alpha 255).
  - `'edge mask: a coast tile with water to the east has bit E set'`.
  - `'masked edge draws the neighbour transition'`: the east 4-px column of `paintTile(T.GRASS, E_BIT, 0, 0)` differs from the mask-0 version.
  - `'water tiles carry foam only where land touches'`.
  - `'river > 0 draws water through land tiles'`.
  - `'cache: cap 1024 evicts least recently used'`.
  - `'512 mixed tiles paint in under 200 ms in node'`: a performance smoke test, the bound being a machine limit.

- [ ] **Step 2: Run the tests (they fail), then implement.**
  - Painters fill from ramp shades with `hash3` noise per pixel cluster.
  - Each group has a texture motif: grass tufts; sand ripples; tree crowns with a down-right shadow for wood; rock facets lit top-left; snow sparkle; water bands with foam.
  - Edges blend 4–6 px toward the neighbour group's ramp, with a 1-px darker seam on cliffs and rock.

- [ ] **Step 3: Run the tests (they pass); then `npm run sprites:sheet -- --painters` writes the painter sheet** (every terrain × masks 0, N, E, S, W, all) **and tsc.**

- [ ] **Step 4: Commit** `feat(art): 32-px terrain and water painters with edge masks and an LRU tile cache`.

### Task 7: CloseLayer: 32 px for everything

**Files:**
- Create: `src/rendering/closeLayer.ts` (generalizes `CityLayer`; `cityLayer.ts` keeps `composeBlock`/block drawing and exports used by the CloseLayer)
- Modify: `src/rendering/layers/cityDetail.ts` → rename to `layers/close.ts`; `src/rendering/renderer.ts`
- Test: `tests/rendering/closeLayer.test.ts`; e2e checks

**Interfaces:**
- Consumes: `PainterCache`, `paintTile`, `edgeMask` (Task 6); `nextTier` (Task 4); today's `CityLayer` chunking (`DCHUNK = 8`, `DETAIL = 4`, `DPAD = 64`, `CAP = 48`, `refresh(wanted, budget)`, `markMapChunk`, `invalidateAll`, `yearlyCheck`).
- Produces:
  - `class CloseLayer { static readonly CAP = 48; refresh(wanted: number[], budget: number): void; get(k: number): HTMLCanvasElement | null; markMapChunk(k: number): void; invalidateAll(): void; bakeMs: FrameStats }`;
  - the hook `data-bake-p95`;
  - chunk bake order: painter tiles, then nature sprites (vegetation at ×4 placeholder scale, anchored bottom-centre), then city blocks for district tiles.

- [ ] **Step 1: Write the failing node tests,** with the canvas-free parts extracted into pure helpers:
  - `'chunkPlan lists painter, nature, city entries for every tile of a chunk'`: `planChunk(sim, k)` returns 64 tile entries, and district tiles have `city: true`.
  - `'setSim/invalidateAll empties the cache'` (Review Focus 2).
  - `'markMapChunk(k) invalidates the 4 detail chunks of map chunk k'` (Review Focus 3).
  - `'a changed terrain tile changes that chunk's plan signature'`.

- [ ] **Step 2: Run the tests (they fail), then implement `CloseLayer`.**
  - The bake budget is 2 chunks per frame (1 at quality Low, Task 10), nearest first.
  - Time each bake into `bakeMs`.
  - A chunk that is not ready is skipped, so the mid terrain under it shows (it stays counted as painted).
  - Nature: the existing `veg.*` sprites drawn at scale 4 are placeholders, replaced in sub-project 2.

- [ ] **Step 3: Add the e2e checks:**
  - at close zoom over countryside, `data-cityChunks` > 0 and a canvas sample at screen centre is not equal to the mid-tier colour of that tile;
  - resize the viewport from 1280×800 to 800×1280 at close zoom, then sample `data-unpainted` for 2 s: stays 0 (Review Focus 1);
  - Load a second save during close zoom: `data-unpainted` stays 0, and no chunk from the old world is drawn (the canvas hash differs from before the load) (Review Focus 2);
  - use the volcano power at close zoom: within 1 s the chunk's centre pixel changes (Review Focus 3).

- [ ] **Step 4: Run the tests, tsc, e2e in Chromium and WebKit, and a11y. Then `node benchmarks/tier-bench.mjs desktop` and `phone`; record `bake p95`.** The spec budget is bake ≤ 4 ms on desktop and ≤ 12 ms on the emulated phone. Record the result even when it misses.

- [ ] **Step 5: Commit** `feat(render): CloseLayer bakes terrain, water, nature and cities at 32 px per tile`.

### Task 8: Mid and far redraw, and city silhouettes

**Files:**
- Modify: `src/rendering/art/terrain.ts` (8-px tiles recoloured to ramp shades), `src/rendering/pixelCache.ts` (overview colour per terrain = mid shade of its ramp), `src/rendering/layers/marks.ts` (silhouettes)
- Create: `src/rendering/silhouette.ts`
- Test: `tests/rendering/silhouette.test.ts`, `tests/rendering/pixelCache.test.ts` (update expectations)

**Interfaces:**
- Consumes: `RAMPS`, `groupOf` (Tasks 5 and 6).
- Produces:
  - `export function silhouetteBand(pop: number): 0 | 1 | 2 | 3 | 4`, with thresholds < 100, < 1,000, < 10,000, < 100,000, else 4;
  - `export function silhouetteRects(band: number, era: number): { x: number; y: number; w: number; h: number }[]` (pure, screen px, 6–18 px wide by band; taller blocks from era ≥ 9).

- [ ] **Step 1: Write the failing tests:**
  - silhouette band thresholds;
  - rects widen with band;
  - era ≥ 9 is taller than era 3 at the same band;
  - `'overview colour of each terrain is a shade of its ramp'`;
  - pixelCache dirty-repaint byte-equality still holds with the new colours.

- [ ] **Step 2: Implement.** At the far tier, each settlement draws its silhouette in screen space (crisp, nation colour body, darkest-ramp outline). Mid-tier terrain letters map to ramp shades. Building sprites are unchanged.

- [ ] **Step 3: Run the tests, tsc and e2e; save the before/after 2× captures** with `tools/render-shots.mjs after-mid` and the Task 3 `before` set.
- [ ] **Step 3b: Contact sheets per tier.** `npm run sprites:sheet -- --tier far|mid|close` writes `docs/images/sprites/tier-<t>.png`:
  - far = overview swatches and silhouettes;
  - mid = 8-px terrain and buildings;
  - close = the painter sheet and placeholder nature.

  Then run the design-skills:design-critique skill on the captures and sheets against STYLE-BIBLE.md. Fix every "must" finding in this task. Record the rest in DESIGN-REVIEW §R11 for sub-project 2.

- [ ] **Step 4: Commit** `feat(art): mid and far tiers on the style-bible ramps, city silhouettes at far zoom`.

### Task 9: PNG export, overrides and the asset licence test

**Files:**
- Create: `tools/export-sheets.ts`, `src/rendering/overrides.ts`, `tests/assets/manifest.test.ts`, `tests/rendering/overrides.test.ts`
- Modify: `package.json` (`sprites:export`; `build` runs it before `vite build`), `.gitignore` (`public/sprites/*`, except `public/sprites/overrides/`), `src/rendering/atlas.ts`, `docs/ASSETS.md`
- Create: `public/sprites/overrides/manifest.json` (generated at build: `{ "overrides": [] }` when empty)

**Interfaces:**
- Produces:
  - `export interface OverrideEntry { id: string; file: string; w: number; h: number; frames: number }`;
  - `export function acceptOverride(entry: OverrideEntry, code: { w: number; h: number; frames: number } | undefined): { ok: true } | { ok: false; reason: 'unknown-id' | 'size' | 'frames' }`;
  - `Atlas.applyOverrides(manifestUrl = 'sprites/overrides/manifest.json'): Promise<number>` resolves to the count applied. A failure to fetch or decode logs one `console.warn` and keeps the code sprite.

- [ ] **Step 1: Write the failing tests:**
  - `'acceptOverride rejects wrong size, wrong frame count and unknown id'`;
  - `'every image file is generated, an app icon, or listed in ASSETS.md with source, author and CC0'`: walk `public/` and `src/` for `.png|.webp|.gif|.jpg`, ignore `public/sprites/*.png` (generated), allow `public/icon-*.png`, and require each other path to appear in the ASSETS.md "Imported assets" table with a `CC0` licence cell. Prove the test bites: add a stray `public/test.png`, red; remove it.
  - `'a missing or corrupt override keeps the code sprite'` (Review Focus 4): call `applyOverrides` with a fetch stub that rejects, and one that returns bytes that won't decode. Count 0, `has(id)` still true.

- [ ] **Step 2: Implement.**
  - `export-sheets.ts` uses `rasterizeSprite` and writes one PNG per family plus `index.json` (`{ id, frame, x, y, w, h }[]`) to `public/sprites/`, with a node PNG encoder from `tools/` (the contact-sheet tool already writes PNG; reuse it).
  - It also writes the overrides manifest from the files in `public/sprites/overrides/`.
  - `Atlas` calls `applyOverrides` once after construction; the Game awaits it before the first frame, with a 2-s timeout.

- [ ] **Step 3: Update ASSETS.md:**
  - pipeline (code art → export → overrides);
  - the CC0 rule verbatim from the spec;
  - an empty "Imported assets" table (columns: file, source URL, author, licence, changes made);
  - the rule "nothing from WorldBox, Pokémon or any other specific game".

- [ ] **Step 4: Run the tests, `npm run build` (sheets generated, git status clean), tsc, then commit** `feat(art): PNG sheet export, size-checked overrides and the CC0 asset manifest test`.

### Task 10: Quality setting and the Auto guard

**Files:**
- Create: `src/rendering/quality.ts`
- Modify: `src/ui/screens/SettingsScreen.tsx` (`Prefs.quality: 'auto' | 'high' | 'low'`, a labelled `<select>` "Graphics quality"), `src/ui/game/Game.tsx`, `src/rendering/renderer.ts` and the layers (actor and effect halving at low; bake budget 1)
- Test: `tests/rendering/quality.test.ts`, `tests/ui/prefs.test.ts`

**Interfaces:**
- Consumes: `FrameStats` (Task 1).
- Produces:
  - `export const BUDGET_MS = { phone: 33, desktop: 16.7 }`;
  - `export function deviceClass(coarse: boolean): 'phone' | 'desktop'`;
  - `export class QualityGuard { constructor(budgetMs: number); level: 'high' | 'low'; tick(nowMs: number, p95: number): 'high' | 'low' }`. Drop to low after p95 > budget for 5 000 ms continuously; rise to high after p95 < 0.7 × budget for 30 000 ms continuously;
  - the hook `data-quality` (`high|low`) and the prefs field `quality`.

- [ ] **Step 1: Write the failing tests:**
  - `'drops after 5 s over budget, not before'`;
  - `'rises only after 30 s under 70 %'`;
  - `'a 4.9 s spike then recovery does not drop'`;
  - `'alternating over/under each second never changes level'` (at most 0 changes over 60 s);
  - `'after a hidden-tab gap the guard does not drop'` (Review Focus 5): feed `tick` with the `FrameStats` p95 after a 5 000 ms frame is pushed; the gap is ignored, so the level stays high;
  - `'quality pref sanitizes to auto'`: `sanitizePrefs({ quality: 'ultra' }).quality` is `'auto'`;
  - `'deviceClass(true) is phone'`.

- [ ] **Step 2: Implement.**
  - Auto uses `QualityGuard` with `BUDGET_MS[deviceClass(matchMedia('(pointer: coarse)').matches)]`. High and Low force the level.
  - Low draws every second ambient walker, herd animal and traffic vehicle (by `hash3(id) & 1`, so the choice is stable, not flickering), skips `drawAmbient` smoke, and uses a bake budget of 1.
  - The readout shows the level.

- [ ] **Step 3: Run the tests, tsc, e2e and a11y** (the new select has a label; axe passes).

- [ ] **Step 4: Commit** `feat(perf): Graphics quality setting with an Auto guard (pointer:coarse budget)`.

### Task 11: Re-measure, escalation ruling, full gate and docs

**Files:**
- Output: `docs/data/round11/perf/after-{desktop,phone}.txt`, `after-soak30.txt`, `after-soak120.txt`, `state-hash-{before,after}.txt`
- Modify: `docs/PERFORMANCE.md`, `docs/ARCHITECTURE.md`, `docs/VALIDATION.md`, `docs/STATUS.md`, `docs/GUIDE.md` (via `node tools/guide-facts.mjs`), `CLAUDE.md` (current plan)

- [ ] **Step 1: Determinism.** Run `npx tsx scripts/state-hash.ts 120` at the start commit (in a temp worktree, `cmd /c rmdir` its junction before removal) and at HEAD. Expected: identical files.

- [ ] **Step 2: Measure on the dev machine, alone:** the tier bench (desktop and phone), the 30-minute soak and the 2-hour Fast soak.

- [x] **Step 3: Escalation ruling.** Measured (8be694f): emulated phone close presented p95 133.3 / 150.0 ms, work p95 93.7 / 132.5 ms, bake p95 28.2 / 19.9 ms. Bake is about 20 % of work, so an OffscreenCanvas bake worker cannot reach 33 ms. **Owner decision 2026-12-09:** no worker; add Task 12 (cut per-frame draw work), then do Steps 4–6 below with Task 12's numbers.

- [ ] **Step 4: Full gate,** quoting the output:
  - `npx tsc --noEmit`;
  - `npm test` (full);
  - `npm run build`;
  - e2e in Chromium and WebKit;
  - `npm run a11y`;
  - `node tools/viewports.mjs`.

- [ ] **Step 5: Docs.**
  - PERFORMANCE §R11: before and after tables, emulated labels and machine.
  - ARCHITECTURE: layer list, draw order, tiers, CloseLayer, painters, overrides.
  - VALIDATION §R11 Part 2.1: every acceptance item from the spec with its evidence file.
  - STATUS rows.
  - Regenerate the GUIDE facts.
  - CLAUDE.md: sub-project 1 done, sub-project 2 next.

- [ ] **Step 6: Commit and push round11** (`docs: Foundations verified (budget, soaks, hashes, gate)`). Do not merge to main without the owner.

### Task 12: Cut per-frame draw work (owner decision 2026-12-09)

Runs before Task 11 Steps 4–6. Measure first, then cut the largest passes. Bounded: at most the top three passes are worked on, then re-measure and report what was measured, met or not.

**Files:**
- Modify: `src/rendering/frameStats.ts` (add `PassTimes`), `src/rendering/renderer.ts` (time each pass, publish `data-pass-ms`)
- Modify: the layer modules the breakdown names (`src/rendering/layers/*.ts`, `src/rendering/closeLayer.ts`)
- Modify: `benchmarks/tier-bench.mjs` (print the per-pass p95 per tier)
- Output: `docs/data/round11/perf/t12-breakdown-{desktop-gpu,phone}.txt` (before), `t12-after-{desktop-gpu,phone}-r{1,2}.txt` (after), with a short README in `docs/data/round11/perf/t12/`
- Test: `tests/rendering/frameStats.test.ts`, plus a test per cut that pins its behaviour

**Interfaces:**
- Consumes: `FrameStats` and `GAP_MS` (Task 1); the pass calls at `renderer.ts:155-181`; `Quality` and `lowSkips` (Task 10).
- Produces: `class PassTimes { begin(name: string): void; end(name: string): void; p95s(): Record<string, number>; reset(): void }`, one `FrameStats` per pass name, sharing the frame's gap rule (a frame dropped by `GAP_MS` drops its pass samples too). Hook `data-pass-ms`: JSON object pass→p95 ms, one decimal, published once per second with the other frame hooks. New hook, so no existing hook changes name or meaning.

- [ ] **Step 1: Failing tests for `PassTimes`:** p95 per name over pushed samples; `reset()` empties; samples from a gap frame are discarded. Run `npx vitest run tests/rendering/frameStats.test.ts`, expected FAIL (PassTimes not exported).
- [ ] **Step 2: Implement `PassTimes`, time every pass in `renderer.ts`** (ground, closeTier.draw, overlay, animated, closeTier.drawDetails, walkers, traffic, agents, armies, monsters, weather, fx, marks, screen) with `performance.now()`; publish `data-pass-ms`. Tests pass; `state-hash 120` unchanged.
- [ ] **Step 3: Breakdown.** `tier-bench.mjs` prints per-pass p95 for each tier. Run it alone (desktop `--gpu`, phone), save the before files. Rank passes by phone-close p95, then desktop-mid p95. Commit the instrumentation and the breakdown.
- [ ] **Step 4: Cut the top three passes,** one commit each, highest first. Allowed techniques, chosen by what the breakdown shows: cull off-screen items before any draw call; batch (one path or `fillRect` run per colour, no per-item `save`/`restore` or style churn); cache a pass's static output in an offscreen canvas keyed on what changes it (camera, visible chunks, sim tick for animated parts); Low thins or skips more (Low-only changes may change pixels; record them). Every Auto/High change keeps still-frame pixels identical (`tools/render-shots.mjs` hashes before = after, Task 3 method) and `state-hash 120` byte-identical. Each cut gets a test that pins it (for example, a cull test: items outside the view produce no draw calls on a recording context).
- [ ] **Step 5: Re-measure** alone: tier bench desktop `--gpu` and phone, two runs each, plus `--close-floor`. Targets: emulated phone close p95 ≤ 33 ms; desktop mid p95 ≤ 16.7 ms. Quote the numbers against the before files whether met or missed; do not cut further passes in this task.
- [ ] **Step 6: Commit** (`perf: cut per-frame draw work (Task 12), measured`) and record the result in the ledger.


### Task 13: Off-world colony growth cap and off-world label (owner decision 2026-12-09)

Runs after Task 12, before Task 11 Steps 4–6. A pre-existing sim bug found by the 2-hour soak: `src/future/space.ts:76` compounds `col.pop *= 1 + growth` (about 3–4.5 % a year) with no limit, although the module header promises "growth limited by closed-loop habitats and supply". Headless evidence (seed `soakprobe`, era 10, 256², 10 civs): settled population flat at about 26M; colony population 0.02M at year 220 and 287M at year 480 (92 % of all people); 15 landless civs (independent colonies) shown as wandering bands. This task is the one sim change in this plan.

**Files:**
- Modify: `src/config/balance.ts` (new `[S]` coefficients), `src/future/space.ts` (logistic growth), `docs/PARAMETERS.md` (regenerate: `node tools/param-registry.mjs`)
- Modify: `src/sim/peoples.ts` (`offworldBody`; count off-world civs as nations), `src/ui/panels/CivListPanel.tsx`, `src/ui/panels/Inspector.tsx` (labels)
- Test: `tests/future/space.test.ts` (create), `tests/ui/peoples.test.ts`
- Output: `docs/data/round11/colony-cap/` (before and after probe runs, README)

**Interfaces:**
- Produces: `BALANCE.colonyCap: Record<Colony['body'], number>` with `Orbit 20_000, Moon 50_000, Mars 500_000, Belt 200_000, Outer 100_000` ([S], one doc comment naming the module header's habitat-and-supply limit); `BALANCE.colonySupplyCapBonus = 1` ([S]: the cap is multiplied by `1 + colonySupplyCapBonus × civ.caps.orbitalIndustry`).
- Growth becomes logistic: `col.pop += col.pop × growth × (1 − col.pop / cap)`, with `growth` unchanged and `record(..., 'births', …)` recording the same increment. A colony above its cap (from an old save) shrinks toward it through the same formula, recorded as negative births or deaths per the ledger's existing convention.
- `offworldBody(w: WorldState, civ: Civ): Colony['body'] | null`: the body of the civ's most populous colony when the civ is alive, has no settlements and owns at least one colony; otherwise null.
- `countPeoples`: a civ for which `offworldBody` is non-null counts as a nation, not a tribe (update the module comment: a nation needs a settlement on the map or an off-world colony).
- Labels: the Nations list line for such a civ reads `<people> people · off-world (<body>) · <era>`; the inspector subtitle reads `Off-world nation · <era>` in place of the government label `Wandering band`.

- [ ] **Step 1: Failing tests.**
  - `space.test.ts`: a colony of 500 grown 400 years under `spaceYearly` stays ≤ its cap × (1 + bonus × orbitalIndustry) and ends within 5 % of it; one year from 500 people grows by about `growth` (logistic factor ≈ 1); a colony at 3× its cap shrinks.
  - `peoples.test.ts`: a landless civ owning a Mars colony counts as a nation and `offworldBody` returns 'Mars'; a landless civ with no colony is still a tribe.
  Run `npx vitest run tests/future/space.test.ts tests/ui/peoples.test.ts`, expected FAIL.
- [ ] **Step 2: Implement** the coefficients, logistic growth, `offworldBody`, the count and the labels. Regenerate PARAMETERS. Focused tests pass.
- [ ] **Step 3: Determinism and evidence.** Run `npx tsx scripts/state-hash.ts 120` and compare with `docs/data/round11/perf/state-hash-after.txt`. Identical is expected if no colony forms within 120 years; if it differs, record why. Rerun the headless probe (`.superpowers/sdd/2026-12-05-round11-foundations/colony-probe.ts`, copied to a scratch path under `scripts/` and not committed) for 480 years at seed `soakprobe`. Save before (`colony-probe-soakprobe-480.txt`) and after into `docs/data/round11/colony-cap/`, with a README quoting colony population and landless-civ counts at years 300, 400 and 480.
- [ ] **Step 4: Full suite, `npx tsc --noEmit`, build; commit** (`fix(space): logistic colony growth toward a habitat cap; off-world nations labelled and counted`).
