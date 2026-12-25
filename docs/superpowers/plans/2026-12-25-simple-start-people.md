# Simple Start, New People, Hand of Light: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (the owner chose inline work: "Build it all, then show me"). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A start screen, people, hand and settings that are simple, moving and beautiful, where every choice on screen provably does something, and every world can reach the far future.

**Architecture:** People and the hand are drawn by code from a small skeleton into ordinary `SpriteDef`s, made on first use by the atlas from an id that spells out the look (`p.fa213.3.basket`), so Canvas, WebGL and the UI all use them unchanged. Movement is a pure function of time and person id. The New World screen edits a small `Options` object that one function turns into the existing `WorldConfig`; the simulation is not touched except for the wider technology rule in new worlds.

**Tech Stack:** TypeScript, Vite 8.4.6, Preact, Canvas2D and WebGL2, Vitest, Playwright, axe-core. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-25-simple-start-people-design.md`

## Global Constraints

- State hash of default worlds unchanged: `ec2e2b93fd325e74 / ee21b716b2bfd58c / c280a99f60ec9182` (`scripts/state-hash.ts`). `defaultSettings()` and `defaultLaws()` keep their values; the starts and scenarios set the wider future. (Held up to Task 9. Task 10's repair of coups changed histories on purpose: ENGINE_VERSION 0.6.0, `151d3d85676a8053 / e976b5b839b3bed5 / 58463d432e2f92ec`.)
- Rendering and UI never draw from `sim.rng` and never write to the world.
- People at most 13 x 17 px with the tool; one house pixel per pixel at the closest zoom. Belt or sash = nation colour (team keys T/U/V).
- WCAG 2.2 AA; touch targets 44 px; Reduce motion shows one still; screen readers hear what a tap placed.
- Style bible §11: nothing copied from another game, own work, CC0, no other game named in new code.
- Audit rules (spec §7) are fixed; they are not edited to make a run pass. At least 10 of 12 worlds.
- Saved worlds keep the rules they were made with.
- Commit few pictures. Nothing goes live before the owner's yes.

## Review Focus

1. A tap on water, five times fast: one message, the choices stay usable (Task 6).
2. Rolling worlds quickly, or leaving the screen while a map is being made: the last roll wins, no error, Create builds the map on the picture (Task 8).
3. A tribe on a small island or beside a river: nobody stands in the water, nobody shares a spot (Task 3).
4. A saved world from before this change: opens, draws its people, keeps its own technology rule (Tasks 2 and 7).
5. Placed people who die, settle or merge into another tribe while the hand animation still plays: no crash, no ghost (Task 5).

---

### Task 1: People drawn from parts

**Files:** Create `src/rendering/art/people.ts`; modify `src/rendering/art/raster.ts` (palette value `#rrggbbaa`), `src/rendering/atlas.ts` (make on first use); test `tests/rendering/people.test.ts`; tool `tools/people-sheet.ts` (contact sheet).

**Produces:**
- `type Body = { sex: 'f' | 'm'; age: 'child' | 'young' | 'adult' | 'elder'; skin: 0-4 (4 = steel, a robot); hair: 0-4; style: 0-3; kin: 'human' | 'sylvan' | 'delver' | 'grakk' }`
- `type Outfit = '0'..'7' | 'ruler' | 'leader' | 'priest' | 'miner' | 'smith' | 'scholar' | 'scientist' | 'builder' | 'warrior' | 'legion' | 'musket' | 'soldier' | 'guard' | 'general'`
- `type Tool = '' | 'spear' | 'hoe' | 'basket' | 'cane' | 'book' | 'hammer' | 'bag' | 'tablet' | 'pick' | 'staff' | 'sword' | 'musket' | 'rifle'`
- `personId(b: Body, outfit: Outfit, tool?: Tool): string`, `personDef(id: string): SpriteDef | undefined` (13 x 17, anchor 6, 15, `FRAMES` strips)
- `FRAME = { walk: [0, 1, 2, 3], stand: 4, blink: 5, rest: 6, work: [7, 8], fall: 9, land: 10 }`

