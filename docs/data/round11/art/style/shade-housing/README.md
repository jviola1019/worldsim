# Style pass, layer 1b: hand shading, housing (2026-12-17)

Scope: the 70 housing sprites in `src/rendering/art/close_housing.ts` (34 home lots front/back, plus `bld32.ARCOLOGY.7` front/back). Base is `ed114e7`; head is the working tree on `r11-webgl-art` before the commit.

## What changed in the art
- Soft cast: `SHADOW_SOFT_KEY` (`¤`, hex `#34445a`, alpha 0.5 in the raster) gives a see-through ground shadow, length `castShadowLen(bodyHeight)` ±1, down-right. Housing uses it; civic, commerce and industry keep the hard 2 px `SHADOW_KEY` until their slices.
- Hand shading: lit column on the left, deep column on the right, mid between; windows as pairs with a deep sill; a contact band (lowest body row above the outline) that is at least 50 % in the two darkest non-outline steps.
- Eave highlight: the lit roof-plane cell beside the eave (outline rows cannot carry a highlight). Ruled accepted; noted in `docs/design/STYLE-BIBLE.md` §2.
- Generated `city_lots` home sprites are NOT shaded. They are unused fallbacks: `closeLotId` in `closeArt.ts` always returns a hand-drawn id for all 34 homes. A test (`tests/rendering/closeArt.test.ts`, "fallback") asserts that every home id the composer can produce has `.front` and `.back` hand-drawn facings. Recorded as a ruled departure from the brief's file list.

## Sizes changed (measured: `sizes-before.txt`, `sizes-after.txt`, `sizes-changed.txt`)
70 ids measured; 26 changed, the rest (houses, rowhouses, huts) are unchanged.

| Sprite | Before | After | Change |
|---|---|---|---|
| `bld32.ARCOLOGY.7.front` / `.back` | 62x65 | 64x69 | +2 px wide, +4 px tall |
| `lot.apartment.{a,b,c,d}.{0,1}.front` / `.back` (16 ids) | 10x24 | 11x25 | +1 px wide, +1 px tall |
| `lot.tower.{a,b,c,d}.0.front` / `.back` (8 ids) | 24x44 | 28x44 | +4 px wide, height unchanged |

Arcology 60→58 terrace width and the one-row-per-storey tower change were accepted by the coordinator. Tower storeys are now 9 rows (38 rows of body plus foot), so the 28x44 lot stays under the 28x45 limit.

## RED / GREEN
- RED (`red-1-tests.txt`): before the code change, 81 of 360 tests failed across `closeArt`, `palette` and `sprites` (3 files failed).
- GREEN, focused runs: `green-try1.txt` to `green-try5.txt` (iterations), and `green-try6-fallback.txt`: `Test Files 3 passed (3)`, `Tests 361 passed (361)`.
- Full suite before the fallback test was added: `full-vitest-1b1.txt`: `Test Files 136 passed (136)`, `Tests 1752 passed | 1 expected fail (1753)`, 657 s, no timeouts.
- Full suite after all edits (rerun, includes the fallback test): `full-vitest-1b1-rerun.txt`: `Test Files 136 passed (136)`, `Tests 1752 passed | 1 expected fail (1753)`, no FAIL or timeout lines.

## Gates
- `tsc --noEmit`: exit 0, no output (`tsc-1b1.txt`).
- Build: head `build-after.txt`, `✓ built in 1.21s`; base `build-before.txt`, `✓ built in 1.01s`. No `error` lines in either log.
- State hash (`state-hash.txt`): probe-a `acd2924caba1e00a`, probe-b `33112eb57fcb1004`, probe-c `46ab418b0085daf6`. All three match.
- gl-diff (`gl-diff-r11-housing.txt`, Canvas vs WebGL, gate 0.5 %): far 0.291 %, mid 0.342 %, close 0.141 %, aurora 0.141 %. All PASS. Canvas control: far 0.000 %, mid 0.000 %, close 0.018 %, aurora 0.018 %.

## Tier bench A/B (n = 3, interleaved base then head, `benchmarks/tier-bench.mjs desktop --gpu`, BENCH_QUALITY=high)
Renderer on every run: ANGLE NVIDIA RTX 3070 Laptop, D3D11, `selected=webgl`. Emulated desktop profile on one machine. Logs: `tier-bench-{base,head}-r{1,2,3}.txt`.

| Round | Base work p95 | Head work p95 | Paired diff (head−base) | Base closeTier.draw p95 | Head closeTier.draw p95 | Paired diff |
|---|---|---|---|---|---|---|
| 1 | 8.9 ms | 11.5 ms | +2.6 ms | 7.3 ms | 7.7 ms | +0.4 ms |
| 2 | 9.4 ms | 9.1 ms | −0.3 ms | 7.5 ms | 7.1 ms | −0.4 ms |
| 3 | 4.5 ms | 10.0 ms | +5.5 ms | 3.4 ms | 7.8 ms | +4.4 ms |
| mean | | | +2.6 ms | | | +1.5 ms |

