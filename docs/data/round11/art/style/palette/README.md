# Style pass, layer 1: brighter palette (evidence)

Task 1 of the style pass (spec `docs/superpowers/specs/2026-12-16-style-pass-design.md`, goals 1 and 4, calls 1, 2 and 4).
Base: `ad2e514`. Measured on the emulated desktop GPU (headless Chromium, ANGLE D3D11 flags, NVIDIA RTX 3070 laptop
GPU in the bench's own renderer line) and in Node. **Not a phone.** Emulation is not a physical-device test.

## What changed

`src/rendering/art/palette.ts` (PALETTE keys, RAMPS, TINTS), `src/rendering/art/close_industry.ts` (FARM barn edge
pixels, see below), tests, `docs/design/STYLE-BIBLE.md` §3, §5, §6.

Changed ramps (old to new, index 0 darkest; the mid shade is index floor(length / 2)):

| Ramp | Old | New | Mid (old, new) |
|---|---|---|---|
| `grass` | `#23592f #3a8238 #6aac47 #a6d264 #d9ec96` | `#23592f #4a9a2c #b4f05c #d8f594 #f2fccf` | `#6aac47` to `#b4f05c` |
| `sand` | `#7d6536 #a88a4b #d7bd78 #efdfa8 #faf3d6` | `#8a7140 #c4aa6a #ecdfc0 #f6eedb #fcf8ec` | `#d7bd78` to `#ecdfc0` |
| `stone` | `#4a443c #6e655a #978c7c #c3b8a3 #dcd3c2` | `#4f4538 #7d6f5d #ab9d88 #d2c6b0 #ebe3d4` | `#978c7c` to `#ab9d88` |
| `terracotta` | `#5a2a1a #8a3f25 #b8593a #d98055 #eaa77e` | `#7a3420 #a9492b #d0683f #ea9466 #f7c29c` | `#b8593a` to `#d0683f` |
| `waterShallow` | `#2b6cb0 #4fa3dc #7cc3ea #9fdcf0` | `#2b6cb0 #5ab8ea #8fd6f2 #c4ecfa` | `#7cc3ea` to `#8fd6f2` |
| `waterDeep` | `#081a38 #0e2449 #173f78 #2b6cb0` | `#040c1c #081a38 #0a2040 #2b6cb0` | `#173f78` to `#0a2040` |
| `ocean` | `#0e2449 #173f78 #1d4f8c #2b6cb0 #3584c4` | `#0a1d3e #0f2c58 #143864 #21568f #3584c4` | `#1d4f8c` to `#143864` |
| `snow` (darkest only) | `#9d96a3 ...` | `#8f899a ...` | unchanged |
| `foam` (darkest only) | `#7cc3ea ...` | `#3f8fc0 ...` | unchanged |
| `ice` (darkest only) | `#5a9ab8 ...` | `#3f86a8 ...` | unchanged |
| `corrupt` (lightest only) | `... #6b3f8f` | `... #b98ad6` | unchanged |
| `beach` (darkest only) | `#b8a070 ...` | `#8a7347 ...` | unchanged |

Palette keys that carry a ramp shade moved with their ramp (`h i j k l`, `A B C`, `s t u`, `Σ`, `Ξ # % ^`, `w x y z q`),
and so did the effect keys that carry the same hex (`I J R α β γ υ φ χ ψ ω Λ σ`). The neutral keys `0` to `7` did
not change. `TINTS.night` alpha 0.45 to 0.40. `TINTS` keys and `Material` names are unchanged.

FARM barn (`farmBarn` in `close_industry.ts`): the stepped gambrel roof used light key `4` on its top pixels. Key `4`
was an outline key only by accident (it equalled the old snow darkest), so after the retune those pixels failed the
close lint. They now take outline key `1` (style bible §6). This is a visible art change on `bld.FARM` tier 1.

## Tests (RED then GREEN)

- RED: `red-1-palette.txt`. Five failures: `brighter` (grass), `brighter` saturation, `outline contrast` (snow first),
  `nation distance` (sand first), `night` lighter. The night-reduction test already passed at HEAD (0.625 on old grass mid).
- GREEN: `green-4-rendering.txt` (all 31 rendering files, 570 tests). Intermediate logs `green-1` to `green-3` record the
  fx table, closeArt lint and painter golden failing after the palette change, before each was re-baselined or fixed.
- Re-baselines (spec call 2 and the same policy for tiles): the `fx.*` sha256 table (17 of 45 hashes changed:
  aurora, dust, flood, foam, heal, heat, lightning, meteor, pall, plague, quake, radiation, rain, splash, squall, tornado,
  wave), and the painter tile golden `GOLDEN` (old `d8076085...0862`, new `74785a2e...c680281`). The old golden was
  reproduced from the HEAD tree with the same script before the change, so the new value is a like-for-like baseline.
- `brighter`: mean HSL lightness rise and saturation rise against a pinned copy of the HEAD ramps in the test.
- `nation distance`: CIEDE2000 (Sharma et al. 2005; the helper is checked against the paper's pair, 2.0425).

## Measurements

Script output: `measures-before-ad2e514.txt` and `measures-after-layer1.txt` (same script, the HEAD tree and the layer-1 tree).

Nation distance, minimum CIEDE2000 from any `CIV_COLORS` entry to the mid shade of each ground:

| Ground (mid) | HEAD ad2e514 | Layer 1 | Nations below 15 (HEAD) |
|---|---|---|---|
| grass | `#6aac47`: 3.4 | `#b4f05c`: 15.77 | 4 |
| sand | `#d7bd78`: 8.64 | `#ecdfc0`: 19.42 | 4 |
| snow | `#edeaec`: 20.8 | `#edeaec`: 20.8 (unchanged) | 0 |
| ocean | `#1d4f8c`: 12.0 | `#143864`: 18.97 | 2 |

The `nation distance` and `outline contrast` checks both failed at HEAD (see RED), so both were genuine work.
Layer 1 clears 15 on every ground. Nations are unchanged (`CIV_COLORS` untouched).

Outline contrast (darkest against lightest, WCAG relative luminance, need 3:1): HEAD failed five ramps: snow 2.87,
foam 1.84, ice 2.93, corrupt 2.31, beach 2.27. Layer 1: all 32 ramps pass, the lowest is snow 3.38.

Night tint, grass mid composited with `TINTS.night` (sRGB blend, relative luminance): HEAD alpha 0.45 gives a 62.5 % drop;
layer 1 alpha 0.40 gives 61.4 %. The brief's floor is 35 %. The alpha change is small and is a judgement call for the owner.

Silhouette (far-tier halo): `silhouette.test.ts` passes (edge contrast at least 3:1 on every terrain). Look-alike
overview separation (at least 24 RGB units, `midRamp.test.ts`) passes.

## Gates

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | exit 0 (`tsc.txt`) |
| State hash | `npx tsx scripts/state-hash.ts` | `acd2924caba1e00a` / `33112eb57fcb1004` / `46ab418b0085daf6`, all three match (`state-hash.txt`) |
| Build | `npm run build` | exit 0 (`build.txt`; `build-base.txt` is the BASE build) |
| Full vitest | `npx vitest run` (PowerShell, uppercase cwd) | 136 files passed; 1664 tests passed, 1 expected fail (`full-vitest-layer1.txt`). No timeouts this run. |
| Accessibility | `URL=http://localhost:4197/ npm run a11y` | 88/88 checks passed on chromium, 0 moderate or minor findings (`a11y.txt`) |
| gl-diff | `URL=http://localhost:4197/ node benchmarks/gl-diff.mjs` | PASS: canvas vs WebGL far 0.291 %, mid 0.342 %, close 0.141 %, aurora 0.141 % (gate 0.5 %). `gl-diff-layer1.txt` |

The first gl-diff run used `127.0.0.1`, which refused the connection on this machine (the preview server answers on
`localhost`). That log was overwritten by the passing run, so only the passing run is kept.

## Frame time (tier-bench, emulated desktop GPU, quality high, n = 3, interleaved BASE then HEAD)

Close tier (work p95 is the renderer frame function; closeTier.draw is the close pass):

| Round | BASE work p95 | HEAD work p95 | Paired (HEAD minus BASE) | BASE closeTier.draw p95 | HEAD closeTier.draw p95 | Paired draw |
|---|---|---|---|---|---|---|
| 1 | 5.2 | 8.0 | +2.8 | 3.6 | 6.1 | +2.5 |
| 2 | 15.5 | 8.2 | -7.3 | 8.3 | 5.8 | -2.5 |
| 3 | 6.8 | 8.9 | +2.1 | 5.1 | 6.7 | +1.6 |

Median paired work difference +2.1 ms; largest +2.8 ms. The presented frame p95 is 16.7 to 16.8 ms in all six runs (the
60 Hz cap). Far and mid work are unchanged within noise (far 4.9 to 5.3 ms; mid 18.9 to 20.5 ms, BASE and HEAD alike).

Reading: no paired difference exceeds the N = 3 ms budget, but the evidence is n = 3, the BASE round 2 is an outlier
(15.5 ms), and HEAD is steady at 8.0 to 8.9 ms. The palette change does not alter any code path's work, so the cause is
not established. This is not a clean "no difference detected" result. Files: `tier-bench-base-r{1,2,3}.txt`,
`tier-bench-head-r{1,2,3}.txt`.

## Shots (`docs/images/art/style/palette/`)

`tools/style-palette-shots.mjs`: one grown town per run (seed `city-blocks`, Medium, start era 3, 6 or 10, run to year 30
then to year 40 at Fast, paused, centred on the first nation's capital). Each run records the mid (tile 8.6), close (25.2),
night, fire and damaged (earthquake) shots. Summaries with canvas hashes: `shots-{before,after}-era{3,6,10}.txt`.

- `before-era{3,6,10}-{mid,close,night,fire,damaged}.png` are HEAD `ad2e514` (port 4198 build in a temporary worktree).
- `after-era{3,6,10}-{...}.png` are layer 1 (port 4197).
- `*-night.png` (`before-era{3,6,10}-night.png`, `after-era{3,6,10}-night.png`) are TOOL MOCK-UPS, not renders. The map has no night: no renderer reads `TINTS.night`, so the map is never dimmed. The tool composites the dormant constant at alpha 0.40 onto the canvas to show what it would do. The files are kept; read them as mock-ups.
- `fx-before-after.png`: every fx sprite, one row each, left HEAD and right layer 1 (frame 0). Row order and names:
  `fx-before-after-rows.txt`.

The zoom loop stops within 5 % of the target, so the recorded tile px (mid 8.6, close 25.2) differ from the targets (8, 24).
Shots are emulated desktop (headless Chromium), not a device.

## Known limits

- Open sea is darker, not clearer. The ocean mid is `#143864` (ΔE 18.97). Inside the saved window (L 0.30 to 0.60, S 0.50 to 0.80), no teal or cyan candidate that is lighter and more saturated than the old ocean reaches 15 ΔE (best 14.45); the options that do clear 15 are a blue or a darker teal grey. See "Ocean colour: results and owner options" below. The shallow water carries the clearer blue (`#8fd6f2` mid).

- The grass mid is a bright lime (`#b4f05c`, ΔE 15.77 to its nearest nation). Within the grass-like window (hue 75 to 120, L 0.40 to 0.70, S 0.35 to 0.70; `green-search-fix5.txt`), none of the 489,425 greens reaches 15 ΔE. The best is `#bccd97` at 14.9956 (`fix5-checks.txt`), a pale sage with S 0.35. The shipped lime has S 0.83 (`fix5-checks.txt`), which is outside that window: it is more saturated than any green the window allows near 15. The brighter lime keeps the rule and reads as sunny; the owner may find it too bright.
- The map has no night. `TINTS.night` is dormant (no consumer). The night test checks the constant only.
- Nation distance is 15 ΔE only for the mid shade (the spec rule). Other shades of grass, sand, snow and ocean sit closer to some nations (table below). The spec does not ask for those, but the owner should see them at the gate.

## Fix round 1 (owner-review rulings)

**Night.** The map has no night. `TINTS.night` has one reference in the code (its definition), so it is dormant. The
night test is now titled as a constant check (`dormant TINTS.night constant ...`), not a rendered-output check. The two
`*-night.png` files are mock-ups (see Shots). The alpha change (0.45 to 0.40) changes only a constant nothing reads.

**Ocean.** Moved to "Ocean colour: results and owner options" (its history list holds the fix-1 claims). The ocean mid stays `#143864`.

**Minimum ΔE to every shade** (the test checks the mid only, and the test is unchanged). Full table with the nearest
nation: `measures-allshades-fix1.txt`.

| Ground | shade 0 | shade 1 | shade 2 (mid) | shade 3 | shade 4 |
|---|---|---|---|---|---|
| grass | 20.09 | **6.37** | 15.77 | 15.42 | 20.72 |
| sand | 12.28 | **7.67** | 19.42 | 22.99 | 24.02 |
| snow | **10.46** | 12.84 | 20.80 | 24.72 | (no shade 4; 4-shade ramp) |
| ocean | 27.05 | 22.22 | 18.97 | 9.95 | **4.48** |

Bold entries are under 15. The spec test does not cover them, and the owner should look at them at the gate.

**Water key `w`.** `w` is `#081a38` (the `waterDeep` shade 1). It is darker than the ocean ramp's own dark shade `#0a1d3e`
(all three channels are lower: 08 < 0a, 1a < 1d, 38 < 3e). It does not put an outline on the water: the outline is the darkest shade of a ramp, and `w`
equals no ramp's darkest (`waterDeep` shade 0 is `#040c1c`, ocean shade 0 is `#0a1d3e`), so `w` is not an outline key.
The 8-px terrain sprites have no outline rule (style bible section 6 applies outlines at the close tier only), and the
close lint passes, so nothing breaks.

**Tests.** `labOf` is checked directly against sRGB white (L 100, a 0, b 0) and red (L 53.24, a 80.09, b 67.20), so the
ΔE test rests on a verified conversion.

## Fix round 2 (re-review)

No palette change this round. Evidence only, and one correction to fix round 1.

**Neon, ocean and waterDeep searches.** Moved to "Ocean colour: results and owner options" (numbers, files and history are there).

**Typos fixed.** Written as "all three channels are lower": `w` `#081a38` against `#0a1d3e` (08 < 0a, 1a < 1d, 38 < 3e).
tsc: `fix2-tsc.txt` records `tsc exit 0`. The command was `npx tsc --noEmit` (run from the repo root, output redirected to the file, then the exit code appended). The fix-1 log `fix1-tsc.txt` is empty and its exit code was not recorded; `fix2-tsc.txt` (exit 0) covers the same tree, because fix round 2 changed no source file.

## Fix round 3 (documentation only, 2026-12-17)

Superseded by fix round 4. Its ocean claims, files and gate list are in "Ocean colour: results and owner options" (history list).

## Ocean colour: results and owner options

No palette change is made here. The ocean mid is `#143864` (layer 1). The choice of ocean colour is the owner's and is still open. Every number below comes from a saved file in this folder (named in brackets). The earlier step-4 and step-2 grids were too coarse for ceilings; the numbers below use every RGB value (step 1) and the exact thresholds from `#1d4f8c`.

**Rules.** (a) CIEDE2000 at least 15 from every `CIV_COLORS` entry (`src/civilizations/civ.ts`). (b) RGB distance at least 24 from the lake mid `#5aa6d2` and the waterDeep mid `#0a2040`. (c) "Lighter and more saturated than `#1d4f8c`" means L above 0.33137 and S above 0.65680 (both strict; the old values from `#1d4f8c`).

**Maths check.** The CIEDE2000 helper in `fix4-scripts/dE.mts` (same formulas as `deltaE2000` and `labOf` in `tests/rendering/palette.test.ts`) gives 2.0425 for the Sharma pair and 18.97 for `#143864` (`ocean-recheck-fix4.txt`, checks 1 and 2).

### Measured ceilings (`ocean-ceilings-fix4.txt`)

- Teal and cyan (hue 170 to 215), lighter and more saturated than `#1d4f8c`, inside L 0.30 to 0.60 and S 0.50 to 0.80: **highest ΔE 14.45** (`#168894`). **0 of 260,092 pass** (`ocean-ceilings-fix4.txt` B; the same count in `ocean-hue-breakdown-fix5.txt`). (A and B)
- Teal and cyan, same hues and window, any lightness and saturation: 201 pass. The highest is **16.42** (`#26736f`, L 0.30, S 0.50). All 201 are darker (L 0.3000 to 0.3176) and less saturated (S 0.5000 to 0.6471) than `#1d4f8c` (L 0.33137, S 0.65680), so none fails rule (c) by being lighter and more saturated (`ocean-hue-breakdown-fix5.txt`). (A)
- Blue and teal (hue 170 to 230), lighter and more saturated, inside the window: 114 pass. The highest is **15.39** (`#1d368d`, L 0.3333, S 0.659). All 114 are blue, with hue from 224.286 to 230.000 (`ocean-hue-breakdown-fix5.txt`). The margins are small: L is only 0.002 above the old value and S 0.002 above it. (C)
- With no L or S cap, teal and cyan that are lighter and more saturated reach 24.69, but only as near-white (`#feffff`, L 0.998). The cap decides this ceiling, not water. Neon `#04fcfc` reaches 17.31 (`neon-candidate-fix2.txt`), which is not water (see rejected below). (B2)

### Options for the owner's gate (`ocean-gate-fix4.txt`; swatch `docs/images/art/style/palette/ocean-swatch-gate-fix5.png`)

**Cut rule (fix 5).** One option per colour family: the highest ΔE in each family (blue `#1d368d`, teal grey `#247878`, deep blue `#243478`), plus `#1c3490`, which stays because the fix-2 pick and the owner's gate list name it. Current, old and neon are listed as reference or rejected. `#287878` is merged with `#247878`. Near-duplicates are not listed: `#1d358d` 15.35, `#1d378d` 15.34, `#1d348d` 15.32 (`ocean-ceilings-fix4.txt` C; `ocean-hue-breakdown-fix5.txt`), and `#1c368e` 15.34 (`ocean-gate-fix4.txt`; dropped from this table in fix round 5).

| Option | Hex | Min ΔE (nearest nation) | Lighter and more saturated than `#1d4f8c`? | Notes |
|---|---|---|---|---|
| Current (layer 1) | `#143864` | 18.97 (`#3f6e8c`) | no, darker (L 0.24) | Kept in the palette now. Largest margin. |
| Blue | `#1c3490` | 15.02 (`#6e3fd1`) | yes | Margin 0.02. The fix-2 pick, kept as the named exception to the cut rule. |
| Blue | `#1d368d` | 15.39 (`#6e3fd1`) | yes, barely | Highest blue in the window (the blue family's highest ΔE). |
| Teal grey | `#247878` | 15.34 (`#3c9e8a`) | no, darker (L 0.31) and less saturated (S 0.54) | Merged with `#287878`: 15.31 (`#3c9e8a`), ΔE 0.35 from `#247878` and RGB 4 apart, so they look the same. |
| Deep blue | `#243478` | 17.45 (`#5560c8`) | no, darker (L 0.31) | A waterDeep candidate in fix 2 (not adopted there). Passes the ocean rules. |
| Old (reference) | `#1d4f8c` | 12.00 (`#3f6e8c`) | (the reference) | FAILS 15 ΔE. |
| Rejected | `#04fcfc` (neon cyan) | 17.31 (`#2fb3b3`) | yes | REJECTED: not water. It passes the numbers. |

The owner decides between three kinds of answer: keep the dark ocean (`#143864`, large margin); a blue that is lighter and more saturated (`#1c3490` to `#1d368d`, 15.02 to 15.39 ΔE, so margins of 0.02 to 0.39 above 15); or a darker teal grey (`#247878` or `#287878`, which fails the lighter-and-more-saturated goal). No option is recommended here.

### Files (fix 4, 2026-12-17)

- `ocean-recheck-fix4.txt`: checks against saved values (eight reproduced), the fix-1 range (`#188c9c` reproduced at 13.72), the top five lighter-and-more-saturated candidates on the step-4 grid, and the missing fields for `#183894` (14.78, nearest `#5560c8`, hue 225, S 0.72, L 0.34).
- `ocean-ceilings-fix4.txt`: ceilings A, B, B2, C (full RGB grid).
- `ocean-gate-fix4.txt`: the gate table and pairwise ΔE.
- `docs/images/art/style/palette/ocean-swatch-gate-fix4.png`: the fix-4 swatch. It has no `#1d368d` cell, so it does not match the table; superseded by the fix-5 swatch below.
- Fix 5 (2026-12-17): `docs/images/art/style/palette/ocean-swatch-gate-fix5.png` (seven cells, exactly the table rows; the neon cell is marked REJECTED); `ocean-hue-breakdown-fix5.txt` (hue histograms and the flag split for the 114 blues and 201 teal); `green-search-fix5.txt` (grass-like greens); `fix5-checks.txt` (every number quoted in the fix-5 text); `fix5-scripts/` (`dE.mts`, `breakdown5.mts`, `green5.mts`, `swatch5.mts`, `checks5.mts`).
- `fix4-scripts/`: `dE.mts` (CIEDE2000 and CIELAB), `fix4.mts` (recheck and gate table), `ceil4b.mts` (ceilings), `swatch4.mts` (swatch). Run from the repo root with `npx tsx`. Scripts are evidence only and are not part of the build (`tsconfig.json` does not include `docs/`).

### History of this search

One line per superseded claim (date and round, what was claimed, what replaced it). Nothing here is deleted; the original evidence files are unchanged.

- 2026-12-16, layer 1 (`b584ebd`), STYLE-BIBLE §3: "a lighter natural teal or cyan ocean measured at most 14.35" → 14.45 is the window ceiling (`#168894`, step 1); `#208894` (14.35) is not the top.
- 2026-12-16, layer 1, Known limits: "Open sea is darker, not clearer ... None reached 15" → still darker; "none" was true only for the teal window at fix 1. Blues that clear 15 were found in fix 2 (`#1c3490`) and confirmed on the full grid (`#1d368d`, 15.39).
- Fix round 1 (`6e030e2`): "Natural teal and cyan top out at about 14.3 (`#208894`, S 0.64, ΔE 14.35)" → the window ceiling is 14.45 (`#168894`).
- Fix round 1: "Best candidate that is lighter and more saturated than `#1d4f8c`: `#188c9c`, ΔE 13.72" → the value reproduces (`ocean-recheck-fix4.txt`), but it is not the best; `#168894` (14.45) is higher. Both fail 15.
- Fix round 1: "no candidate reaches 15, so the current ramp is kept" → superseded in fix round 2 (neon `#04fcfc` 17.31 and blue `#1c3490` 15.02 pass the numbers). The ramp is still kept, for the reasons in the owner's gate.
- Fix round 1: "Min ΔE (current, candidate, `#208894`): 18.97, 13.72, 14.35" and the swatch `ocean-swatch-current-vs-candidate-fix1.png` → values reproduced; kept as the fix-1 record. The candidate in that swatch fails 15.
- Fix round 1, correction in fix round 2: "The fix-1 text said no candidate reaches 15. That was too strong" → stands; the full grid shows the blue family clears 15 (up to 15.39).
- Fix round 2: "104 candidates pass; lighter and more saturated: one, `#1c3490`" (`ocean-search-fix2.txt`, step-4 grid) → on the full grid, the same window has 114 passing blues; `#1c3490` is one of them, not the only one.
- Fix round 2: "Teal-leaning (hue 215 or less) passing candidates: none" → wrong (fix round 3 said two on the step-4 grid). On the full grid, 201 teal candidates pass in the window; all 201 are darker (L 0.3000 to 0.3176) and less saturated (S 0.5000 to 0.6471) than `#1d4f8c` (`ocean-hue-breakdown-fix5.txt`); none is lighter and more saturated.
- Fix round 2: "Full search: `ocean-search-hue215-fix3.txt`" → that file is a top-10 list from a step-4 grid, not a full search. `ocean-search-fix2.txt` is a top-15 list and a top-5 list, also not a full search. The full grid is `ocean-ceilings-fix4.txt`.
- Fix round 2: "Neon `#04fcfc` ... rejected as not water" → kept; the reason is now in the gate table.
- Fix round 2: "waterDeep best `#243478`, ΔE 17.45, not adopted" → kept as gate option "Deep blue".
- Fix round 3 (`22e715e`): "Only two teal pass (`#247878` 15.34, `#287878` 15.31); the search is `ocean-search-hue215-fix3.txt`" → step-4 result only; superseded by the full-grid count of 201 (window) and the 0 that are lighter and more saturated.
- Fix round 3: "Top-5 marks: `#1c3090` 14.97, `#1c3890` 14.96, `#183494` 14.78, `#183894` 14.78" (`ocean-top5-marked-fix3.txt`) → values reproduced; `#183894` fields (nearest, hue, S, L) are now in `ocean-recheck-fix4.txt`. The saved file is unchanged.
- Fix round 3: gate swatch `ocean-swatch-gate-fix3.png`, three cells (old, current, blue), with a short owner gate list → superseded in fix round 4 by `ocean-swatch-gate-fix4.png`, which holds seven cells: current, `#1c3490`, `#1c368e`, `#247878` (with `#287878` noted), `#243478`, old `#1d4f8c` and neon. Its gate table listed `#1d368d`, but the swatch has no cell for it. Fix round 5 replaced it with `ocean-swatch-gate-fix5.png` (seven cells, exactly the table rows). The fix-3 and fix-4 files stay as they were.
- Fix round 3: owner gate list "Teal-grey `#247878` passes at ΔE 15.34 but is darker and less saturated" → kept; `#287878` is merged with it (ΔE 0.35 apart).
- Fix round 3: "Blue `#1c3490` passes at ΔE 15.02, margin 0.02, and is a blue, not teal" → kept; the margin is still 0.02, and two blues with more margin are in the table.
- Fix round 3: "Files this round: `ocean-search-hue215-fix3.txt`, `ocean-top5-marked-fix3.txt`, `ocean-swatch-gate-fix3.png`" → kept as the fix-3 record.
- Fix round 3: tsc note ("`fix1-tsc.txt` is empty and its exit code was not recorded; `fix2-tsc.txt` records exit 0") → unchanged; `fix2-tsc.txt` is the record, as in fix round 2.
- Fix round 4 (2026-12-17, documentation only): the ocean text of fix rounds 1 to 3 moved into this history, and this section replaces it. No palette, test or source file changed.
- Fix round 5 (2026-12-17, documentation only): swatch matched to the table (`ocean-swatch-gate-fix5.png`); `#1c368e` removed from the table under the cut rule; the hue breakdown (`ocean-hue-breakdown-fix5.txt`) replaces the "hue 216 to 230" and "darker and less saturated" wording with exact ranges and counts; the grass limit line now cites `green-search-fix5.txt` (the old "14.6" claim is superseded: the grass-like window's best is 14.9956); no palette, test or source file changed.