- [x] Failing tests: every body x outfit x tool gives rows of 13 x 17 and 11 frames; no drawn pixel outside, at least 40 pixels, outline closed; walk frames 0 and 2 mirror the legs and all four differ; woman and man of one outfit differ; a child is at least 4 px shorter than an adult; blink differs from stand in the eyes only; work frames differ in the tool; every outfit but `guard`/`scientist` shows at least 3 team-coloured pixels; bad ids give `undefined`; the same id gives equal rows twice.
- [x] Implement by porting `.superpowers/sketch/people.ts` to a pose table. Run the tests.
- [x] Atlas: `has(id)` and `get(id, team)` make `p.*` ids on first use and keep them; test in `tests/rendering/people.test.ts` with the fake canvas used by `atlasEra.test.ts`. Measure the time per new look and write it down.
- [x] Look at the contact sheet at 6x; correct the drawing until each frame reads. Commit.

### Task 2: Who looks like what; the old drawings go

**Files:** Create `src/rendering/looks.ts`; modify `src/rendering/closeup.ts`, `src/rendering/layers/{actors,traffic}.ts`, `src/rendering/art/{select,index}.ts`, `src/sim/conceptFx.ts:102`, `src/ui/panels/Inspector.tsx:195,222`, `tools/contact-sheet.ts`; delete `src/rendering/art/{units,characters}.ts`; test `tests/rendering/looks.test.ts`, adjust `closeup`, `sprites`, `eraTheme`, `midRamp` tests.

**Produces:**
- `personLook(p: Person, year: number, tier: number, landTier: number, farming: boolean, emp?: readonly number[]): string`
- `crowdLook(seed: number, cultureId: number, tier: number, landTier: number, farming: boolean, emp: readonly number[], kin?): string`
- `soldierLook(landTier: number, seed: number, cultureId: number, kin?): string`, `agentLook(kind: AgentKind, seed, cultureId, tier, kin?): string`, `porterLook(...)`

- [x] Failing tests: a woman is drawn as a woman; the same person has the same skin, hair and style at 5, 20, 40 and 70 (grey at 65+); of 400 people of one culture at least 60 % share its main skin tone and at least 3 tones appear; before farming no look has a hoe and at least one basket and one spear appear; ruler, general, prophet and scholar roles get their outfit; a town that only farms shows farmers and townsfolk only; soldiers follow the land tier; robots appear only at tier 7; each fantasy people has its own kin.
- [x] Implement, replace every use, delete the two old sheets and the unused athlete field. `npx tsc --noEmit` and the rendering tests pass.
- [x] Contact sheet of the eight ages with work and rank. Commit.

### Task 3: People move

**Files:** Create `src/rendering/stroll.ts`; modify `src/rendering/layers/actors.ts`, `src/rendering/layers/util.ts` (`personScaleOf`); test `tests/rendering/stroll.test.ts`.

**Produces:**
- `campSpot(n: number): { x: number; y: number }`: own cell of member n in a sunflower ring, in tiles, minimum distance 0.42
- `stroll(id: number, t: number, still: boolean): { dx: number; dy: number; flip: boolean; frame: number }`: inside the own cell (radius at most 0.16)
- `streetPace(h: number, t: number): { along: number; walking: boolean; rest: number }`: walks, stops, goes on; `along` never jumps
- `personScaleOf(v: View): number`

- [x] Failing tests: 28 members, any time: every pair at least 0.1 tile apart; positions move by at most 0.4 tile a second and never jump; every member both walks and stands within 20 s; work frames only for people with a tool; `still` gives one fixed picture; `streetPace` is continuous and stops at least once in 20 s; camp members of a band on a one-tile island all stand on land; drawing order is by y.
- [x] Implement; actors collect figures, sort by y, then draw. Band members up to 24 up close. Tapping still finds the right person.
- [x] Film strip of a tribe and a street from the real game. Commit.

