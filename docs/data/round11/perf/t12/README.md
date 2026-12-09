# Task 12: cut per-frame draw work (measured)

Phone numbers are **emulated** (412x823, DPR 1.75, touch, CDP CPU x4, SwiftShader canvas). They are not physical-device results.
All benches ran alone, Auto quality (no `BENCH_QUALITY`), `URL=http://localhost:4196/`. In every run the Auto guard was at **Low**
(`data-quality=low`), so the work numbers below are Low-quality work.

## Method
- `data-pass-ms` (new hook, `renderer.ts`): work p95 per render pass, one decimal, published once a second. `PassTimes` (`frameStats.ts`)
  keeps one `FrameStats` per pass; a frame of 1000 ms or more drops its pass samples too.
- `tier-bench.mjs` prints `tier=<t> pass=<name> p95=<ms>` for each tier, slowest first.
- Commit `ab2db49` (instrumentation), `caa0735` (before breakdown, `t12-breakdown-*.txt`).

## Before breakdown (one run each)
Phone close p95 per pass (work time, ms), from `t12-breakdown-phone.txt`:

| pass | phone close 40 px | phone close-floor 18.5 px | desktop-gpu mid |
|---|---|---|---|
| ground | **79.6** | **100.4** | **15.4** |
| overlay | **43.1** | **47.7** | **13.1** |
| closeTier.draw | **22.1** | **31.5** | 0.0 (no close) |
| walkers | 12.3 | 17.2 | 5.9 |
| everything else | < 3 each | < 3 each | < 1 each |

Ranking (phone close first, then desktop mid): ground, overlay, closeTier.draw. The top pass is under 50 % of the total of
the pass p95s (ground about 47 % at close 40 px), so three passes are in scope. Frame p95 before: phone close presented 150.0 ms,
work 110.3 ms; phone close-floor presented 216.7 ms, work 144.6 ms; desktop-gpu mid presented 50.0 ms, work 31.4 ms.

A temporary sub-pass timer (not committed; numbers in `diag-subpass-phone.txt`) showed where the time goes:
the ground pass is the terrain chunk bakes (`TerrainLayer.refresh`, up to 4 a frame), the overlay pass is the zone repaints in
`OverlayLayer.update` (its `drawImage` is about 0.1 ms), and closeTier.draw is the close chunk bakes (`CloseLayer.refresh`).

## Cuts (one commit each, Low-only, Auto/High unchanged)
1. **Ground, terrain bake budget 1 at Low** (was 4 at every quality; High unchanged). Commit `8f390f1`. Test: `tests/rendering/passCuts.test.ts`
   (High budget 4, Low budget 1; recording stub on the terrain layer).
2. **Overlay, rolling sweep a quarter at Low** (`sweepSize`, `overlays.ts`; High keeps `ceil(n/4)` live and `ceil(n/16)` tile).
   Commit `79891ed`. Tests: High sizes equal the old rule for n = 0..200; Low is a quarter; `OverlayPass` passes its quality to `update`.
3. **closeTier.draw: not cut.** Its cost is the close chunk bake, and Low already bakes one a frame. No identical cull or batch
   removes the bake, and a bake policy change (how stale close chunks may be at Low) is an owner decision, not made here.

## Pixel identity (Auto/High)
`node tools/render-shots.mjs` (Task 3 method, fake clock, so the guard reads High): before (build of `caa0735`, no cuts) equals after,
for all five zooms (2.0, 8.6, 25.2, 36.2, 96.0). Hashes: `t12/before-shots.txt` and `t12/after-shots.txt`; the PNGs are local (`shots-*` is git-ignored).
Low pixels are expected to change (budget and sweep); they were not hash-checked.

## After (two runs each; `t12-after-*-r{1,2}.txt`)

| measure | before | after r1 | after r2 | target | verdict |
|---|---|---|---|---|---|
| phone close 40 px: presented p95 | 150.0 | 166.7 | 116.7 | <= 33 | missed |
| phone close 40 px: work p95 | 110.3 | 94.5 | 67.7 | | |
| phone close-floor: presented p95 | 216.7 | 166.7 | 183.3 | <= 33 | missed |
| phone close-floor: work p95 | 144.6 | 107.0 | 95.4 | | |
| desktop-gpu mid: presented p95 | 50.0 | 33.3 | 16.8 | <= 16.7 | missed (r2 is 0.1 ms over, the vsync line) |
| desktop-gpu mid: work p95 | 31.4 | 17.5 | 13.4 | | |

Per pass after (p95, ms): phone close ground 79.6 to 30.6 / 30.5; overlay 43.1 to 51.1 / 37.7 (no clear gain on phone);
closeTier.draw 22.1 to 31.4 / 22.0 (not cut); desktop-gpu mid ground 15.4 to 5.3 / 4.8, overlay 13.1 to 0.1 / 0.1.

Read this with the noise in mind: the same tier moved 110 to 150 ms work p95 across runs on this machine, so two runs per
config is a small sample. The phone target is missed: the remaining cost is the close chunk bake (closeTier.draw) and the
overlay repaints of changed zones, which the Low-only sweep cut does not touch.