Reading: the base alone spans 3.4 to 7.5 ms closeTier.draw p95 across identical runs, so n = 3 on this machine cannot resolve a 3 ms effect. The head's draw p95 (7.1 to 7.8 ms) sits inside the base's own spread, but the paired mean is positive. The frame-time budget (N = 3 ms) is therefore NOT shown to hold; the regression question stays open and needs a longer or quieter run. Emulation is not device testing.

## Visual evidence
- Sheets (sprites on grass): `docs/images/art/style/shade-housing/{before,after}-housing-{3x,6x}.png`.
- Grown-town close shots, era 3, 6, 10 (`tools/style-palette-shots.mjs` copy, writing here; `shots-{before,after}-era{3,6,10}.txt` list the sha256 of each canvas): `docs/images/art/style/shade-housing/{before,after}-era{3,6,10}-{mid,close,night,fire,damaged}.png`. The night tint is a composite, not a game feature.
- At overview scale the before and after close shots look nearly identical. The housing change is only visible on the sheets at 3x and 6x, or zoomed in on the game.
- Shots written by `tools/_housing-shots-tmp.mjs` (a copy of the palette tool with the output folders changed, deleted after use) so no earlier `docs/images/art/style/palette/` evidence was overwritten.

## Files
- Source: `src/rendering/art/{palette,raster,closeArt,close_housing}.ts`
- Tests: `tests/rendering/{palette,closeArt,sprites}.test.ts`
- Docs: `docs/design/STYLE-BIBLE.md` §2
- Tool: `tools/housing-sheets.ts` (3x and 6x sheets)

## Fix round 1: frame budget (N = 3 ms) and atlas check

### Atlas pages and sprite area (`atlas-base-ed114e7.json`, `atlas-head-4d8d047.json`)
Measured offline: the sprite registry (`ALL_SPRITES`, sheets = frames side by side) packed with the GL atlas's own `ShelfPacker` at the 2048 px page size (`spriteAtlas.ts`). No runtime logging was added.

| | BASE ed114e7 | HEAD 4d8d047 |
|---|---|---|
| sprite sheets | 1217 | 1217 |
| pages, all sheets | 1 | 1 |
| total sheet area, all sprites | 269,866 px | 272,606 px (+2,740) |
| housing sheets (104 ids) | 32,016 px | 34,756 px (+2,740) |

The +2,740 px delta equals the size changes exactly: arcology 2 x 386, 16 apartments 16 x 35, 8 towers 8 x 176.

Result: both trees fit all sprite sheets on one 2048 px page (about 6 % of a page). Neither page spill nor the per-page texture change in `quads.ts` flush applies to the static sprite set. The atlas hypothesis is not the cause.

### Quieter n = 8 A/B (`tier-bench-{base,head}-fix1-p{1..8}.txt`, summary `ab-fix1-summary.txt`)
Same bench as before (`desktop --gpu`, `BENCH_QUALITY=high`, WebGL on all 16 runs). Pairs alternate order (odd pairs base first). Nothing else ran on the machine during the runs.

| Metric (close tier) | Paired diff, head minus base (mean) | 95 % CI (t, df 7) | Head higher in | BASE range (sd) | HEAD range (sd) |
|---|---|---|---|---|---|
| work p95 | +0.70 ms | −0.65 to +2.05 | 5 of 8 | 6.5–10.1 ms (1.30) | 6.8–10.7 ms (1.16) |
| closeTier.draw p95 | +0.51 ms | −0.59 to +1.61 | 5 of 8 | 4.9–8.1 ms (1.05) | 4.9–8.0 ms (0.90) |

Per-pair differences: work [+2.4, −1.1, +1.5, +1.3, −2.0, +2.2, +1.5, −0.2]; closeTier.draw [+2.1, −0.8, +0.7, +1.3, −1.1, +2.0, +0.9, −1.0].

Measured interval (n = 8 pairs, emulated desktop GPU, not a device): work p95 paired +0.70 ms, 95 % CI -0.65 to +2.05; closeTier.draw p95 +0.51 ms, 95 % CI -0.59 to +1.61. The cost is within the 3 ms budget (upper CI bounds 2.05 and 1.61 ms). The earlier n = 3 result (+2.6 / +1.5 ms) was within run-to-run noise.

### Minors
- Renamed the closeArt test to "housing: every composer home id has hand-drawn front and back".
- `faceOf` (sprites.test.ts) keeps the palette rule, mid = ramp[floor(len/2)] (STYLE-BIBLE §2). An attempt to use each sprite's dominant key as the mid failed 34 sprites, because TIMBER_D's main colour is index 1. The gap is documented in the comment; the art was not changed, so the reviewed sheets still stand.
- STYLE-BIBLE §2 bullet re-wrapped.

