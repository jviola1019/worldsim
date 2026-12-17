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
- `night` is NOT a game feature: the game has no time-of-day tint (`TINTS.night` has no consumer). The tool composites
  `TINTS.night` over the canvas at alpha 0.40 to show what the tint does to the town.
- `fx-before-after.png`: every fx sprite, one row each, left HEAD and right layer 1 (frame 0). Row order and names:
  `fx-before-after-rows.txt`.

The zoom loop stops within 5 % of the target, so the recorded tile px (mid 8.6, close 25.2) differ from the targets (8, 24).
Shots are emulated desktop (headless Chromium), not a device.

## Known limits

- The ocean mid is darker than before (`#143864`, from `#1d4f8c`). Nation blues (`#5560c8`, `#3f6e8c`) sit within 12 ΔE of
  a clearer blue, so a clearer ocean could not clear 15 ΔE. The shallow water is the clearer blue (`#8fd6f2` mid).
- The grass mid is a bright lime (`#b4f05c`). Natural greens can't clear 15 ΔE from the nation greens (the best
  mid-saturation green found reached 14.6). The brighter lime keeps the rule and reads as sunny; the owner may find it too
  bright.
- No in-game night tint exists, so the night shot is a composite of the tint, not a game render.
