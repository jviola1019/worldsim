# Performance (measured)

**Environment:** 4 vCPU Intel Xeon @ 2.10 GHz, 15 GB RAM, Node 22.23.4, headless Chromium. This is **not a phone**. Treat the numbers as relative and re-run them on target hardware. Measured 2026-11-18. Baseline = commit `5571bc8`, run from a pinned git worktree; current = round 2.

## 1. Equivalent-workload comparison (same saved state, both codebases)

Both codebases load the same 256² world at year 700 (era 12, about 40M people) and simulate 4 years, timing each year. This was repeated 3 times per side. Script: `scratchpad/r2/perfcmp.mts`.

| Code | Median ms per simulated year (3 runs) | First year (includes JIT warm-up) | Worst single tick | Heap |
|---|---|---|---|---|
| Baseline | 456, 463, 419 | 586–695 | 41–44 ms | 49–59 MB |
| Current | 381, 392, 452 | 580–607 | 40–52 ms | 45–50 MB |

The median is about **9% faster**, but the ranges overlap, so this is a modest gain.

**Profile before:**
- `planConstruction`: 23.7% inclusive. Each plan scanned the town's surroundings 5 or more times, and 42% of plans had nothing affordable.
- `forRadius` scans: 16.3%.
- Army re-pathing: 6.7%.

**Changes:**
1. A tick-memoized list of each settlement's own tiles, in raster order. This preserves behavior: the same digests on 3 seeds and on this snapshot.
2. A 2-month cooldown after a planning pass that finds nothing to build.
3. Armies already marching to the chosen target keep their path.

On the snapshot's 3-year average (`scratchpad/r2/digests.ts`), these took the cost from 659 to 580 ms after change 1, and to 530 ms after changes 2 and 3.

## 2. Full runs (not equivalent workloads: the fixed model grows larger populations)

`npm run bench -- 128 900` and `npm run bench -- 256 800`, seed `bench`. Each cell is the mean ms per simulated year in that window, with the population at its end in brackets.

| Years | 128² baseline | 128² current | 256² baseline | 256² current |
|---|---|---|---|---|
| 0–100 | 16.4 (1k) | 16.6 (1k) | 42.3 (1k) | 44.7 (1k) |
| 300–400 | 42.3 (474k) | 38.9 (534k) | 102.1 (408k) | 110.6 (361k) |
| 500–600 | 93.2 (3.1M) | 81.0 (5.0M) | 169.7 (6.8M) | 163.1 (11.2M) |
| 600–700 | 127.6 (7.1M) | 103.0 (10.0M) | 337.5 (33M) | 292.9 (48M) |
| 700–800 | 179.0 (10.3M) | 118.3 (13.0M) | 514.0 (72M, era 13) | 483.0 (84M, era 14) |
| 800–900 | 206.0 (10.6M) | 124.8 (11.8M) | — | — |

Worldgen plus bootstrap took 159–165 ms on 128² and 362–414 ms on 256². The heap stayed between 22 and 152 MB. Heap growth is not monotonic, and garbage collection reclaims it.

**Regression noted:** early 256² years (300–500) are 8–11% slower in the current run. This is the population ledger bookkeeping plus a different world trajectory. It is small in absolute terms (under 20 ms per year).

## 2b. Round 5 rerun (128², 900 years)

`npm run bench -- 128 900`, seed `bench`, after the round 4–5 systems: media and AI, ethos, missions, sports, visitors, album, catastrophes, risks, nuclear, overtaking. Raw output: [`data/round5/bench-128x900.txt`](data/round5/bench-128x900.txt). This is **not an equivalent workload**: the world takes a different trajectory and grows a smaller population.

| Years | Round 2 (current column above) | Round 5 |
|---|---|---|
| 0–100 | 16.6 (1k) | 20.8 (1k) |
| 300–400 | 38.9 (534k) | 44.9 (592k) |
| 500–600 | 81.0 (5.0M) | 104.1 (2.8M) |
| 600–700 | 103.0 (10.0M) | 113.9 (3.9M) |
| 700–800 | 118.3 (13.0M) | 126.3 (5.6M) |
| 800–900 | 124.8 (11.8M) | 150.6 (6.0M) |