### Task 4: The hand of light

> Replaced on 2026-12-24: the owner rejected this hand. Built instead: a simple chunky hand of our own in five colours (`f65ff91`).

**Files:** Rewrite `src/rendering/art/hand.ts`; modify `src/rendering/handPose.ts`, `src/rendering/layers/fx.ts`, `src/rendering/layers/screen.ts` or wherever `drawHoverHand` lives; tests `hand`, `handPose`, `hoverHand`.

**Produces:** `HAND_SPRITES`: `fx.hand.open|carry|point|palm` with 8 breathing frames each, `fx.hand.opening` with 6 blended frames, `fx.hand` (closed, open: the still pictures); each 40 x 40 with a see-through glow; `HAND_FPS = 6`.

- [x] Failing tests: five separate finger tips in the open pose (five runs in the outer ring); breathing frames differ and frame 0 follows frame 7 closely (at most 15 % of pixels change); opening frames grow in width; the arm fades to nothing at the top; no solid pixel under the tile centre (existing anchor tests keep their meaning); Reduce motion shows frame 0.
- [x] Implement from `.superpowers/sketch/hand.ts`; the brush, tap and grab uses keep their timing. Contact sheet, tests, commit.

### Task 5: The hand lets go of the people you placed

**Files:** `src/sim/context.ts` (`VisualFx.people?: number[]`), `src/sim/conceptFx.ts` (`emitFx` passes them on), `src/powers/powers.ts`, `src/population/bands.ts` (`placePerson` returns `personId`), `src/rendering/layers/{fx,actors}.ts`, `src/rendering/art/effects.ts` (`fx.spark`); tests `tests/rendering/drop.test.ts`.

**Produces:** `dropPhase(p: number, n: number): { shown: boolean; lift: number; frame: number }`: progress of the effect and the member's place in the line give height above the ground and frame.

- [x] Failing tests: the effect of `spawn_human` carries exactly the ids of the new people; before the hand opens none of them is drawn on the ground; `lift` falls from the hand to 0 and stays 0; land frame once, right after; a person who died or left their band during the effect is skipped; joining a town (cohort) carries no ids and still plays; Reduce motion: people stand at once, one still hand; the state hash is the same with and without drawing.
- [x] Implement (effect 1.6 s, up to 24 fall one after another), sparks and dust at each landing. Film strip. Commit.

### Task 6: Placing panel

**Files:** `src/ui/game/{founders.ts,Dock.tsx,Game.tsx}`, `src/ui/styles.css`, `src/powers/powers.ts`; tests `tests/ui/founderPicker.test.ts`, e2e founders block, a11y block.

**Produces:** `rollPerson(rng: Rng): PersonChoice` in `src/population/bands.ts` (fair coin; ages young 45 %, adult 35 %, child 12 %, elder 8 %), `type Placing = 'one' | 'tribe'`, `pushToast(list, text, warn, now): Toast[]` (one at a time; the same warning while shown only renews its time).

- [x] Failing tests: 4,000 rolls: women 47 to 53 %, each age within 3 points; the same seed and taps give the same people; `pushToast` rules; the panel shows two buttons with pictures of moving people, nothing about sex or age; the screen-reader line names who was placed ("A young woman joined the tribe").
- [x] Implement; the message sits above the panel at every width from 320 px. Pictures at phone size. Commit.

### Task 7: The whole future in every start

**Files:** `src/config/laws.ts`, `src/scenarios/scenarios.ts`, `src/ui/screens/NewWorldScreen.tsx`; tests `tests/config/future.test.ts`.

- [x] Failing tests: for each start, start era 1 to 10 and scenario, `techPermitted` is true for every technology; a saved world with 'plausible' still refuses the speculative ones; `defaultSettings()` unchanged; the state hash equal.
- [x] Implement `fullFuture(c)`; remove the choice. Commit.

