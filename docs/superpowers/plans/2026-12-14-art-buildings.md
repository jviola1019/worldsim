# Art Part 1, Hand-Drawn Buildings at Close Zoom: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hand-drawn close-zoom building art, drawn 1:1 where today's sprites are scaled, plus seven new buildings
with sim roles, era gates and tests.

**Architecture:** New text-grid sheets in `src/rendering/art/` (the same palette-key format as today, so they validate,
rasterise and enter the atlas unchanged). A resolver picks the hand-drawn sprite for a type, tier and facing, falling
back to a lower tier and then to today's scaled sprite. The draw sites (lot homes, a district's main lot, lone tiles,
2-tile landmarks) draw the hand-drawn sprite at 1:1. The new buildings are ordinary `BuildingDef`s, unlocked by
techs, wanted by the city planner, with their effects in the systems they touch.

**Tech Stack:** TypeScript, Canvas2D, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-art-buildings-design.md` (approved 2026-12-14; read its section
"Correction found while planning", which sets the sizes and keys below).

## Global Constraints

- Keys: homes `lot.<kind>.<band>.<v>.<facing>`; everything else `bld32.<TYPE>.<tier>.<facing>`; facing is `front` or
  `back`. No mirrored facing (front must not equal back flipped).
- Sizes: lot homes width ≤ their lot's width and height ≤ lot height + 16; a district's main-lot building width ≤ 18 and
  height ≤ block height + 16; a lone-tile building 32 × 32 + 16; a 2-tile building 64 × 64 + 16. Anchor bottom centre.
- Style bible (`docs/design/STYLE-BIBLE.md`): light from the top left; 2 px hard shadow down-right at close tier; dark
  outline from the material's darkest ramp shade (never pure black); ramp steps only; era accents; nation colour
  (T/U/V) only as an accent, under 15 % of opaque pixels; storeys 10–12 px; a door faces its street.
- Originality (§11): own work, CC0 (docs/ASSETS.md); no copying of any game's sprites, palettes or layouts.
- Fallback: a type and tier without a grid uses the nearest lower tier's grid, then today's sprite at today's scale;
  never a hole.
- Art slices are render only: `npx tsx scripts/state-hash.ts` unchanged. The new-buildings tasks change the hash by
  design and bump `ENGINE_VERSION` to 0.4.0 (once, in Task 9).
- Every new BALANCE coefficient gets a `[S]` class and `node tools/param-registry.mjs` is rerun.
- Vitest from an uppercase `C:\` cwd. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rulings made in this plan (not in the spec)

- **Unlocking techs** (the spec gives eras): plaza `urban_planning` (era 3), lighthouse `shipbuilding` (era 4), mint
  `coinage` (era 4), guild hall `guilds` (era 5), stock exchange `joint_stock` (era 6), fire station `sanitation`
  (era 7), police station `telegraph` (era 7).
- **Lighthouse "fewer losses on sea routes"** and **mint "lower money cost of trade"**: the sim has no sea losses and
  no money cost of trade, so both act on the existing route cost (`trade.ts` `r.cost`), which sets route capacity and
  volume: a sea route with a lighthouse at either end costs ×0.85; any route of a nation with a mint costs ×0.9.
- **Stock exchange "trade income"**: route capacity of the nation's routes ×1.05 (no separate trade income exists),
  plus investment ×1.05.
- **One per nation** (exchange, mint): the planner adds one only when the nation has none; the effect checks "the
  nation has at least one", so a captured second one never doubles it.
- **Owner's eye:** each art slice ends by sending its contact sheet and before/after shots to the owner
  (SendUserFile); the next slice starts without waiting, and any reply is fixed in a follow-up commit.

## Review Focus

1. Old saves (settlement `bld` arrays of 65 entries) load and run with the new ids. Test in Task 3 (load a save
   written with 65 entries; `s.bld.length` is 72; a year runs with no NaN in population or treasury).
2. A city captured with a second stock exchange or mint: the nation's effect does not double. Test in Task 6.
3. Every building type × tier 0..7 × facing resolves to some sprite (hand-drawn or fallback). Test in Task 1.
4. A corner lot with streets on two sides faces the south, east or west street (`front`), not the north one. Test in
   Task 1.
5. God-mode building placement (if the powers list buildings) offers the new buildings with the same gating as the
   planner. Test in Task 3 (grep `src/powers` for the building list; assert the new keys appear where the others do).

---

### Task 1: Close-art plumbing: keys, facing, resolver, lint, contact sheet

**Files:**
- Create: `src/rendering/art/closeArt.ts`, `tests/rendering/closeArt.test.ts`
- Modify: `src/rendering/art/palette.ts` (export `outlineKeys()`), `src/rendering/art/index.ts` (register the new
  sheets, empty for now), `src/rendering/cityLayer.ts` (`drawPlan` lot homes and main lot, `drawLandmark`),
  `src/rendering/closeLayer.ts` (`stamp`), `tools/contact-sheet.ts` (`--ground grass|sand|snow`)

**Interfaces:**
- Produces:
  ```ts
  export type Facing = 'front' | 'back';
  /** Facing of a lot in its block plan: front if a street touches its south, east or west edge; back if only north; front if none. */
  export function lotFacing(plan: BlockPlan, lot: Lot): Facing;
  /** Facing of a lone tile: back if the only adjacent road is north of it, else front. */
  export function tileFacing(m: TileMap, i: number): Facing;
  /** The hand-drawn home for a lot sprite id, or the id itself when none exists. */
  export function closeLotId(atlas: { has(id: string): boolean }, lotSprite: string, facing: Facing): string;
  /** bld32 id for a type, tier and facing (nearest lower tier first), or null to use today's scaled sprite. */
  export function closeBuildingId(atlas: { has(id: string): boolean }, key: BuildingKey, tier: number, facing: Facing): string | null;
  /** Style-bible checks on one sprite: returns the broken rules (empty when it passes). */
  export function lintCloseSprite(id: string, def: SpriteDef, limits: { maxW: number; maxH: number }): string[];
  ```
  Draw sites: when `closeBuildingId` / `closeLotId` returns a hand-drawn id, draw it at 1:1 with its anchor on the
  bottom centre of the lot, main lot, tile, or 2×2 footprint; otherwise keep today's code path.

- [ ] **Step 1: Write the failing tests:**
  - `lotFacing` cases: a street segment along the lot's south edge gives `front`; only north gives `back`; north and
    east gives `front` (Review Focus 4); no street gives `front`.
  - `closeBuildingId` with an atlas holding `bld32.HOUSE.3.front` returns it for tier 5 and returns null for tier 2.
  - Every `BUILDING_KEYS` entry × tier 0..7 × both facings resolves to a hand-drawn id or to today's sprite via
    `atlas.buildingId` (Review Focus 3).
  - `lintCloseSprite` flags: a non-palette key; an opaque edge pixel that is not an outline or shadow key; a shadow
    centroid up or left of the body centroid; size over the limit; an anchor that is not bottom centre; team keys over
    15 %; and a `back` equal to `front` mirrored.
- [ ] **Step 2:** Run `npx vitest run tests/rendering/closeArt.test.ts`; expect FAIL.
- [ ] **Step 3:** Implement; wire the four draw sites; `--ground` paints a 32-px tile of that terrain's painter behind
  each sprite.
- [ ] **Step 4:** Run `npx vitest run tests/rendering` and `npx tsc --noEmit`; expect PASS; state hash unchanged (no
  hand-drawn sprites exist yet, so every draw takes the old path).
- [ ] **Step 5:** Commit `feat(art): close-art keys, facing, fallback resolver, style lint and contact-sheet ground`.

### Task 2: Slice 1, housing (hand-drawn lot homes and the arcology)

**Files:**
- Create: `src/rendering/art/close_housing.ts`
- Modify: `tests/rendering/closeArt.test.ts` (lint every sprite of the sheet)
- Data: `docs/images/art/housing/` (contact sheets, before/after shots)

**Interfaces:**
- Consumes: Task 1.
- Produces: `lot.<kind>.<band>.<v>.<facing>` for every `(kind, band, v)` that `city_lots.ts` generates today for kinds
  hut, house, rowhouse, apartment and tower (variants per `LOT_VARIANTS`), both facings; `bld32.ARCOLOGY.7.front` and
  `.back` (64 × 64 + 16).

- [ ] **Step 1: Write the failing test:** for each kind, band and variant above, both facings exist in
  `ALL_SPRITES`, and every sprite in the sheet passes `lintCloseSprite` with its lot limits (the largest lot that
  `composeBlock` gives that kind, measured over the block-plan fixtures in `tests/rendering/cityBlocks.test.ts`).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Draw the grids: per band the era materials (a: timber, thatch, mud; b: stone, brick, tile; c: brick,
  concrete, glass; d: glass, composite, planted roofs), storeys 10–12 px, roofs ¾ top-down, door on the south face
  (`front`) or a south face with a side gate (`back`).
- [ ] **Step 4:** Run the tests; `npm run sprites:sheet -- --prefix lot. --ground grass --out docs/images/art/housing/grass.png`
  (and sand, snow); before/after close-zoom shots of 3 seeds (Playwright; reuse `tools/design-capture.mjs` if it
  reaches close zoom); state hash unchanged; `node benchmarks/tier-bench.mjs desktop --gpu` close p95 A/B against
  the commit before this task, no regression beyond run-to-run noise (report both).
- [ ] **Step 5:** Commit `art(housing): hand-drawn lot homes, two facings, four era bands; arcology`; send the contact
  sheets and shots to the owner.

### Task 3: The seven new building types (ids, definitions, unlocks, planner, mid sprites, saves)

**Files:**
- Modify: `src/civilizations/buildingTypes.ts` (ids 65–71, `BUILDING_COUNT` 72), `src/civilizations/buildings.ts`,
  `src/technology/techData.ts` (unlock lists), `src/civilizations/urban.ts` (planner wants),
  `src/persistence/serialize.ts` (pad settlement `bld` arrays on load), `src/rendering/art/buildings_civic.ts`
  (mid sprites `bld.<KEY>.<tier>`), `src/civilizations/buildingTypes.ts` tests
- Test: `tests/civilizations/newBuildings.test.ts`, `tests/persistence/` (save padding)

**Interfaces:**
- Produces: `B.FIRE_STATION` 65, `B.POLICE_STATION` 66, `B.LIGHTHOUSE` 67, `B.GUILD_HALL` 68, `B.STOCK_EXCHANGE` 69,
  `B.MINT` 70, `B.PLAZA` 71. Definitions:

  | Key | Category | Placement | minPop | max | tiers | unlocked by |
  |---|---|---|---|---|---|---|
  | FIRE_STATION | civic | default | 5000 | 2 | [5, 6, 7] | sanitation |
  | POLICE_STATION | civic | default | 5000 | 2 | [5, 6, 7] | telegraph |
  | LIGHTHOUSE | transport | coast | 500 | 1 | [2, 4, 5, 6] | shipbuilding |
  | GUILD_HALL | commerce | center | 2000 | 1 | [3, 4] | guilds |
  | STOCK_EXCHANGE | commerce | center | 20000 | 1 | [4, 5, 6, 7] | joint_stock |
  | MINT | commerce | center | 2000 | 1 | [2, 3, 4, 5, 6] | coinage |
  | PLAZA | civic | center | 1000 | 2 | [1, 3, 5, 6] | urban_planning |

  Planner wants (`add`): fire `1 + pop / 50000 - n * 0.9`; police `1 + s.unrest * 4 - n * 0.9`; lighthouse `1.2` when
  the city has a harbour or fishery; guild hall `1 + caps.crafts`; exchange `1.5` only in the nation's largest city and
  only if the nation has none; mint `1.5` only in the capital and only if the nation has none; plaza `1 + parkGap`.
  Costs and jobs: in line with neighbours of the same category and era (builder's call, stated in the commit).
- [ ] **Step 1: Write the failing tests:** each key exists with the table's category, tiers and unlock tech; a civ
  with the tech adopted (≥ 0.25) has the building in `civ.unlocked`, one without does not; a save whose settlements
  have 65-entry `bld` arrays loads with 72 entries and runs one year with finite population and treasury (Review
  Focus 1); the God-mode build list includes the new keys if it lists buildings (Review Focus 5).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement; draw the seven mid sprites `bld.<KEY>.<tier>` (8 × 8; none of the seven is a 2-tile type; mid tier has no outlines).
- [ ] **Step 4:** Run `npx vitest run` (full); expect PASS except tests that pin histories, which are updated with the
  reason in the commit.
- [ ] **Step 5:** Commit `feat(buildings): fire and police stations, lighthouse, guild hall, stock exchange, mint, plaza (types, unlocks, planner, saves)`.

### Task 4: Fire station and police station effects

**Files:**
- Modify: `src/world/environment.ts` (fire spread and burnout), `src/civilizations/settlement.ts` (`nextUnrest`),
  `src/config/balance.ts`
- Test: `tests/world/fireStation.test.ts`, `tests/civilizations/police.test.ts`

**Interfaces:**
- BALANCE (all `[S]`): `fireStationSpread: 0.5` (spread chance multiplier on tiles of a settlement with a fire
  station, `m.settle[i]`), `fireStationBurnout: 2` (burn-down step multiplier there), `policeUnrestDecay: 0.94`
  (monthly unrest carry-over in a policed city, instead of 0.97).
  `nextUnrest(unrest, adequacy, poorShare, policed = false)`.
- [ ] **Step 1: Write the failing tests:** two identical seeded maps with a burning city, one with a fire station:
  after 60 ticks the protected city has fewer tiles that burned and its fire ends sooner;
  `nextUnrest(0.5, 1, 0, true) < nextUnrest(0.5, 1, 0, false)`, and with `policed = false` the result equals today's.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and `node tools/param-registry.mjs`; expect PASS and PARAMETERS regenerated.
- [ ] **Step 5:** Commit `feat(sim): fire stations slow and shorten fires; police stations calm unrest faster`.

### Task 5: Lighthouse and mint effects

**Files:**
- Modify: `src/economy/trade.ts` (route cost), `src/economy/production.ts` (fishery output), `src/config/balance.ts`
- Test: `tests/economy/lighthouseMint.test.ts`

**Interfaces:**
- BALANCE `[S]`: `lighthouseSeaCost: 0.85`, `lighthouseFishery: 0.15`, `mintTradeCost: 0.9`.
- [ ] **Step 1: Write the failing tests:** a sea route between two ports costs ×0.85 when either port's city has a
  lighthouse (land routes unchanged); a route of a nation with a mint costs ×0.9 (both nations with mints: ×0.9 once,
  not ×0.81, since the cost is shared); a city's fishery output is ×1.15 with a lighthouse.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run; PASS; regenerate PARAMETERS.
- [ ] **Step 5:** Commit `feat(sim): lighthouses cheapen sea routes and lift fisheries; mints cheapen trade`.

### Task 6: Guild hall and stock exchange effects

**Files:**
- Modify: `src/economy/production.ts` (workshop and smithy output), `src/economy/market.ts` (investment),
  `src/economy/trade.ts` (capacity), `src/config/balance.ts`
- Test: `tests/economy/guildExchange.test.ts`

**Interfaces:**
- BALANCE `[S]`: `guildHallCrafts: 0.2` (workshop and smithy output ×1.2 in its city), `exchangeInvestment: 0.05`,
  `exchangeTradeCapacity: 0.05`.
- [ ] **Step 1: Write the failing tests:** workshop and smithy output in a city with a guild hall is ×1.2 of the same
  city without; a nation with a stock exchange has investment ×1.05 and its routes' capacity ×1.05; a nation holding
  two exchanges (one captured) gets ×1.05, not ×1.1025 (Review Focus 2).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run; PASS; regenerate PARAMETERS.
- [ ] **Step 5:** Commit `feat(sim): guild halls lift crafts; a stock exchange lifts investment and trade capacity`.

### Task 7: Plaza effects

**Files:**
- Modify: `src/civilizations/urban.ts` (park target counts plazas), `src/civilizations/settlement.ts` (loyalty),
  `src/economy/visitors.ts` (spending), `src/config/balance.ts`
- Test: `tests/civilizations/plaza.test.ts`

**Interfaces:**
- BALANCE `[S]`: `plazaLoyalty: 0.01` (extra monthly loyalty gain in a city with a plaza), `plazaVisitors: 0.1`
  (visitor spending ×1.1 for a nation with at least one plaza).
- [ ] **Step 1: Write the failing tests:** a city whose park target is 3 with 2 parks and 1 plaza no longer gets the
  park-due boost; monthly loyalty rises 0.01 more with a plaza; an accord pays ×1.1 to the nation with a plaza.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run; PASS; regenerate PARAMETERS.
- [ ] **Step 5:** Commit `feat(sim): plazas count as green space, raise loyalty and visitor spending`.

### Task 8: Close art for the seven new buildings

**Files:**
- Create: `src/rendering/art/close_civic.ts` (the seven, every tier in Task 3's table, both facings)
- Modify: `tests/rendering/closeArt.test.ts`, `src/rendering/cityBlocks.ts` (`layoutFor`: the plaza as a paved square
  with a fountain, the others as `civic` main lots)
- Data: `docs/images/art/new-buildings/`

- [ ] **Step 1: Write the failing test:** each of the seven has `bld32.<KEY>.<tier>.front` and `.back` for every tier
  in its definition, and all pass `lintCloseSprite` (main-lot limits, or lone-tile limits for the lighthouse when it
  is not in a district).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Draw them (a fire station reads by its wide bay doors and tower; police by its lamp and blue accent;
  the lighthouse by its banded tower and lamp room; the guild hall by its gabled hall and sign; the exchange by its
  columned front; the mint by its strongroom and stack; the plaza by its paving pattern and fountain).
- [ ] **Step 4:** Tests PASS; contact sheets on three grounds; close shots.
- [ ] **Step 5:** Commit `art(new-buildings): close-zoom art for the seven new buildings`; send sheets to the owner.

### Task 9: Audits and version for the new buildings

**Files:**
- Modify: `src/config/laws.ts` (`ENGINE_VERSION = '0.4.0'`), `docs/VALIDATION.md`, `docs/STATUS.md`,
  `docs/PARAMETERS.md` (generated), `CLAUDE.md`
- Data: `docs/data/round11/new-buildings/`

- [ ] **Step 1:** Run the condition audit at eras 1 and 7 (`scripts/condition-audit.ts`), `scripts/mode-audit.ts` and
  `scripts/events-audit.ts` on the branch and on its base; save both outputs.
- [ ] **Step 2:** Count, from those runs, how many of each new building exist at the horizon and in which era they
  first appear; each must appear at or after its gate's era in at least one world (otherwise fix the planner).
- [ ] **Step 3:** Compare B1–B5 and the mode and events checks before and after; any new FAIL is fixed before going on.
- [ ] **Step 4:** Bump `ENGINE_VERSION`; record the state hash change; write VALIDATION with the numbers.
- [ ] **Step 5:** Commit `chore: ENGINE_VERSION 0.4.0 (new buildings change histories); audits and docs`.

### Task 10: Slice 3, civic and commerce art

**Files:**
- Modify: `src/rendering/art/close_civic.ts` (palace, temple, school, library, university, hospital, market, bank,
  office, harbour, warehouse, park, granary, arena, monument, lab: every tier in each definition, both facings)
- Test: `tests/rendering/closeArt.test.ts`; data `docs/images/art/civic/`

- [ ] **Step 1: Write the failing test:** every listed type × its tiers × facings exists and passes the lint with the
  limits of where it is drawn (main lot; arena 64 × 64 + 16).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Draw.
- [ ] **Step 4:** Tests PASS; state hash unchanged; contact sheets; close shots; tier-bench close A/B.
- [ ] **Step 5:** Commit `art(civic): close-zoom civic and commerce buildings`; send sheets to the owner.

### Task 11: Slice 4, industry, energy, military and transport art

**Files:**
- Create: `src/rendering/art/close_industry.ts` (every remaining type with a map sprite: food, extraction, industry,
  energy, military, transport, special; every tier; both facings)
- Test: `tests/rendering/closeArt.test.ts`; data `docs/images/art/industry/`

- [ ] **Step 1: Write the failing test:** every type in `BUILDING_KEYS` except NONE, RUINS, CONSTRUCTION and CRATER now
  resolves to a hand-drawn `bld32` at every tier in its definition, and all pass the lint (lone tile or main lot by
  where the type is drawn; airbase, airport, spaceport, megastructure 64 × 64 + 16).
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Draw.
- [ ] **Step 4:** Tests PASS; state hash unchanged; sheets; shots; tier-bench close A/B.
- [ ] **Step 5:** Commit `art(industry): close-zoom industry, energy, military and transport buildings`; send sheets.

### Task 12: Gate, docs, merge

- [ ] **Step 1:** Full gate: tsc, `npx vitest run`, build, e2e and a11y on Chromium and WebKit, viewports;
  `node tools/guide-facts.mjs`; `node tools/param-registry.mjs`.
- [ ] **Step 2:** Docs: VALIDATION (art slices: lint results, sheets, shots, perf A/B; new buildings: tests, audits),
  STATUS (item 16 done; any open owner review notes), `docs/ASSETS.md` (the new sheets, own work, CC0), CLAUDE.md.
- [ ] **Step 3:** Push the branch; CI green; fast-forward `round11`, `main` and the claude branch; check Pages and the
  live assets.