Worldgen plus bootstrap took 196 ms, and the heap stayed between 23 and 66 MB. **The cost per simulated year rose by roughly 10–30%** in every window, at lower populations. The new yearly systems add work in every window, the most in the modern and future eras. At 150 ms per year the simulation can run at most about 6–7 simulated years per second in the late game on this machine. It has not been measured on a phone. The 20-seed run measured a median of 32 ms per year on 96² (VALIDATION §R5).

## 2c. Close-up city layer (round 6)

`node tools/perf-closeup.mjs` measures a modern capital in Chromium with the CPU throttled ×4. This is emulation, not a phone.

| View | Median frame | p95 | Heap |
|---|---|---|---|
| Close-up (maximum zoom) | 33.4 ms | 83.3 ms | 17 MB |
| Normal map just below the threshold | 66.6 ms | 116.6 ms | 17 MB |

Detail chunks are capped at 48 (LRU) and redrawn at most 2 per frame. The base map without city buildings is capped at 48 chunks. Raw output: [`data/round6/perf-closeup.txt`](data/round6/perf-closeup.txt).

## 2d. Zone caching of the overview and overlays (round 7)

`npx tsx benchmarks/pixel-cache.ts <size> <years>` measures the CPU time of the pixel work in Node: a full rebuild against repainting only the chunks one simulated month dirtied (about one overlay refresh pass at normal speed). Renaissance start, seed `pixel-bench`. This is **not browser frame time**: `putImageData` and compositing are not included.

| Map | Dirty chunks per month | Overview: full → zones | Overlay: full → zones |
|---|---|---|---|
| 256² (256 chunks) | 42.0 (16.4%) | 1.70 → 0.43 ms | 4.14 → 1.57 ms |
| 512² (1,024 chunks) | 67.0 (6.5%) | 6.61 → 0.73 ms | 14.66 → 2.11 ms |

The saving grows with map size, because changes are local. Live overlay modes also repaint a rolling quarter of the map per pass. Raw output: [`data/round7/pixel-cache.txt`](data/round7/pixel-cache.txt).

## 3. Browser

`npm run bench:browser -- phone|desktop` measured `requestAnimationFrame` over 10 s on a fresh 128² world.

| Profile | Speed | FPS | Simulated years per second |
|---|---|---|---|
| iPhone 13 emulation | 1× | 60.0 | 0.2 |
| iPhone 13 emulation | Max | 60.0 | 10.2 (early game) |
| Desktop 1280×800 | 1× | 60.1 | 0.1 |
| Desktop 1280×800 | Max | 56.8 | 9.8 (early game) |

These figures are from round 1. In round 2, the 6-profile layout check and the e2e test ran with no console errors, but the frame-rate benchmark was not re-measured. `Simulation.advance` caps simulation work at an 8 ms budget per frame, so the frame rate stays near 60 and max speed delivers fewer simulated years per second in late eras.

## Known limits

- **Late game on 256²:** about 0.4–0.5 s per simulated year headless, which means about 2 simulated years per real second at max speed.
- **320² maps:** offered but not benchmarked.
- **Physical iOS hardware:** not profiled; **unverified**.

## R11. Baseline (before Foundations)

Measured on the dev machine (Windows 11, AMD Ryzen 9 5900HX, 16 logical cores; Node v25.8.2; Playwright 1.65.2 Chromium), alone, with nothing heavy running. This is **not** the 4-vCPU Xeon of the sections above. Build: `npm run build`, served by `npx vite preview --port 4196`. Each run is a Large (256²) world in era 10 at Fast speed, then normal speed for measuring.

**Scripts:** `node benchmarks/tier-bench.mjs desktop|phone` (presented frames from in-page `requestAnimationFrame` deltas, 10 s per tier after a 2 s settle), and `node benchmarks/soak.mjs --minutes 30` (camera cycles far, mid, close and a pan, one step every 20 s; heap after a forced GC each minute). Raw output: [`data/round11/perf/`](data/round11/perf/).