### Task 8: New World screen

**Files:** Create `src/config/options.ts`, `src/ui/screens/WorldPreview.tsx`, `src/rendering/preview.ts`; rewrite `src/ui/screens/NewWorldScreen.tsx`; split `src/ui/worldFactory.ts` (`generateMap(cfg)`, `createWorldAsync(cfg, gen?)`); `src/ui/{App.tsx,styles.css}`; update every tool and test that names an old control (`benchmarks/lib/session.mjs`, `tests/e2e/*.mjs`, `tools/*.mjs`); tests `tests/config/options.test.ts`, `tests/ui/newWorld.test.ts`.

**Produces:**
- `interface Options { size, land, mountains, climate, rain, peoples, conflict, disasters, progress, collapse, fantasy, alien, name, seed, start, era }` with three-step values `-1 | 0 | 1` (climate: ice age, temperate, hot; peoples: few, some, many)
- `OPTIONS: { key, label, steps: [string, string, string], line }[]` (one list for screen, audit and docs), `visibleOptions(start): key[]`, `toConfig(o: Options): WorldConfig`, `rollWorld(o): Options` (new seed and name only)
- `drawPreview(gen, size): HTMLCanvasElement`

- [x] Failing tests: `toConfig` of the default options for each start equals today's config of that start apart from the wider future; middle steps change nothing; each end step moves its named field; Realistic has no progress, fantasy or alien; Observer no fantasy or alien; collapse at Prehistoric moves the era to 3; unknown stored values fall back; the last roll wins when two maps arrive in the wrong order; Create passes the shown map on and gives the same world as creating from the config alone.
- [x] Implement screen and scenario cards (goals listed), rolling picture, walking person at the time slider. "Are you sure?" stays.
- [x] Phone (375, 440 px) and desktop pictures; e2e and a11y updated and green on both browsers. Commit.

### Task 9: Settings and world laws

**Files:** `src/ui/screens/SettingsScreen.tsx`, `src/ui/panels/LawsPanel.tsx`, `src/config/laws.ts` (`LAW_LINES`), `src/ui/styles.css`; tests `tests/ui/prefs.test.ts`, `tests/ui/laws.test.ts`.

- [x] Failing tests: settings shows the five everyday choices first and four in a closed "Advanced"; every law has a line of at most 70 letters; no control writes to `BALANCE`.
- [x] Implement, pictures, commit.

### Task 10: Every preset proves itself

**Files:** Create `scripts/preset-audit.ts` (`PART=i/n`, resumable), `docs/data/round11/presets/`; repairs where the rules fail.

- [x] Write the metric and direction of every option, law, land shape, start promise and scenario goal in a table inside the script **before the first run**; commit it.
- [x] Run 12 worlds per end in parallel parts. Repair or remove every failure, once each with its cause; rerun; record both runs.
- [x] Measure how many worlds reach eras 11 to 15 and when (12 worlds each for the three starts). Commit results.

### Task 11: Dry grass meets green grass

**Files:** `src/rendering/closeLayer.ts` or the ground painter at fault; test `tests/rendering/boundary.test.ts`.

- [x] Failing test: along a steppe/meadow border no straight run longer than 12 house pixels. Find the cause first, fix, picture before and after, commit.

### Task 12: Gate, documents, pictures for the owner

- [x] `tsc`, four unit shards, build, e2e and a11y on Chromium and WebKit, viewports, GL difference at most 0.5 %, state hash, frame time close and mid against the live build.
- [x] VALIDATION, STATUS, STYLE-BIBLE, ARCHITECTURE, OWNER-REQUESTS, GUIDE facts, CHANGELOG, CLAUDE.md, HANDOFF.
- [ ] Read the whole diff once as a reviewer. Send pictures of the real game and ask before going live.
