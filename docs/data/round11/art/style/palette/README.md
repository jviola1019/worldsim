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

- Open sea is darker, not clearer. This is a known gap against the spec goal "water a clearer blue". The ocean mid went from `#1d4f8c` to `#143864`, and `waterDeep` to `#0a2040`, because of the 15 ΔE rule. Fix round 1 tried once more for a clearer, cyan or teal ocean. None reached 15 (see Ocean below), so the current ramp is kept. The shallow water carries the clearer blue (`#8fd6f2` mid).
- The grass mid is a bright lime (`#b4f05c`). Natural greens can't clear 15 ΔE from the nation greens (the best
  mid-saturation green found reached 14.6). The brighter lime keeps the rule and reads as sunny; the owner may find it too
  bright.
- The map has no night. `TINTS.night` is dormant (no consumer). The night test checks the constant only.
- Nation distance is 15 ΔE only for the mid shade (the spec rule). Other shades of grass, sand, snow and ocean sit closer to some nations (table below). The spec does not ask for those, but the owner should see them at the gate.

## Fix round 1 (owner-review rulings)

**Night.** The map has no night. `TINTS.night` has one reference in the code (its definition), so it is dormant. The
night test is now titled as a constant check (`dormant TINTS.night constant ...`), not a rendered-output check. The two
`*-night.png` files are mock-ups (see Shots). The alpha change (0.45 to 0.40) changes only a constant nothing reads.

**Ocean (open sea must be clearer).** Tried once more, with the hue moved toward cyan and teal, lighter and more saturated
than `#1d4f8c` (HSL S 0.66, L 0.33). Constraints: at least 15 CIEDE2000 to every `CIV_COLORS` entry, the look-alike
separation of at least 24 RGB units from `lake` and `waterDeep`, and 3:1 outline contrast. Search over hues 170 to 230
degrees, lightness 0.30 to 0.60:
- Neon cyan (`#04fcfc`, ΔE 17.31) passes the numeric tests (see fix round 2) and is rejected as not water. A blue, `#1c3490`, reaches 15.02 (fix round 2 correction).
- Natural teal and cyan top out at about 14.3 (`#208894`, S 0.64, ΔE 14.35), less saturated than the current ramp.
- Best candidate that is lighter and more saturated than `#1d4f8c`: **`#188c9c`, ΔE 13.72** (S 0.73, L 0.35, hue 187).

Result: **no candidate reaches 15, so the current ramp is kept** [SUPERSEDED in fix round 2: neon `#04fcfc` reaches 17.31 and blue `#1c3490` reaches 15.02; see fix round 2] (`ocean` mid `#143864`, ΔE 18.97). The best candidate is
on the swatch for the owner: `docs/images/art/style/palette/ocean-swatch-current-vs-candidate-fix1.png` (top row the
current ocean ramp; bottom left the current mid `#143864`; bottom right the candidate `#188c9c`). Full per-nation ΔE:
`ocean-candidates-de.txt`. Min ΔE (current, candidate, `#208894`): 18.97, 13.72, 14.35. No shots were retaken, because
the palette did not change.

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

**Neon cyan `#04fcfc` measured (not adopted).** The ruling is that a neon cyan brighter than the shallows is not water, so it
is not adopted. Its numbers are recorded in `neon-candidate-fix2.txt`:
- ΔE 17.31 (nearest nation `#2fb3b3`), so it passes the 15 ΔE rule.
- RGB distance 128.7 from the lake mid `#5aa6d2` and 289.4 from the waterDeep mid `#0a2040` (both need at least 24, so both pass).
- Outline contrast 15.26 (the candidate ramp is `[#0a1d3e, #0f2c58, candidate, 50 % and 80 % toward white]`, so the darkest is unchanged and passes 3:1).
- L* 90.2, against 82.0 for the waterShallow mid `#8fd6f2`, so it is lighter than the shallows.

Its rejection is therefore on the not-water judgement alone. It passes every numeric test. The column is in
`ocean-candidates-de-fix2.txt` (new file; the fix-1 table is unchanged) and in the new swatch
`docs/images/art/style/palette/ocean-swatch-candidates-fix2.png` (cells: current ocean mid, `#188c9c`, `#1c3490`, neon
`#04fcfc`, waterShallow mid). The fix-1 swatch is unchanged.