**Emulation, not hardware.** The phone rows are emulated: 412×823, DPR 1.75, touch, and CDP CPU throttling ×4 on this desktop CPU. Label them "emulated (412×823, ×4 CPU)". Nothing here is a physical phone.

**Tile sizes (stderr, not in the file):** desktop far 3.2, mid 9.4, close 43.3 px per tile; phone far 1.2, mid 8.6, close 40.1. The desktop "far" tier is above the renderer's far threshold of 2.6 px per tile, because the minimum zoom is clamped by the map fit. It is labelled by intent, not by the renderer's far regime.

Desktop (`baseline-desktop.txt`, 1920×1080, DPR 1):

```
tier=far p50=33.3 p95=33.4 max=116.8 fps=34.4 frames=344
tier=mid p50=50.0 p95=66.7 max=133.4 fps=18.7 frames=187
tier=close p50=16.7 p95=33.4 max=116.6 fps=41.5 frames=415
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16
profile=desktop emulated desktop 1920×1080
```

Phone, emulated (`baseline-phone.txt`, emulated (412×823, ×4 CPU)):

```
tier=far p50=33.3 p95=83.3 max=416.6 fps=27.0 frames=270
tier=mid p50=150.0 p95=200.0 max=216.7 fps=6.9 frames=69
tier=close p50=133.3 p95=216.7 max=616.7 fps=6.9 frames=69
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16
profile=phone emulated (412×823, ×4 CPU)
```

On the desktop, the mid tier (fps 18.7) is slower than the close tier (fps 41.5). This was recorded, not investigated; it is a question for the Foundations work on the zoom tiers.

Soak (`baseline-soak30.txt`, 30 minutes, desktop profile):

```
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16 profile=desktop minutes=30
minute=1 heapMB=12.7 tier=close
minute=2 heapMB=14.8 tier=far
minute=3 heapMB=15.6 tier=pan
minute=4 heapMB=17.4 tier=mid
minute=5 heapMB=17.3 tier=pan
minute=6 heapMB=17.4 tier=close
minute=7 heapMB=17.5 tier=far
minute=8 heapMB=17.9 tier=pan
minute=9 heapMB=18.6 tier=mid
minute=10 heapMB=18.3 tier=pan
minute=11 heapMB=18.6 tier=close
minute=12 heapMB=20.2 tier=far
minute=13 heapMB=19.7 tier=pan
minute=14 heapMB=20.0 tier=mid
minute=15 heapMB=19.9 tier=pan
minute=16 heapMB=20.7 tier=close
minute=17 heapMB=21.8 tier=far
minute=18 heapMB=21.2 tier=pan
minute=19 heapMB=21.7 tier=mid
minute=20 heapMB=21.3 tier=pan
minute=21 heapMB=21.4 tier=close
minute=22 heapMB=23.0 tier=far
minute=23 heapMB=22.6 tier=pan
minute=24 heapMB=23.6 tier=mid
minute=25 heapMB=24.2 tier=pan
minute=26 heapMB=23.0 tier=close
minute=27 heapMB=25.0 tier=far
minute=28 heapMB=24.0 tier=pan
minute=29 heapMB=23.9 tier=mid
minute=30 heapMB=24.5 tier=pan
RESULT fail reason=heap grew: mean last 5 24.1 MB >= 1.10 x mean first 5 15.6 MB
```

**Result: fail** (`RESULT fail`, exit 1). The heap rose: the mean of the last 5 minutes (24.1 MB) is 1.55 times the mean of the first 5 (15.6 MB), above the 1.10 limit. The run measured no pageerror or crash. Whether this is a renderer leak or growth of simulation state (the world keeps running at Fast speed for 30 minutes, and its history and feed grow) is **not established** by this run; a control run with the renderer idle would separate them. It is not a pass.

The readout placement check (Show frame rate on, 412×823 and 1920×1080) is recorded in the task report. It is not part of these numbers.
