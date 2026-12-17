# Style Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the world bright, round, lively and era-themed: a brighter palette, a nature kit, and per-era material and street themes.

**Architecture:** There are three layers, in the spec's order.
1. A central palette retune (`palette.ts`), which recolours all art.
2. A pure nature scatter, baked into the cached close chunks and mid terrain.
3. Era groups that key atlas recolour variants and city-block dressing.

Everything is render only and comes from tile data and hashes, never `sim.rng`.

**Tech Stack:** TypeScript, Vitest, Canvas2D plus the WebGL2 hybrid renderer, Playwright for shots and benches.

**Spec:** `docs/superpowers/specs/2026-12-16-style-pass-design.md` (approved by the owner 2026-12-16)

**Starts after:** art Task 11 and `docs/superpowers/plans/2026-12-16-varied-city-blocks.md` are complete. The "before" shots come from that state.

## Global Constraints

- Render only. The state hash must stay acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6 (`npx tsx scripts/state-hash.ts`). No `sim.rng` in any render path.
- Nothing from WorldBox, Pokémon or any other game: no sprites, palettes, layouts or names, and their art is not a reference (STYLE-BIBLE §11). All art is own-work, CC0, and drawn in code.
- Outline rule (STYLE-BIBLE §6): the outline is the darkest shade of its material ramp. Each ramp's darkest shade must have at least 3:1 contrast against that ramp's lightest shade.
- Settlement edge (far-tier halo) contrast stays at least 3:1 (`tests/rendering/silhouette.test.ts:87-88`). UI stays WCAG 2.2 AA (`npm run a11y`).
- Era source: the owning nation's `Civ.era` (`src/sim/types.ts:511`), mapped to one of 8 era groups. Unowned land is `wild`.
- Frame time: N = 3 ms. Each task's tier-bench A/B is interleaved, n ≥ 3, on the default WebGL renderer. A measured cost above 3 ms is a regression. gl-diff checks Canvas against WebGL. Emulation is not a phone test.
- Reviews: the owner's single gate comes after Task 1 (palette) and Task 1b slice 1 (shaded housing), shown together. All later slices and tasks send their shots and continue.
- Hand shading (owner decision 2026-12-16): every sprite is hand-shaded with light from the top left, see-through cast shadows whose length grows with height (`castShadowLen`), and contact bands. No blur and no gradients.
- Never overwrite earlier evidence files. Run vitest from PowerShell with an uppercase `C:\` cwd.

## Review Focus

1. **Nation colours on the new ground.** A purple, green or blue nation's flags and roofs must stay distinct from the brighter grass, water and sand. Test in Task 1.
2. **Night, fire and damage on the brighter palette.** Night still reads as night; fire and worn or cracked roofs stay visible. Night-tint test and a fire/damage shot in Task 1.
3. **A nation changes era group mid-game.** Its cached chunks and atlas variants refresh within one bake, with no stale mix. Test in Task 3.
4. **Detail on top of things.** Nature detail never lands on a building lot, street, quay or unit tile. Test in Task 2.
5. **Many nations and eras on screen.** The atlas variant cache stays bounded at 8 groups per sprite and colour, and does not grow without limit. Test in Task 3.

---

### Task 1: Layer 1, a brighter palette (owner gate)

**Files:**
- Modify: `src/rendering/art/palette.ts` (`PALETTE`, `RAMPS`, `TINTS`; look-alike terrain ramps updated together); `docs/design/STYLE-BIBLE.md` §3 (new hex values; mid-tier rule kept) and §6 (the 3:1 outline test)
- Test: `tests/rendering/palette.test.ts`, `tests/rendering/midRamp.test.ts`, `tests/rendering/silhouette.test.ts`
- Data: `docs/images/art/style/palette/`, `docs/data/round11/art/style/palette/`

**Interfaces:**
- Produces: the retuned `RAMPS`, `PALETTE` and `TINTS`, with the same keys and the same `Material` names. Nothing renamed.

- [ ] **Step 1: Write failing tests.**
  - `brighter`: the mean HSL lightness of the `grass`, `waterShallow`, `sand`, `terracotta` and `stone` ramps each rises by at least 0.04 over the pinned old values (fixture), and saturation of `grass` and `waterShallow` rises by at least 0.05.
  - `outline contrast`: for every ramp, contrast(darkest, lightest) ≥ 3.
  - `nation distance`: for each colour in `CIV_COLORS`, the CIEDE2000 ΔE to the mid shade of `grass`, `sand`, `snow` and `ocean` is ≥ 15.
  - `night`: the night tint applied to grass mid lowers its luminance by at least 35 %.
  - Replace the frozen `fx.*` sha256 table with the new baseline. This is a re-baseline (spec call 2), recorded in the commit message.
- [ ] **Step 2: Run; expect FAIL** on `brighter` (and on `nation distance` or `outline contrast`, if they fail today, which you must report).
- [ ] **Step 3: Retune the palette.** Keep the look-alike rule: each look-alike ramp's mid shade equals its terrain colour, so change both together.
- [ ] **Step 4: Gate.**
  - Run tsc, the full vitest suite (rerun any known long-test timeout alone and quote both), the build, the state hash and `npm run a11y`.
  - Take before and after shots of one grown save at close and mid zoom, in early, middle and late eras, including night, fire and a damaged town. Also make an fx before/after sheet.
  - Run the tier-bench A/B and gl-diff.
- [ ] **Step 5: Commit** `style(palette): brighter, cheerful palette (layer 1)`. Do not send it yet: the owner's layer-1 gate comes after Task 1b slice 1 (housing), so the palette and a shaded sample are shown together. **Stop there and wait for the owner's OK before slices 1b-2 to 1b-4 and Task 2.**

### Task 1b: Layer 1b, hand shading (four slices: housing; civic, commerce and new buildings; industry; terrain and vegetation)

Run it as four sub-tasks (1b-1 … 1b-4), one per slice. Each has its own implementer and review.

**Files:**
- Modify: `src/rendering/art/palette.ts` (add a see-through shadow key `SHADOW_SOFT_KEY` and keep `SHADOW_KEY` only if it is still used); `src/rendering/art/raster.ts` (if alpha keys need support); `src/rendering/art/closeArt.ts` (shadow lint rule); one art file per slice: `close_housing.ts` and `city_lots.ts` / `close_civic.ts` / `close_industry.ts` / `terrain.ts` and `vegetation.ts`; `docs/design/STYLE-BIBLE.md` §2
- Test: `tests/rendering/closeArt.test.ts`, `tests/rendering/palette.test.ts`, `tests/rendering/sprites.test.ts`

**Interfaces:**
- Produces:
  - `SHADOW_SOFT_KEY: string`, a palette key whose colour has alpha (rgba);
  - `castShadowLen(heightPx: number): number`, which returns 2 for a sprite at most 12 px tall, 6 for a sprite at least 40 px tall, linear in between, rounded;
  - an updated `lintCloseSprite` shadow rule: the cast shadow uses `SHADOW_SOFT_KEY`, falls down and right, and is `castShadowLen(bodyHeight)` ± 1 px long.

- [ ] **Step 1 (first slice only): write failing tests.**
  - `castShadowLen` values at 8, 12, 26, 40 and 60 px.
  - `SHADOW_SOFT_KEY` rasterises with 0 < alpha < 1.
  - Lint: a sprite with a shadow of the wrong length or with the old hard key fails.
  - For every sprite in the slice, a shading check:
    - at least one pixel one ramp step lighter than the face mid shade on a top-left facing edge;
    - at least one pixel one step darker on a bottom-right facing edge;
    - a contact band: at least 50 % of the bottom body row uses the darkest two ramp steps.
- [ ] **Step 2: Run; expect FAIL** for the slice's sprites.
- [ ] **Step 3: Shade every sprite in the slice by hand.** Add lit faces, shaded faces, ridge and eave highlights, recesses under eaves, in doorways and in window reveals, the contact band, and the see-through cast shadow by height. Trees get round shadows. Terrain gets slope shading, cliff and shore lines, and the water band under shores (slice 4).
- [ ] **Step 4: Gate.**
  - Run closeArt, tsc, the full vitest suite (rerun known timeouts alone), the build and the state hash.
  - Make 3x and 6x before/after sheets of the slice, and grown-save before/after shots.
  - Run gl-diff.
  - Run the tier-bench A/B, n ≥ 3.
- [ ] **Step 5: Commit** `style(shade): hand shading, <slice> (layer 1b)`. Slice 1 is shown to the owner with the Task 1 palette at the layer-1 gate; later slices send their sheets and continue.

### Task 2: Layer 2, era groups and the nature kit

**Files:**
- Create: `src/rendering/art/eraTheme.ts` (era groups), `src/rendering/art/nature.ts` (sprites), `src/rendering/natureScatter.ts` (pure scatter)
- Modify: `src/rendering/art/index.ts` (register `nature`); `src/rendering/closeLayer.ts` (`natureOf` and the bake signature); `src/rendering/terrainLayer.ts` (the mid tier's standing things, pass 3)
- Test: `tests/rendering/eraTheme.test.ts`, `tests/rendering/natureScatter.test.ts`, `tests/rendering/closeLayer.test.ts`

**Interfaces:**
- Produces:
  - `type EraGroup = 'wild' | 'farmland' | 'classical' | 'medieval' | 'industrial' | 'modern' | 'digital' | 'future'`
  - `ERA_GROUPS: readonly EraGroup[]`
  - `eraGroupOf(era: number): EraGroup` maps eras 1 → wild; 2–3 → farmland; 4 → classical; 5–6 → medieval; 7–8 → industrial; 9–10 → modern; 11–12 → digital; 13–15 → future; 0 → wild.
  - `tileEraGroup(sim: Sim, i: number): EraGroup` gives the owner's group, or `wild` when the tile is unowned.
  - `interface Decor { id: string; x: number; y: number }` holds px offsets inside a 32 × 32 close tile.
  - `natureScatter(biome: number, fertility: number, group: EraGroup, nearTown: boolean, h: number, blocked: (x: number, y: number) => boolean): Decor[]`
  - Nature sprite ids: `nat.<kind>.<variant>`, where kind is one of tree_broad, tree_conifer, tree_palm, tree_jungle, tree_dead, tree_snow, bush, rock, flowers, tallgrass, reeds, pond, mushroom, cactus, orchard, hedgerow, field, avenue_tree, planter, crystal.

- [ ] **Step 1: Write failing tests.**
  - `eraGroupOf` gives the mapping above for every era from 0 to 15.
  - `tileEraGroup` returns `wild` for unowned tiles.
  - `natureScatter`:
    - is deterministic for the same inputs;
    - returns no `Decor` where `blocked` is true, nor on lots, streets, quays or water;
    - returns at least 3 decor items on a fertile grassland tile and 0 on deep water;
    - for `nearTown`, `farmland` gives orchard, hedgerow or field ids, `modern` gives avenue_tree or planter, `future` gives crystal, and `wild` gives none of those.
  - Every `nat.*` sprite passes the close lint, outline included.
  - The close chunk bake signature changes when a tile's `EraGroup` changes.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement.** Draw round, outlined, own-work sprites, hand-shaded to the Task 1b rules (lit and shaded faces, contact band, see-through cast shadow by height, round tree shadows). Scatter by tile hash and biome, with density from fertility and moisture. Bake into close chunks; at mid zoom use the larger kinds only. No per-frame drawing.
- [ ] **Step 4: Gate**, as in Task 1 (no a11y change is expected; still run it). Take shots in wild, farmland, medieval, modern and future areas.
- [ ] **Step 5: Commit** `style(nature): round nature kit and era nature (layer 2)`. Send the shots and continue.

### Task 3: Layer 3a, era material swaps

**Files:**
- Modify: `src/rendering/art/eraTheme.ts` (swap table); `src/rendering/atlas.ts` (`get` and `draw` gain an optional `group?: EraGroup`, and the cache key includes it); building draw call sites in `src/rendering/cityLayer.ts`, `src/rendering/closeLayer.ts` and the mid building painter (pass `tileEraGroup`)
- Test: `tests/rendering/eraTheme.test.ts`, `tests/rendering/glAtlas.test.ts` or a new `tests/rendering/atlasEra.test.ts`

**Interfaces:**
- Consumes: `EraGroup`, `tileEraGroup` (Task 2).
- Produces:
  - `ERA_SWAPS: Readonly<Record<EraGroup, Partial<Record<string, string>>>>` maps palette key to hex, applied when the sprite is rasterised.
  - `Atlas.get(id, teamColor?, muted?, group?)`.

- [ ] **Step 1: Write failing tests.**
  - Every group swaps at least the roof, wall and trim keys its theme names in the spec's era table.
  - No group swaps an outline key (`outlineKeys()`) or a team key (T, U, V).
  - `wild` and `future` give different rasters for the same building sprite.
  - The atlas cache stays bounded: get the same id for 8 groups × 3 colours, then repeat; the map size equals the distinct count (≤ 24).
  - A nation that changes group gets the new group's raster on the next bake.
  - The swapped colours still pass the outline-contrast rule.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement.** Swap through the palette passed to `rasterize`. Apply it at mid and close zoom (spec call 5).
- [ ] **Step 4: Gate**, as in Task 1, plus a sheet of every building at each of the 8 groups (`tools/contact-sheet.ts`).
- [ ] **Step 5: Commit** `style(era): per-era material swaps (layer 3a)`. Send the sheet and shots, and continue.

### Task 4: Layer 3b, street dressing and rounder roofs

**Files:**
- Modify: `src/rendering/cityBlocks.ts` (`BlockContext.group?: EraGroup`; `composeBlock` adds dressing `Feature`s); `src/rendering/cityLayer.ts` (`drawPlan` paints them); `src/rendering/art/nature.ts` or a new `src/rendering/art/dressing.ts` (sprites); `close_*.ts` only for the types that stay boxy
- Test: `tests/rendering/cityBlocks.test.ts`, `tests/rendering/closeArt.test.ts`

**Interfaces:**
- Consumes: `EraGroup` (Task 2); the varied block plans (varied city blocks plan).
- Produces: dressing kinds `fence | lamp | sign | paving | planter | banner` on `Feature`, with ids `dress.<kind>.<group>`.

- [ ] **Step 1: Write failing tests.**
  - Each group yields its dressing kinds in at least 50 % of blocks, over 200 hashes: wild has none; farmland has fences; classical has paving; medieval has banners and paving; industrial has lamps; modern has lamps, signs and planters; digital has signs and planters; future has planters.
  - Dressing never overlaps a lot, and never covers more than 30 % of a street's length.
  - The street share and continuity tests from the varied-blocks plan still pass.
- [ ] **Step 2: Run; expect FAIL.**
- [ ] **Step 3: Implement the dressing.** Then judge every building type at sheet scale under its group swap. For each type that still reads as a plain box, round its roof or eaves in its `close_*.ts` painter (closeArt lint stays green). List those types in the report.
- [ ] **Step 4: Gate**, as in Task 1.
  - Update the STYLE-BIBLE with an §4 era-groups table and the §9 dressing.
  - Add a VALIDATION section with every task's numbers.
  - Update STATUS.
- [ ] **Step 5: Commit** `style(era): street dressing and rounder roofs (layer 3b)`. Send the final before/after set to the owner.