**Ocean and waterDeep searches (saved).** One range for both ramps: hue 170 to 230, lightness 0.30 to 0.60, saturation 0.50
to 0.80, on a step-4 RGB grid (10,864 candidates each). Files: `ocean-search-fix2.txt`, `waterDeep-search-fix2.txt`.
- Ocean: 104 candidates pass (ΔE at least 15 to every nation, RGB at least 24 from the lake mid and the waterDeep mid).
  Lighter than `#1d4f8c` (L above 0.33) and more saturated (S above 0.66): **one**, `#1c3490`. It is a blue (hue 228, L 0.34,
  S 0.67), not teal. Its ΔE is 15.02 (nearest `#6e3fd1`), a margin of only 0.02. Per-nation ΔE: `ocean-candidate-blue-de-fix2.txt`.
  Teal-leaning (hue 215 or less) passing candidates: **two** (corrected in fix round 3; the earlier "none" was wrong): `#247878` (ΔE 15.34) and `#287878` (ΔE 15.31). Both are darker (L 0.31) and less saturated (S 0.54 and 0.50) than `#1d4f8c`, so they fail the lighter-and-more-saturated test. Full search: `ocean-search-hue215-fix3.txt`.
- WaterDeep: 104 candidates pass (RGB at least 24 from the lake mid and the ocean mid). Best by minimum ΔE: `#243478`, ΔE 17.45
  (nearest `#5560c8`, hue 229, L 0.31, S 0.54), 25.9 from the ocean mid and 155.0 from the lake mid. Its L 0.31 is lighter than
  the ocean mid `#143864` (L about 0.24), so a deep ramp with it would break the rule that deep water is darker than the ocean.
  Not adopted for that reason.

**Correction to fix round 1.** The fix-1 text said no candidate reaches 15. That was too strong. A deep blue, `#1c3490`, reaches
15.02 and is lighter and more saturated than `#1d4f8c`. The teal and cyan result (at most 14.35 for natural teal) still holds.
The current ramp is kept in this round. Whether `#1c3490` should replace the ocean mid is a decision for the controller and
owner: it passes the numbers, but it is a blue and the margin is only 0.02.

**Typos fixed.** Written as "all three channels are lower": `w` `#081a38` against `#0a1d3e` (08 < 0a, 1a < 1d, 38 < 3e).
tsc: `fix2-tsc.txt` records `tsc exit 0`. The command was `npx tsc --noEmit` (run from the repo root, output redirected to the file, then the exit code appended). The fix-1 log `fix1-tsc.txt` is empty and its exit code was not recorded; `fix2-tsc.txt` (exit 0) covers the same tree, because fix round 2 changed no source file.

## Fix round 3 (documentation only, 2026-12-17)

No palette, test or source file changed. No evidence file was overwritten; new files are listed below.

**Hue 215 or less search (correction).** The fix-2 claim "Teal-leaning (hue 215 or less) passing candidates: none" was
wrong. Re-run, saved to `ocean-search-hue215-fix3.txt`: 8,148 candidates (hue 170–215, L 0.30–0.60, S 0.50–0.80, RGB step 4),
**2 pass** (min ΔE ≥ 15 and ≥ 24 RGB from the lake mid `#5aa6d2` and the waterDeep mid `#0a2040`):
`#247878` (ΔE 15.34, nearest `#3c9e8a`, L 0.31, S 0.54) and `#287878` (ΔE 15.31, nearest `#3c9e8a`, L 0.31, S 0.50).
Both are darker and less saturated than `#1d4f8c`, so they fail the lighter-and-more-saturated filter. Reference: current
`#143864` has min ΔE 18.97.

**Top-5 marks.** `ocean-search-fix2.txt` is unchanged. The companion `ocean-top5-marked-fix3.txt` marks the four candidates
under 15: `#1c3090` 14.97, `#1c3890` 14.96, `#183494` 14.78, `#183894` 14.78. Only `#1c3490` (15.02) passes.

**Gate swatch.** `docs/images/art/style/palette/ocean-swatch-gate-fix3.png`, labelled, three cells: OLD `#1d4f8c` (DE 12.00,
fails near `#3f6e8c`), CURRENT `#143864` (DE 18.97, passes near `#3f6e8c`), BLUE `#1c3490` (DE 15.02, passes near `#6e3fd1`).

**For the owner's gate (decision needed, not made here).**
- Old `#1d4f8c` fails the nation-distance rule (ΔE 12.00).
- Current `#143864` passes at ΔE 18.97 (kept in layer 1).
- Blue `#1c3490` passes at ΔE 15.02, margin 0.02, and is a blue, not teal.
- Teal-grey `#247878` passes at ΔE 15.34 but is darker and less saturated, so it fails the brighter-ocean goal.
- Neon `#04fcfc` passes every number (ΔE 17.31) but is rejected as not water.

**Corrections to earlier text.** README "Result" line (fix round 1 section) and the report round-1 line are marked
SUPERSEDED in place. Neon is a column in the candidate table, not a row (wording fixed).

**tsc.** `fix1-tsc.txt` is empty and its exit code was not recorded. `fix2-tsc.txt` records `tsc exit 0` from
`npx tsc --noEmit`; fix round 2 changed no source file, so it covers the same tree.

**Files this round:** `ocean-search-hue215-fix3.txt`, `ocean-top5-marked-fix3.txt`, `ocean-swatch-gate-fix3.png` (new);
README and this report edited in place (superseded notes, corrected claims).
