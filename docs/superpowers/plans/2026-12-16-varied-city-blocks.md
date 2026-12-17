# Varied City Blocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close-zoom city tiles stop reading as identical squares. Lanes wind before industry; superblocks and avenues
appear after it; lots vary in size, setback and spacing.

**Architecture:** All of the work is in `composeBlock` (`src/rendering/cityBlocks.ts`), which is a pure function of
`BlockContext`. Variation comes from hashes of the tile, of shared corner points and of map lines. So both tiles on
an edge agree without reading each other's plan, and plans stay cached per tile (`BlockPlans`).

**Tech Stack:** TypeScript, Vitest, Canvas2D/WebGL hybrid renderer.

**Spec:** `docs/superpowers/specs/2026-12-16-varied-city-blocks-design.md`

**Order:** runs after art Task 11 and before art Task 12. Task 12's gate and docs cover this work.

## Global Constraints

- Render only. The state hash must stay acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6
  (`npx tsx scripts/state-hash.ts`). No `sim.rng`.
- Street share per tier must stay within ±0.05 of `STREET_SHARE[streetBand(tier)]` (`tests/rendering/cityLife.test.ts:18-19`).
- Main lots (the `groundsBlock` path) are never smaller than today's. The closeArt lint (`tests/rendering/closeArt.test.ts`) stays green.
- Every lot is at least 4 × 4; lots never overlap and stay inside the usable area.
- `streetPoint` still returns points on streets for walkers and traffic.
- Vitest runs from PowerShell with an uppercase `C:\` cwd. Never overwrite earlier evidence files.

## Review Focus

1. A street meets its neighbour at a tile edge or corner, for each era's tier pair (for example tier 4 beside tier 5): the shared corner and line must agree.
2. Tiles at the map edge or beside water, open land or farms: no street runs off into nothing; quays, fences and hedges still draw.
3. Big-plot homes (villa, manor, mansion), terraces with shared walls, and amenities inside terraces keep their rules on lots of different sizes.
4. Walkers and vehicles on a skipped street: `streetPoint` must not place them in the joined area.
5. Worn and scaffold overlays still land on home lots.

---

### Task 1: Streets: winding lanes, superblocks, avenues

**Files:**
- Modify: `src/rendering/cityBlocks.ts` (`BlockContext` gains `x`, `y`; `blockContext`; `composeBlock` street section; `streetPoint` if segments change)
- Test: `tests/rendering/cityBlocks.test.ts`, `tests/rendering/cityLife.test.ts`

**Interfaces:**
- Produces: `BlockContext.x`, `BlockContext.y` (tile coordinates; optional in tests, default 0). Pure helpers in
  `cityBlocks.ts`, which Task 2 and the tests may use:
  - `cornerJog(x: number, y: number, tier: number): number`, the lane offset in px at map corner (x, y);
  - `isAvenueLine(axis: 'col' | 'row', k: number): boolean`;
  - `skipsStreet(axis: 'col' | 'row', x: number, y: number, tier: number): boolean`.
  `StreetSeg` keeps its rectangle shape. A winding lane is several jogged rectangles.

- [ ] **Step 1: Write failing tests.**
  - `continuity`: for a 6 × 6 grid of built tiles at each tier from 0 to 7 (and mixed pairs 4/5), compose every plan. The east street of tile (x, y) at its bottom edge must have the same x-range as the east street of tile (x, y+1) at its top edge. The same holds for south streets across x.
  - `winding`: at tiers 0–4, at least half of the east streets have two or more distinct x-offsets along their length.
  - `avenues`: at tiers 5–7, every tile on a line where `isAvenueLine` is true draws a wider street than the side-street width.
  - `superblocks`: at tiers 5–7, some built–built edges have no street, and the usable area extends to that edge.
  - The existing street-share test is averaged over 64 hashes per tier and must still hold.
- [ ] **Step 2: Run the tests and expect FAIL.**
- [ ] **Step 3: Implement.**
  - The jog comes from `hash3(x, y, salt)` at shared corners.
  - Avenue and skip choices come from a line hash, so both sides of a line agree. Keep the per-tier street share inside the band; tune the skip probability against the avenue width.
- [ ] **Step 4: Tests PASS, the closeArt lint stays green, and the state hash is unchanged.**
- [ ] **Step 5: Commit** `feat(city): winding lanes, superblocks and avenues at close zoom`.

### Task 2: Lots of different sizes, setbacks and alleys; evidence

**Files:**
- Modify: `src/rendering/cityBlocks.ts` (the lot loop in `composeBlock`)
- Test: `tests/rendering/cityBlocks.test.ts`
- Data: `docs/images/art/city-blocks/`, `docs/data/round11/art/city-blocks/`

**Interfaces:**
- Consumes: Task 1's usable area (it may be larger on superblock edges).

- [ ] **Step 1: Write failing tests.**
  - `variety`: over 200 hashes per tier and per residential and commerce type, at least 70 % of multi-lot blocks have two or more distinct (w, h) lot sizes.
  - `sound lots`: no overlap; every lot is at least 4 × 4 and inside the usable area; big plots, shared terraces and amenity passages keep their current rules.
  - `main lots`: for every civic or industry type and tier, the main lot is at least today's size. Pin today's sizes in a fixture before changing anything.
- [ ] **Step 2: Run the tests and expect FAIL** (variety is 0 % on the grid tiers today).
- [ ] **Step 3: Implement.** Use a hash-driven split of the usable area: a recursive cut with ratios of about 0.35–0.65 and minimum sizes per kind. Vary the setbacks, use 1-px alleys on some cuts, and an occasional courtyard on large lots. Keep the dwelling mix, amenities, pocket parks, trees and the worn and scaffold overlays.
- [ ] **Step 3b: Give outdoor types full-width main lots (carried from art Task 11, ledger 2026-12-16).**
  - In `groundsBlock`, FARM, PASTURE, PLANTATION, FISHERY and NAVAL_BASE take the full usable width for their main lot; they get no side yard and no parking feature.
  - Test first: for each of these types and tiers, the main lot is wider than today's (pin today's widths in a fixture). Every other type keeps the "main lots never smaller" rule.
  - Then redraw those sprites in `src/rendering/art/close_industry.ts` to use the width:
    - FARM.0 as a wide fenced field with a hay stack;
    - NAVAL_BASE.5/6 as a long warship at a quay with a crane;
    - FISHERY with a long pier;
    - PASTURE and PLANTATION wider.
  - The closeArt lint passes at the new limits. Make a 3x sheet next to lot.hut and look at it.
- [ ] **Step 4: Gate.**
  - Run tsc, the full vitest suite (rerun any known long-test timeout alone and quote both), the build and the state hash.
  - Take before and after close-zoom screenshots of the same grown save (tiers about 3 and 6), saved to `docs/images/art/city-blocks/`.
  - Run a tier-bench close A/B: this task's build vs BASE, interleaved, n ≥ 3, reported as "no difference detected at ±N ms" or as a measured cost.
  - Run gl-diff (PASS).
  - Write a README in `docs/data/round11/art/city-blocks/`.
- [ ] **Step 5: Commit** `feat(city): lots of different sizes, setbacks and alleys at close zoom`, then send the before and after shots to the owner.
