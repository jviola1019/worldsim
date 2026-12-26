# Disasters, Northern Lights and Late Eras Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every disaster is painted at its true size on the land it hits, does what a real one does, and is named; tornadoes exist; the five late eras each have their own city look.

**Architecture:** A new `src/rendering/disasters/` paints each running disaster into its own small canvas (pure painters, table noise, a stage with a time budget) and the effects layer draws it. The simulation keeps deciding what happens; `conceptFx.ts` keeps deciding what shows. Late-era looks are sprite bands and colour groups chosen from the owner's era at drawing time only.

**Tech Stack:** TypeScript, Canvas2D and WebGL2, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-25-disasters-late-eras-design.md` (approved by the owner 2026-12-25: "Yes, build it all"). Execution: native, in the session, no subagents.

## Global Constraints

- Painters are pure: place, time and land in, one packed colour out. They never write the world or read `sim.rng`.
- Colours only from the master palette (`art/palette.ts`). Own drawings, CC0. No other game is named in new code.
- At most 8 pictures a second per disaster, at most 2 pictures per frame; a picture takes at most 4 ms on this computer (median).
- Reduce motion: one still picture per disaster. Label contrast at least 4.5:1.
- ENGINE_VERSION `0.7.0`; SAVE_VERSION unchanged; new BALANCE numbers carry an `[E]/[S]/[C]/[T]` class (`node tools/param-registry.mjs`).
- The other natural disasters keep their present rates; the tornado strikes as often as each of them.
- Drawing never changes the simulation: the state hash moves only in tasks 5 and 6.
- Vitest runs from `C:\Users\jviol\Downloads\worldsim` (uppercase C:). Tests first. One commit per task or part.

## Review Focus

- A disaster at the map's edge or corner: the picture is cut at the edge, nothing throws, no colour outside the map.
- An old save (0.6.0) with flood marks or a running drought opens, and its marks drain.
- Many disasters at once (a nuclear exchange with 10 blasts): the frame budget holds, every blast is still drawn.
- A world whose land shape has no cold band, no river or no coast: no crash, no endless search, powers answer with a message.
- Reduce motion switched on while a disaster plays: it becomes a still at once.

## File Structure

| File | Role |
|---|---|
| `src/rendering/disasters/noise.ts` | 256 x 256 tileable noise tables, dither, hash |
| `src/rendering/disasters/painters.ts` | ground and sky painters: flood, tsunami, drought, quake, storm, rain, blizzard, hurricane, tornado |
| `src/rendering/disasters/blasts.ts` | impact, airburst, eruption, nuclear blast, gamma burst |
| `src/rendering/disasters/aurora.ts` | the curtains over the cold bands |
| `src/rendering/disasters/stage.ts` | land view, canvases, frame budget, drawing; `DISASTER_ART` registry |
| `src/rendering/layers/fx.ts`, `screen.ts` | call the stage; draw the labels; old aurora code removed |
| `src/world/floods.ts` | which tiles flood or are reached by a wave; draining |
| `src/world/environment.ts`, `catastrophes.ts` | corrected rules, natural sites, tornado |
| `src/rendering/art/close_future.ts` | late-era homes, shops and offices (close) |
| `src/rendering/art/buildings_future.ts` | their medium-zoom drawings |
| `src/rendering/art/eraTheme.ts`, `cityBlocks.ts` | five late groups; which buildings are shown renewed |

---

### Task 1: The painter stage, with the flood

**Files:** Create `src/rendering/disasters/noise.ts`, `painters.ts`, `stage.ts`; modify `src/rendering/layers/fx.ts`, `src/sim/context.ts` (FxSpec/VisualFx), `src/sim/conceptFx.ts`; test `tests/rendering/disasterStage.test.ts`.

**Interfaces (produces):**
```ts
// noise.ts
export function smooth(x: number, y: number): number;            // 0..1, one table read, period 256
export function dither(x: number, y: number): number;            // Bayer 4x4, 0..1
export function hash01(x: number, y: number, s?: number): number;
// painters.ts
export interface Land { water(tx: number, ty: number): boolean; high(tx: number, ty: number): boolean; built(tx: number, ty: number): boolean; struck(tx: number, ty: number): boolean; shore(x: number, y: number): number }
export interface Scene { cx: number; cy: number; r: number; p: number; t: number; path?: readonly number[] }
export type Painter = (x: number, y: number, s: Scene, land: Land) => number; // packed ABGR, 0 = nothing
export interface DisasterArt { paint: Painter; reach: { side: number; up: number; down: number }; still: number; tall?: true }
// stage.ts
export const DISASTER_ART: Readonly<Record<string, DisasterArt>>; // keys 'dis.flood', ...
export const PICTURES_PER_SECOND = 8, PICTURES_PER_FRAME = 2, MAX_CELLS = 60000;
export function windowOf(art: DisasterArt, s: Scene, map: { w: number; h: number }, tilePx: number): { x0: number; y0: number; w: number; h: number; cell: number };
export function paintWindow(art: DisasterArt, s: Scene, land: Land, win: ReturnType<typeof windowOf>, out: Uint32Array): void;
export class DisasterStage { begin(): void; draw(ctx: CanvasRenderingContext2D, view: View, f: VisualFx): Rect | null }
```
`FxSpec` and `VisualFx` gain `label?: string`, `path?: number[]`, `tiles?: ReadonlySet<number>` (the struck tiles).

- [x] Write failing tests: a flood picture has no colour on water, hill or unstruck tiles; the same scene gives the same bytes twice; a scene in a map corner stays inside the map; `windowOf` never exceeds `MAX_CELLS` for radius 14; ten disasters in one frame paint 2 pictures and all ten are drawn within 5 frames; Reduce motion paints once and never again.
- [x] Run them, see them fail. Implement. Run `disasterStage`, `fxLayout`, `disasterFx`: pass.
- [x] Measure: `benchmarks/disaster-paint.mjs` prints the median ms per picture for every key at radius 3, 5, 10; at most 4 ms.
- [x] Commit.

### Task 2: All the painters

**Files:** `painters.ts`, `blasts.ts`; `conceptFx.ts` (kinds become `dis.*`, one spec per strike, no chains); delete the replaced sprites in `art/effects.ts`, `art/effects_disaster.ts` and their entries in `fxLayout.ts`, `fxMotion.ts`; tests `disasterStage.test.ts`, `disasterFx.test.ts`, `conceptFx.test.ts`.

Keys: `dis.flood`, `dis.tsunami`, `dis.drought`, `dis.quake`, `dis.eruption`, `dis.storm`, `dis.rain`, `dis.blizzard`, `dis.hurricane`, `dis.tornado`, `dis.impact`, `dis.airburst`, `dis.nuke`, `dis.gamma`, `dis.warm`, `dis.cool`.

- [x] Failing tests: every `kind` in the power, event, state and disaster tables is a sprite or a `DISASTER_ART` key; every `DISASTER_ART` key is used; each art paints something at its still moment and at 10, 50 and 90 % (the gamma burst at 10 and 50 %); an impact of radius 14 is at least 3 times as wide as one of radius 4; every colour used is in the palette; the event coverage test also reads types chosen by a condition (`x ? 'a' : 'b'`), so `great_eruption` and `supervolcano` must have entries; `impact`, `great_eruption`, `supervolcano` and the `asteroid` and `supervolcano` powers draw only the disaster's own picture.
- [x] Implement from the approved trials with these repairs: storm = 3 to 5 separate clouds; drought cracks thin and pale, edges faded, never cut at a town tile; flood and wave without stripes on building tiles; eruption jet flickering, not straight; impact smoke shaded.
- [x] Look at every picture on a real map at far, medium and close zoom and on the phone size (`tools/fx-capture.mjs`); fix what is wrong. Commit.

### Task 3: Northern lights

**Files:** create `disasters/aurora.ts`; modify `layers/fx.ts`, `layers/screen.ts`, `renderer.ts`, `gl/*` (remove `drawAuroraGL`, `glAurora`, `setAdditive` if unused), `benchmarks/gl-diff.mjs`; test `tests/rendering/aurora.test.ts`.

**Produces:** `coldBands(m: TileMap): [number, number][]` (rows, from the mean row temperature, at least 8 rows each, none on a map without rows below 5 C); `auroraPicture(x, y, t, strength): number`; `strength` 1 for a solar storm, 1.6 and redder for a superflare.

- [x] Failing tests: bands of a default map lie in its coldest quarter; a warm map has none; the curtain is mostly green, pink only at the hem, violet only above 60 % of its height; Reduce motion gives one still.
- [x] Implement; delete the old band, the sprite `fx.aurora` and its tests; `gl-diff` compares the new drawing. Pictures at phone size. Commit.

### Task 4: Name labels

**Files:** `conceptFx.ts` (labels), `layers/screen.ts`; test `tests/rendering/disasterLabel.test.ts`.

**Produces:** `disasterLabels(fx: readonly VisualFx[], cam, inset): { text: string; x: number; y: number }[]` (at most 3, newest first, one per name and place, 4 s each).

Words: Earthquake, Eruption, Great eruption, Supervolcano, Flood, Tsunami, Storm, Hurricane, Blizzard, Tornado, Meteor, Airburst, Asteroid, Drought, Lightning, Wildfire, Plague, Nuclear blast, Solar storm, Superflare, Gamma-ray burst.

- [x] Failing tests: a placed disaster's label stands above its centre and inside the view; one off the screen has none; a solar storm's stands under the top bar; the fourth label is dropped; contrast of text on its plate at least 4.5.
- [x] Implement, e2e check that a cast flood shows "Flood" (`data-dislabel` on the canvas), pictures, commit.

### Task 5: Floods, tsunamis and draining

**Files:** create `src/world/floods.ts`; modify `environment.ts`, `powers/powers.ts`, `config/balance.ts`, `config/constants` (ENGINE_VERSION); tests `tests/world/floods.test.ts`.

**Produces:**
```ts
export function floodTiles(m: TileMap, x: number, y: number, r: number): Set<number>;   // land, not hills or mountains, no higher than the water's level
export function waveTiles(m: TileMap, x: number, y: number, r: number): Set<number>;    // low land joined to the sea within reach; empty without sea
export function floodSite(sim: Sim): number;                                            // a river tile in a wet cell, or -1
export function drainFloods(sim: Sim): void;                                            // monthly
```
- [x] Failing tests: no flooded tile is a hill, a mountain, water, or above the bank height; an inland tsunami floods nothing and the power answers "Tap the sea or a coast"; a flood on a peak answers "This ground is too high to flood"; a town with no wet tile loses nobody, one with half its land wet loses half as much as one fully wet; 200 world-years with a wet river region have floods within 50 % of the earthquake rate; flood marks are gone 12 months later; a 0.6.0 save opens.
- [x] Implement; set `floodBankHeight`, `waveHeight`, `waveReach` from measurements over the grown worlds; `param-registry`. New state hash recorded. Commit.

### Task 6: Tornadoes

**Files:** `environment.ts` (rule, natural site), `powers/powers.ts` (`dis_tornado`, after the storm), `powers/powerSet.ts`, `art/icons.ts` (`ico.tornado`), `conceptFx.ts`; tests `tests/world/tornado.test.ts`.

**Produces:** `tornadoPath(sim: Sim, x: number, y: number, length: number): number[]` (6 to 10 joined tiles, towards the pole and east, stops at sea and mountains); `isTornadoSite(m, i)` (flat land, 5 to 24 C, not hills or mountains).

- [x] Failing tests: the path is joined, on land, 3 tiles or longer on an open plain; only path tiles lose buildings and trees; deaths only in towns on the path; a year's rates of the other four natural disasters are unchanged within noise (chance per month `0.012 * 5 / 4`, five kinds); the power is offered wherever the storm power is; the picture's funnel is on the path at every moment.
- [x] Implement, pictures, commit.

### Task 6b: Every disaster does something, and the news tells it at reading speed (owner, 2026-12-25)

Owner: "make sure all the disasters actually complete something (damages, etc.) ... Make sure posting and news is available and not too fast."

**Files:** `environment.ts`, `catastrophes.ts`, `media/media.ts`, the news strip and feed in `src/ui/`; tests `tests/world/disasterHarm.test.ts`, `tests/history/newsStrip.test.ts`, `tests/media/feed.test.ts`; measuring with `scripts/feed-rate.ts`.

- [x] Failing tests: each of the disaster powers and natural catastrophes, cast on or beside a town, changes the world against a twin without it (people, buildings, trees, food, power, health: the harm that fits the disaster) and says so in an event with its toll; a disaster that kills or destroys in a nation with a press is followed by a post about it.
- [x] Measure how fast news items and posts replace each other at each game speed; no item is replaced before it can be read (at least 3 words a second plus one second; the newest disaster is never dropped).
- [x] Implement what is missing, pictures of the feed and the strip on a phone, commit.

Built: every disaster is told with its toll (`(189 dead, 3 buildings lost)`), the natural ones too; a drought sent by a god holds for 18 months; floods and tsunamis break buildings; blizzards kill less (0.03, was 0.08); world-wide catastrophes are told by every nation, the most advanced first. A message and the strip stay as long as they take to read; an open feed takes in new posts only at its top and every 10 s at most, otherwise they wait behind a button. The owner asked whether the feed still fits its age: it does (eight looks), and each medium now has its own pixel icon.

### Task 7: Drought shows while it lasts, and small sprite repairs

**Files:** `layers/fx.ts` (dry regions), `disasters/painters.ts`, `art/effects.ts` (`fx.fire`, `fx.fire_big`, `fx.emp`, `fx.firework`), tests `tests/rendering/drought.test.ts`.

**Produces:** `dryRegions(climate, threshold): { cell: number; strength: number }[]`; threshold `BALANCE`-free constant in the renderer (`DRY_SHOWN = -0.6`), 4 strength steps, one cached picture per region and step.

- [x] Failing tests: a cast drought shows for the months its cells stay below the threshold and not after; no picture on water, towns or fields being worked; a still scene costs no new pictures.
- [x] Implement, look, commit.

### Task 8: Five late-era looks

**Files:** `art/eraTheme.ts` (groups `digital`, `near`, `advanced`, `space`, `beyond`), `cityBlocks.ts` (`lotBand`, `shownTier`), create `art/close_future.ts`, `art/buildings_future.ts`, modify `terrainLayer.ts`, `art/select.ts`, `closeArt.ts`, `dressing.ts`; tests `tests/rendering/lateEras.test.ts`, `eraTheme.test.ts`, `atlasEra.test.ts`, `closeArt.test.ts`.

**Produces:** `lateBand(era: number): 'e' | 'f' | 'g' | 'h' | 'i' | null` (11 to 15); `renewed(era: number, h: number): boolean` with old shares 0.35, 0.25, 0.15, 0.05, 0; lot ids `lot.<house|rowhouse|apartment|tower|shop|office>.<e..i>.<v>.<front|back>`; map ids `bld.<TYPE>.late<e..i>`.

- [x] Failing tests: the five capitals of the grown worlds differ pairwise in at least 20 % of their home pixels and in average colour by at least 12 (sRGB steps); no red brick or terracotta colour in a renewed home; every new sprite passes `lintCloseSprite` and the contrast rule; the share of old homes matches; eras 1 to 10 are drawn byte for byte as before; the simulation's `bldFlags` are untouched.
- [x] Draw per era: 2 houses, 1 terrace, 1 block of flats, 1 tower, 1 shop, 1 office, front and back, and the medium-zoom forms of home, terrace, flats, tower, shop and office. Contact sheet and five capitals looked at; commit.

### Task 9: Animals, mountains, sea, smoke, the "Modern" era

**Files:** `layers/util.ts`, `layers/actors.ts` (`animalScaleOf` = `personScaleOf`), `terrainLayer.ts` + `art/terrain.ts` (peaks), `painters/terrain.ts` or `terrainLayer.ts` (overview sea colour), `layers/animated.ts` + `art/effects.ts` (`fx.wisp`), `technology/techData.ts` (`ERA_NAMES[9] = 'Modern'`); tests beside each.

- [x] Failing tests: a cow's drawn height is at most 0.6 of a house's at every close zoom and at medium zoom; no two neighbouring peaks in a 20 x 20 range share size and offset, and edge peaks are lower than inner ones on average; a peak on a chunk edge is drawn whole; the overview colour of each water kind is within 6 (sRGB steps) of the mean of its painted tile; the wisp is lighter than the factory roof and at most 4 px wide; no shown text says "Early Modern".
- [x] Implement, pictures at far, medium and close zoom, commit each part.

### Task 10: Proof, documents, gate

- [x] Grow three worlds again from the first tribes (`grow:unfold-1..3`) and one start world per era; the eras in order, the last one reached; list natural disasters per 1,000 years: every kind at least once.
- [x] `scripts/events-audit.ts empty` and `era10`, `scripts/preset-audit.ts`, balance runs at eras 1 and 7 against 0.6.0; record results, good or bad.
- [x] Full gate: `tsc`, unit suite, build, e2e and a11y in Chromium and WebKit, `gl-diff`, viewports, frame times with a hurricane at medium zoom (at most 1 ms above today's).
- [x] VALIDATION, STATUS, CLAUDE.md, OWNER-REQUESTS, STYLE-BIBLE (painters), GUIDE facts, one contact sheet for disasters and one for the late eras.
- [ ] Show the owner; ask before anything goes live.