## Fix round 2: spec-level shading check (ruling d)

Ruling (d): the face colour is the declared key of each spec (Mat.m, Roof.m). Two checks replace the dominant-key check.
- Spec check (`every housing spec has its declared steps`): for each Mat and Roof in `HOUSING_SPECS` (close_housing.ts), hi is one step above m, deep and recess are one step below m, m-1 is not the outline, and e/o is step 0. Steps come from the palette ramp that holds m. Failures name the spec.
- Pixel check (`every housing sprite paints the declared m of each spec it uses`): all 70 sprites. A spec counts as used when its outline, hi and deep keys all appear in the sprite. Each used spec's m must be painted, hi must sit on a top-left facing edge and deep on a bottom-right facing edge. Non-vacuity: 70 sprites inspected, 70 matched at least one spec.
- The contact band rule is unchanged. Note that the spec match is by keys, so a sprite can be checked against two specs that share keys (TIMBER and TIMBER_D are identical after the fix).

RED (committed art 263ecd0, the spec export appended for the run; `red-fix2-spec-committed.txt`):
- Spec check, 10 failures: TIMBER_L recess b (step 1, needs 2); TIMBER_D m b (m-1 is the outline), hi d (3, needs 2), deep b (1, needs 0), recess b; TIMBER_R deep b (1, needs 2); CONC cap (tower C) hi { (3, needs 5 = m+1 with m at step 4) and deep ] (2, needs 3); APT_C cap hi } and deep ]. TIMBER_D and TIMBER_R are both caught.
- Pixel check, 18 failures: the tower D and ARCOLOGY glass (no ')' painted), and the concrete caps. The TIMBER entry on house.a.2 is a key-match artefact of the old TIMBER_D keys (TIMBER and TIMBER_D shared keys before the fix); the TIMBER_D fix removes it.

Art changes (palette-index and layout only; every sprite keeps its size, checked against 263ecd0 frame by frame):
- TIMBER_D m c (was b). Now identical to TIMBER: house.a.2 looks like the timber walls.
- TIMBER_L recess c (was b).
- TIMBER_R m c, hi d (was m d, hi e): the roof plane is one step lower, so the deep is one below the face. Roofs using it: house.a.1, rowhouse.a.0, apartment.a.0 cap, tower.a.0 cap.
- CONC_CAP (tower C and apartment C caps): m ], hi {, deep [ (was m }, hi {/}, deep ]).
- Tower D windows: five panes at 2+4i (was ten at 1+2i), so the glass mid shows between the panes.
- ARCOLOGY tower: one '(' row is now ';)', so the glass mid is painted.
- Hut thatch re-key from round 2 is reverted (it served only the dominant-key rule).

GREEN: `sprites`, `closeArt`, `palette` 362 of 362 (`fix2-green-try1.txt`); full suite 136 files, 1753 passed, 1 expected fail (`full-vitest-fix2.txt`); tsc exit 0 (`tsc-fix2.txt`); build `build-after-fix2.txt`; state hash `state-hash-fix2.txt` (acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6, all match); gl-diff `gl-diff-r11-housing-fix2.txt` (far 0.291 %, mid 0.342 %, close 0.139 %, aurora 0.139 %, all PASS).

Sheets: `docs/images/art/style/shade-housing/after-fix2-housing-{3x,6x}.png`; the changed sprites at 6x, before (round-1 art, 263ecd0) and after: `fix2-changed-6x-crop.png` (24 ids). Reading at 6x: the timber houses and apartments read as before, with the lit column one step lighter and the shade column one step darker; the tower D panes read as separate blue panes with the mid between them; the arcology tower shows the glass mid row; the concrete caps read as a lit left plane over a dark right plane.

Changed sprites (24, sizes unchanged): ARCOLOGY front/back; apartment a.0 and a.1 (front/back, cap TIMBER_R and TIMBER_L recess), apartment c.0 (front/back, CONC_CAP); house a.1 and a.2 (front/back); hut a.1 (front/back); rowhouse a.0 and a.1 (front/back); tower a.0, c.0 and d.0 (front/back).

Tier A/B: not repeated for this round. The art change is a palette-index and window-layout change inside the same sprite sizes and sheet count: the same number of draw calls, the same atlas pages and the same total sheet area (the atlas check in fix round 1 covers this, with 1217 sheets on one page). The draw path is unchanged, so the cost measured in the n = 8 run stands.

Concerns: TIMBER_D and TIMBER are now the same Mat, so the dark timber variant has no separate look. Also, the spec match is key-based, so a sprite can be checked against specs it does not really use when keys overlap.
