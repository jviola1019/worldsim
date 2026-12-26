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

Measured on the dev machine (Windows 11, AMD Ryzen 9 5900HX, 16 logical cores; Node v25.8.2; Playwright 1.65.2 Chromium), with nothing heavy running. This is **not** the 4-vCPU Xeon of the sections above. Build: `npm run build`, served by `npx vite preview --port 4196`. Each run is a Large (256²) world in era 10 at Fast speed, then normal speed while measuring.

**Scripts:** `node benchmarks/tier-bench.mjs desktop|phone [--gpu]` (presented frames from in-page `requestAnimationFrame` deltas, 10 s per tier after a 2 s settle) and `node benchmarks/soak.mjs --minutes 30 [--paused]` (camera cycles far, mid, close and a pan, one step every 20 s; heap after a forced GC each minute, with the HUD's population and nation count as a world-size proxy). Raw output: [`data/round11/perf/`](data/round11/perf/).

**Which mode is the budget evidence: the GPU-backed desktop run.** Default headless Chromium here draws WebGL with SwiftShader (software). The probe that found this read the renderer string of a fresh WebGL context. With `--use-angle=d3d11 --enable-gpu-rasterization --ignore-gpu-blocklist` the same probe reads an NVIDIA GPU. The GPU run is closest to a player. The WebGL string shows the GPU process is active, but it does not prove the 2D game canvas is GPU-accelerated; `chrome://gpu` was not readable in headless mode.

**Emulation, not hardware.** The phone rows are emulated: 412×823, DPR 1.75, touch, and CDP CPU throttling ×4 on this desktop CPU. Label them "emulated (412×823, ×4 CPU)". They were measured with the default launch in the first run, software GL (inferred from the default launch; not recorded in that run), and were not re-run in GPU mode. Nothing here is a physical phone.

**Tile sizes (stderr, not in the files):** desktop far 3.2, mid 9.4, close 43.3 px per tile (same in both desktop modes); phone far 1.2, mid 8.6, close 40.1. The desktop "far" tier is above the renderer's far threshold of 2.6 px per tile, because the minimum zoom is clamped by the map fit.

**Soak gates (controller ruling, confirmed by the owner on 2026-12-10).** The owner's "30-minute heap growth under 10%" did not hold in the unpaused runs measured: `baseline-soak30.txt` (printed means 24.1 / 15.6 MB; ratio 1.54 computed), `baseline-soak30-proxy.txt` (25.1 / 15.6 MB; 1.61 computed) and `after-soak30.txt` (1.538 raw). It is therefore applied as two gates, both with the rule "mean of the last 5 minutes < 1.10 × the mean of the first 5", plus no pageerror or crash:
1. **Leak gate (`--paused`):** the sim is paused and only rendering runs; the rule is applied to heap MB.
2. **Per-person gate (unpaused, Fast):** the rule is applied to heap MB per million people (the HUD population).

Each soak prints both ratios when the population proxy is readable; the RESULT line reflects the mode's gate. The owner confirmed both gates on 2026-12-10 in place of the raw 10 % rule.

### Desktop, GPU-backed (budget evidence) — `baseline-desktop-gpu.txt`

```
tier=far p50=16.7 p95=33.4 max=83.3 fps=43.0 frames=430
tier=mid p50=33.3 p95=50.0 max=99.9 fps=26.9 frames=269
tier=close p50=16.7 p95=16.8 max=83.3 fps=58.5 frames=585
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16
renderer=ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Laptop GPU (0x000024DD) Direct3D11 vs_5_0 ps_5_0, D3D11) launch=gpu (d3d11 flags)
profile=desktop emulated desktop 1920×1080
```

### Desktop, default launch — `baseline-desktop.txt`

Two runs of the same configuration. Their close and mid numbers differ by more than the tier-to-tier gaps, so run-to-run variance is large. First run (commit `cef8bae`, software GL (inferred from the default launch; not recorded in that run)):

```
tier=far p50=33.3 p95=33.4 max=116.8 fps=34.4 frames=344
tier=mid p50=50.0 p95=66.7 max=133.4 fps=18.7 frames=187
tier=close p50=16.7 p95=33.4 max=116.6 fps=41.5 frames=415
```

Rerun (the file in `data/round11/perf/`; its `renderer=` line records SwiftShader, the software GL):

```
tier=far p50=33.3 p95=33.4 max=116.6 fps=34.2 frames=342
tier=mid p50=50.0 p95=50.1 max=166.7 fps=21.3 frames=213
tier=close p50=16.7 p95=16.8 max=133.4 fps=56.9 frames=569
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16
renderer=ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver) launch=default
profile=desktop emulated desktop 1920×1080
```

### Phone, emulated (412×823, ×4 CPU) — `baseline-phone.txt` — software GL (inferred from the default launch; not recorded in that run)

```
tier=far p50=33.3 p95=83.3 max=416.6 fps=27.0 frames=270
tier=mid p50=150.0 p95=200.0 max=216.7 fps=6.9 frames=69
tier=close p50=133.3 p95=216.7 max=616.7 fps=6.9 frames=69
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16
profile=phone emulated (412×823, ×4 CPU)
```

On the desktop, mid is the slowest tier in every run (fps 18.7 to 26.9). This was recorded, not investigated; it is a question for the zoom-tier work.

### Soak, unpaused (30 minutes) — `baseline-soak30.txt` — software GL (inferred from the default launch; not recorded in that run)

The world simulates during this run. This file predates the world-size proxy, so it has no population column.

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

**Result: fail** (`RESULT fail`, exit 1). Heap rose from 15.6 MB (mean of the first 5 minutes) to 24.1 MB (mean of the last 5), a ratio of 1.55 against the 1.10 limit. No pageerror or crash.

### Soak, paused control (30 minutes) — `baseline-soak30-paused.txt` — software GL (inferred from the default launch; not recorded in that run)

Same world setup and camera cycle, with the sim paused before the cycle starts, so only rendering runs.

```
machine=AMD Ryzen 9 5900HX with Radeon Graphics         cores=16 profile=desktop minutes=30 sim=paused
minute=1 heapMB=11.8 tier=close people=8.6M nations=10
minute=2 heapMB=12.1 tier=far people=8.6M nations=10
minute=3 heapMB=12.0 tier=pan people=8.6M nations=10
minute=4 heapMB=12.0 tier=mid people=8.6M nations=10
minute=5 heapMB=11.9 tier=pan people=8.6M nations=10
minute=6 heapMB=12.0 tier=close people=8.6M nations=10
minute=7 heapMB=12.3 tier=far people=8.6M nations=10
minute=8 heapMB=12.0 tier=pan people=8.6M nations=10
minute=9 heapMB=12.1 tier=mid people=8.6M nations=10
minute=10 heapMB=12.0 tier=pan people=8.6M nations=10
minute=11 heapMB=12.1 tier=close people=8.6M nations=10
minute=12 heapMB=12.4 tier=far people=8.6M nations=10
minute=13 heapMB=12.0 tier=pan people=8.6M nations=10
minute=14 heapMB=12.2 tier=mid people=8.6M nations=10
minute=15 heapMB=12.1 tier=pan people=8.6M nations=10
minute=16 heapMB=12.3 tier=close people=8.6M nations=10
minute=17 heapMB=12.4 tier=far people=8.6M nations=10
minute=18 heapMB=12.1 tier=pan people=8.6M nations=10
minute=19 heapMB=12.2 tier=mid people=8.6M nations=10
minute=20 heapMB=12.1 tier=pan people=8.6M nations=10
minute=21 heapMB=12.2 tier=close people=8.6M nations=10
minute=22 heapMB=12.5 tier=far people=8.6M nations=10
minute=23 heapMB=12.1 tier=pan people=8.6M nations=10
minute=24 heapMB=12.2 tier=mid people=8.6M nations=10
minute=25 heapMB=12.1 tier=pan people=8.6M nations=10
minute=26 heapMB=12.3 tier=close people=8.6M nations=10
minute=27 heapMB=12.5 tier=far people=8.6M nations=10
minute=28 heapMB=12.1 tier=pan people=8.6M nations=10
minute=29 heapMB=12.3 tier=mid people=8.6M nations=10
minute=30 heapMB=12.2 tier=pan people=8.6M nations=10
heap first5=12.0 MB last5=12.3 MB ratio=1.026
RESULT pass reason=no pageerror or crash; heap mean(last 5) < 1.10 x mean(first 5)
```

**Result: pass** (`RESULT pass`, exit 0). Heap stayed between 11.8 and 12.5 MB (first 5 mean 12.0, last 5 mean 12.3, ratio 1.03). The population stayed at 8.6M and 10 nations.

**What the comparison shows:** with the sim paused and population flat at 8.6M, the same camera work shows no heap growth, so the rendering path shows none here. With the sim running, heap grows as population grows (see the proxy run above: heap rose 1.6 times while population rose 2.4 times), which is consistent with heap tracking simulated world state. That is still an inference: the proxy run is GPU-backed and the paused control is software GL, so the two are not matched, and no run holds population fixed while the sim runs.

### Soak, unpaused with world-size proxy, GPU-backed (30 minutes) — `baseline-soak30-proxy.txt`

Same camera cycle, the sim running. This run has the population and nation columns from the HUD, and its own launch line (`launch=gpu (d3d11 flags)`).

```
{open('docs/data/round11/perf/baseline-soak30-proxy.txt',encoding='utf8').read().rstrip(chr(10))}
```

**Result under the leak gate: not applicable** (this run is unpaused; the heap ratio of 1.61 is printed, not gated). Heap rose from 15.6 MB (first 5 minutes) to 25.1 MB (last 5). No pageerror or crash.

**Result under the per-person gate: pass** (re-evaluated from the file, the same arithmetic as `soak.mjs`). Heap per million people went from 1.25 MB at minute 1 to 0.97 MB at minute 30; the mean of the first 5 minutes is 1.169 and of the last 5 is 1.015, a ratio of 0.869 against the 1.10 limit. The file as recorded said `RESULT fail` because the script at that time gated on raw heap; the per-person gate is the controller's rule for this mode.

**Heap against world growth:** heap rose 1.6 times while population rose 2.4 times (10.6M to 25.7M), so heap per million people fell from 1.25 MB to 0.97 MB; this run is not a control, because the world and the renderer change together and its GPU launch differs from the software-GL paused control.

The readout placement check (Show frame rate on, 412×823 and 1920×1080) is in the task report. It is not part of these numbers.

## R11 Foundations (Part 2.1, measured at Tasks 11a and 12)

**Verdict: the frame budget is NOT met** on the emulated phone at any tier, and not on desktop mid (software or GPU, in at least one run). Desktop GPU far and close sit at the vsync line (16.7–16.8 ms). Auto stayed at **Low** in every run, so every "Auto" number below is the Low path; High was not measured for work or bake. This is recorded as OPEN in [VALIDATION §R11 Part 2.1](VALIDATION.md#r11-part-21-foundations) and is the owner's hand-off item, not a satisfied target.

**Machine and profiles.** AMD Ryzen 9 5900HX with Radeon Graphics, 16 logical cores, Windows 11 (the same dev machine as the baseline above; shared with other processes, and the same tier moved 110 to 150 ms work p95 between runs). Desktop software = default launch (SwiftShader). Desktop GPU = `--gpu` (`--use-angle=d3d11 --enable-gpu-rasterization --ignore-gpu-blocklist`; NVIDIA GeForce RTX 3070 Laptop GPU). **Phone = emulated** 412×823, DPR 1.75, touch, CDP CPU ×4 on this desktop. Emulated, not physical-device testing.

**Columns.** `p50`/`p95` = presented rAF interval (ms). `work p95` = the renderer's `frame()` CPU time (`data-frame-p95`, the quality guard's input). `bake p95` = close-chunk bake time (`data-bake-p95`; sticky once set, so a far-tier value can be a startup bake). Budgets: 16.7 ms desktop, 33 ms phone. "–" = the baseline predates the work/bake/quality hooks.

### Desktop, software (SwiftShader, default launch), Auto

| tier | build | run | p50 | p95 | work p95 | bake p95 | quality |
|---|---|---|---|---|---|---|---|
| far | baseline | – | 33.3 | 33.4 | – | – | – |
| far | after-T11a | r1 / r2 | 16.7 / 16.7 | 16.7 / 16.7 | 1.1 / 1.1 | n/a | low |
| mid | baseline | – | 50.0 | 50.1 | – | – | – |
| mid | after-T11a | r1 / r2 | 33.3 / 33.3 | 50.0 / 50.0 | 25.3 / 25.6 | n/a | low |
| close 40 px | baseline | – | 16.7 | 16.8 | – | – | – |
| close 40 px | after-T11a | r1 / r2 | 16.7 / 16.7 | 33.4 / 16.8 | 17.2 / 8.0 | 2.60 / 2.40 | low |

Not re-measured after Task 12 (Task 12 ran the GPU and phone benches only). Sources: `baseline-desktop.txt`, `after-desktop.txt` (with `-r1`/`-r2`).

### Desktop, GPU-backed (D3D11, RTX 3070), Auto

| tier | build | run | p50 | p95 | work p95 | bake p95 | quality |
|---|---|---|---|---|---|---|---|
| far | baseline | – | 16.7 | 33.4 | – | – | – |
| far | after-T11a | r1 / r2 | 16.7 / 16.7 | 16.8 / 16.7 | 1.3 / 1.1 | 16.00 (startup) / n/a | low |
| far | after-T12 (79891ed) | r1 / r2 | 16.7 / 16.7 | 16.7 / 16.8 | 1.6 / 1.1 | 14.80 / 3.40 | low |
| mid | baseline | – | 33.3 | 50.0 | – | – | – |
| mid | after-T11a | r1 / r2 | 16.7 / 16.7 | 33.4 / 33.4 | 28.3 / 25.0 | 16.00 (stale) / n/a | low |
| mid | after-T12 (79891ed) | r1 / r2 | 16.7 / 16.7 | **33.3 / 16.8** | 17.5 / 13.4 | 14.80 / 3.40 | low |
| mid | after-T12 fix round (50c23b4) | r1 | 16.7 | **33.4** | 23.4 | 5.90 | low |
| close 40 px | baseline | – | 16.7 | 16.8 | – | – | – |
| close 40 px | after-T11a | r1 / r2 | 16.7 / 16.7 | 16.8 / 16.8 | 12.8 / 10.6 | 2.70 / 2.30 | low |
| close 40 px | after-T12 (79891ed) | r1 / r2 | 16.7 / 16.7 | 16.8 / 16.8 | 5.5 / 9.2 | 2.30 / 2.20 | low |
| close 40 px | after-T12 fix round (50c23b4) | r1 | 16.7 | 16.8 | 7.7 | 5.40 | low |
| close-floor 18.5 px | after-T11a | r1 / r2 | 33.2 / 16.7 | 33.4 / 16.8 | 28.7 / 15.4 | 3.00 / 2.10 | low |

Sources: `baseline-desktop-gpu.txt`; `after-desktop-gpu.txt` and `after-desktop-gpu-closefloor.txt` (with `-r1`/`-r2`); `t12-after-desktop-gpu-r1.txt`, `-r2.txt`; `t12/fix1-desktop-gpu.txt`. The close-floor row for T11a is also in the T11a task report. The desktop 16.8 ms close p95 is the vsync interval (16.7 ms), so it is at the budget line, not under it.

### Phone, emulated (412×823, DPR 1.75, ×4 CPU), Auto

| tier | build | run | p50 | p95 | work p95 | bake p95 | quality |
|---|---|---|---|---|---|---|---|
| far | baseline | – | 33.3 | 83.3 | – | – | – |
| far | after-T11a | r1 / r2 | 33.3 / 33.3 | 66.7 / 83.3 | 48.8 / 58.8 | n/a | low |
| far | after-T12 (79891ed) | r1 / r2 | 33.3 / 33.4 | 100.0 / 83.2 | 67.2 / 58.2 | n/a | low |
| far | after-T12 fix round (50c23b4) | f1 / f2 | 66.6 / 66.7 | 133.3 / 150.0 | 106.4 / 103.3 | n/a | low |
| mid | baseline | – | 150.0 | 200.0 | – | – | – |
| mid | after-T11a | r1 / r2 | 100.0 / 150.0 | 150.1 / 216.6 | 78.2 / 117.6 | n/a | low |
| mid | after-T12 (79891ed) | r1 / r2 | 100.0 / 83.4 | 150.1 / 133.3 | 76.1 / 63.9 | n/a | low |
| mid | after-T12 fix round (50c23b4) | f1 / f2 | 133.3 / 150.0 | 216.6 / 216.7 | 108.9 / 110.6 | n/a | low |
| close 40 px | baseline | – | 133.3 | 216.7 | – | – | – |
| close 40 px | after-T11a | r1 / r2 | 83.3 / 83.3 | **133.3 / 150.0** | 93.7 / 132.5 | 28.20 / 19.90 | low |
| close 40 px | after-T12 (79891ed) | r1 / r2 | 116.6 / 83.3 | **166.7 / 116.7** | 94.5 / 67.7 | 30.40 / 19.00 | low |
| close 40 px | after-T12 fix round (50c23b4), HEAD | f1 / f2 | 100.1 / 133.3 | **183.2 / 200.0** | 119.8 / 128.5 | 61.30 / 55.60 | low |
| close-floor 18.5 px | after-T11a | r1 / r2 | 149.9 / 100.0 | **200.0 / 166.7** | 136.2 / 111.3 | 20.60 / 25.30 | low |
| close-floor 18.5 px | after-T12 (79891ed) | r1 / r2 | 133.3 / 133.4 | **166.7 / 183.3** | 107.0 / 95.4 | 28.40 / 31.30 | low |
| close-floor 18.5 px | after-T12 fix round (50c23b4) | f1 / f2 | 183.3 / 150.0 | **266.7 / 200.0** | 134.2 / 106.9 | 47.10 / 52.80 | low |

Sources: `baseline-phone.txt`; `after-phone.txt` and `after-phone-closefloor.txt` (with `-r1`/`-r2`); `t12-after-phone-r1.txt`, `-r2.txt` (build 79891ed, cuts 1 and 2); `t12/fix1-phone-r1.txt`, `fix1-phone-r2.txt` (each file holds the `phone-f*` run and the `phone-closefloor-f*` run; the same-session control for build 0a38786 is in `t12/README.md`: close 283.3 and close-floor 283.4 ms presented). The control was measured under heavier load than the earlier Task 12 runs, so the fix-round rows are not directly comparable with the rows above them.

**Read the phone rows with the noise in mind.** Two runs per configuration is a small sample. Close work p95 was 110.3 ms before the cuts and 94.5 / 67.7 ms after them (build 79891ed), which is inside the run-to-run spread. The throttle commit (50c23b4) did not clearly reduce closeTier.draw (the README's reading: within noise), and close bake p95 was 55 to 61 ms in its runs against 19 to 30 ms in the 79891ed runs; session differences were not controlled, so no conclusion is drawn from that gap.

### Per-pass breakdown (Task 12, work p95 in ms)

Before the cuts (`t12/README.md`, one run each, `t12-breakdown-phone.txt`, `t12-breakdown-desktop-gpu.txt`):

| pass | phone close 40 px | phone close-floor | desktop-gpu mid |
|---|---|---|---|
| ground | 79.6 | 100.4 | 15.4 |
| overlay | 43.1 | 47.7 | 13.1 |
| closeTier.draw | 22.1 | 31.5 | 0.0 (no close) |
| walkers | 12.3 | 17.2 | 5.9 |
| all others | < 3 each | < 3 each | < 1 each |

After the two Low-only cuts (ground terrain bake budget 1, overlay sweep a quarter; build 79891ed): phone close ground 30.6 / 30.5; overlay 51.1 / 37.7 (no clear gain on phone); closeTier.draw 31.4 / 22.0 (not cut in this build). Desktop-gpu mid ground 15.4 to 5.3 / 4.8; overlay 13.1 to 0.1 / 0.1.

The third cut (a Low-only close-bake throttle, 2 s between rebakes of a dirty, already-baked chunk) is in HEAD. Its runs are the fix-round rows above, and they did not show a clear gain. The per-pass `closeTier.draw` in those runs was 30.4 / 38.1 ms (phone close) against 46.9 ms in the same-session control.

### Soaks (`benchmarks/soak.mjs`, `--gpu`, Fast speed)

| run | result | measure | source |
|---|---|---|---|
| 30 min, `--paused` (leak gate) | **PASS** | heap mean(last 5) / mean(first 5) = 1.036 (12.8 MB to 13.2 MB) | `after-soak30-paused.txt` |
| 30 min, unpaused (per-person gate) | **PASS** | heap per million people 1.170 to 1.177, ratio 1.005; raw heap ratio 1.538 is printed, not gated (population 6.5 M to 22.6 M) | `after-soak30.txt` |
| 120 min, unpaused, r1 | **FAIL** at minute 44 | `locator.click: Timeout 30000ms exceeded` on `Show capital`; no pageerror | `after-soak120.txt`; root cause in `diag-soak60.txt` and `colony-cap/` |
| 120 min, unpaused, r2 | **fail** at minute 59.6 (year 148): Playwright click timed out waiting for a navigation the app never started; machine shared with other work (year 101 at minute 30 vs 298 in r1); colony era not reached (`after-soak120-r2.txt`) | – | – |
| 120 min, unpaused, r3 (`1d8122c`, idle machine) | **PASS**: 120 minutes, years 12 to 1197 | no pageerror or crash; heap 14.5 → 42.0 MB, population 12.4 M → 48.3 M (peak about 49.7 M), 54 nations at the end | `after-soak120-r3.txt` |

**Root cause of the 120-minute failure.** The bench clicked the most populous entry in the Nations list. At minute 44 that was a landless independent space colony with no capital, 29.1 M people. The sim caused it: `src/future/space.ts` compounded colony population with no cap (pre-existing, not from Foundations). The headless probe showed colony population 287.44 M at year 480 before the fix. After Task 13 (logistic growth toward a habitat cap) it is 13.47 M, and the largest single colony is 27.68 M before and 1.51 M after (`docs/data/round11/colony-cap/README.md`). The 60-minute diagnostic run (`diag-soak60.txt`) failed the same way at minute 44.5 with 246.0 M people and 12 nations in the HUD. The fix is a sim change, so the soak numbers above are the **pre-Task 13** runs; the r2 soak is the first run at a0e3c46.

**Why the per-person gate.** The owner's "heap growth under 10 %" cannot hold for a world whose population grows fast in 30 minutes: in `after-soak30.txt` it goes from 12.4 M (minute 1) to 22.6 M (minute 30), about 1.8 times, and in the proxy run from 10.6 M to 25.7 M (2.4 times). So the gate is heap per million people (owner-confirmed 2026-12-10). The leak gate is the paused soak.

### Low notes (final review)

- **Working-building smoke is skipped at Low.** `layers/animated.ts` (`if (view.quality === 'low') continue`) drops the smoke of working factories, mills and smithies everywhere at Low, not only in the close tier. The plan listed only the close-tier smoke; this is extra scope, recorded here (final-review M-1).
- **Player and disaster map changes skip the Low rebake wait (final-review I-3, fixed for these sites).** A dirty from `markTileUrgent` (powers, undo, the disaster strike in `environment.ts` `triggerDisaster` — player or natural — catastrophes, nuclear) sets a per-chunk urgent flag (`sim.chunkUrgent`, a render hint like `chunkDirty`); `CloseLayer` rebakes an urgent chunk at once. **Routine map changes still wait up to 2 s at Low** (`LOW_REBAKE_MS`): urban growth, fire spread and other environment ticks, trade, war, settlement and condition call `markTile`, and that path is still throttled. This is an owner-visible lag at Low, not a fix for it.

### Not measured (stated so nobody reads it as done)

- High quality work and bake (Auto never left Low on this machine).
- Desktop software after Task 12, and a physical phone of any kind.
- The 5-minute pan and zoom tour the spec lists (the pan checks are 5 s and 2 s e2e windows; see VALIDATION).
- Why r2 failed at minute 59.6 (a Playwright navigation wait under load) is still not established. r3 at `1d8122c` on an idle machine passed the full 120 minutes; one pass on one machine, not a flake rate.

## R11 owner follow-ups: frame budget (2026-12-10 to 13, branch `r11-followups2`)

Evidence: `docs/data/round11/owner-1210/perf/`. Base = `90a4d25` (Foundations merged), head = `d3fda5b`. Both production
builds served by `vite preview`; `node benchmarks/tier-bench.mjs phone` (emulated 412×823, DPR 1.75, ×4 CPU,
SwiftShader) and `node benchmarks/tier-bench.mjs desktop --gpu` (1920×1080, RTX 3070 Laptop, D3D11). Runs interleave
base and head (phone 3 pairs, desktop 2 pairs), because the machine carries 48–62 % load from other applications.
This is emulation, not a phone.

### What changed (render only; the sim state is unchanged by these commits)

| Commit | Root cause found by profiling | Change |
|---|---|---|
| `2ad0ffd` | The overlay repainted every dirty zone on the whole map in a burst every 0.4 s; ground rebaked terrain chunks every frame at Low | Overlay zones repaint only in view (±1 chunk); Low waits 2 s before rebaking a terrain chunk |
| `9bae0e3` | Vegetation values wobbling across the look thresholds (40, 70, 150, 200) dirtied 1,304 chunks in 10 s | The drawn look (`Sim.vegShown`) changes only past an 8-point margin around each threshold |
| `ea3d2cb` | The remaining overlay work still arrived in bursts | At most 3 (Low) or 8 (High) changed zones a frame; a mode change still repaints everything at once |

### Results (p95 of presented frame intervals, ms; range over the pairs)

| Tier | Phone base | Phone head | Overlay pass p95, base → head | Desktop GPU base | Desktop GPU head |
|---|---|---|---|---|---|
| far | 133–150 | 100–117 | 80–88 → 6–8 | 16.7–16.8 | 16.7–16.8 |
| mid | 200 | 150–200 | 74–76 → 4.5–6 | 50.0 | 33.4–50.0 |
| close | 167–200 | 150–183 | 64–69 → 4–7 | 16.8 | 16.8 |

Phone render work p95 at close: 100.4 ms (base, r3) against 64.5 ms (head, r3). Desktop mid work p95: 28.8 against
21.6–23.4 ms; the remaining mid cost is ground (10.1 ms) and walkers (9.0 ms).

**Budget verdict: still NOT MET** on the emulated phone at every tier (target p95 ≤ 33 ms) and on desktop mid (target
16.7 ms). Desktop far and close hold one vsync.

### Where the phone frame goes now (CPU profile, head, close tier, 12.5 s, `profile-phone-close.txt`)

- Simulation step 25 % (`settlementMonthly` 10.5 %, herds 5.8 %, construction planning 5.2 %).
- Rendering 31 % (close-chunk draw 16 %, close bakes 10 %, people and animals 7 %).
- Native browser work 41 % (software raster and compositing; `Commit` is 1,483 of 4,954 ms in a 5 s trace).

No single pass dominates any more. On the main thread, the simulation alone takes about a quarter of a 117 ms frame,
so the emulated-phone budget cannot be reached by trimming passes. The remaining levers are architectural: run the
simulation in a Web Worker (it also removes the year-start spikes from the frame), and cut raster cost (fewer, larger
draws, or a WebGL ground). Both are owner decisions; neither was started.

## R11 WebGL renderer (Task 10, measured 2026-12-15, branch `r11-webgl-art`)

Interleaved A/B, 3 rounds per renderer, `BENCH_RENDERER=canvas|webgl node benchmarks/tier-bench.mjs <profile> --gpu`
(raw output and stderr in `docs/data/round11/webgl/ab-*`, run order in `run-log.txt`). Each run fails unless the 2D
canvas reports the requested backend. The bench reads `data-renderer` on the 2D canvas, which is set once at construction (the launch choice), so it does not detect per-frame backend changes such as a mid-run context loss. The committed raw files print that value as `drawn=`; from fix round 1 the label is `selected=` (renamed, same value, no rerun).
Machine: AMD Ryzen 9 5900HX, RTX 3070 Laptop GPU (D3D11 via ANGLE, `--gpu`), Windows 11. Same run shape as the
Foundations tables (Large 256² world, era 10, Fast then normal speed).

**Target (spec Validation 4): desktop `--gpu`, mid p95 at most 16.7 ms. Met: WebGL 16.7 / 16.7 / 16.7 ms over three
rounds; Canvas 33.4 / 33.4 / 33.4 ms.** No performance lever was applied, so no profile-driven commit was needed.

### Desktop, GPU-backed (`--gpu`, 1920×1080), interleaved A/B

| tier | renderer | p50 (r1 / r2 / r3) | p95 (r1 / r2 / r3) | work p95 (r1 / r2 / r3) |
|---|---|---|---|---|
| far | Canvas | 16.7 / 16.7 / 16.7 | 16.8 / 16.7 / 16.7 | 2.3 / 2.2 / 2.1 |
| far | WebGL | 16.7 / 16.7 / 16.7 | 16.7 / 16.7 / 16.8 | 3.6 / 3.4 / 3.8 |
| mid | Canvas | 33.3 / 33.3 / 33.3 | 33.4 / 33.4 / 33.4 | 21.8 / 21.9 / 21.3 |
| mid | WebGL | 16.7 / 16.7 / 16.7 | **16.7 / 16.7 / 16.7** | 12.8 / 11.6 / 12.6 |
| close 40 px | Canvas | 16.7 / 16.7 / 16.7 | 16.8 / 16.7 / 16.8 | 9.3 / 8.6 / 7.4 |
| close 40 px | WebGL | 16.7 / 16.7 / 16.7 | 16.7 / 16.8 / 16.7 | 6.6 / 5.9 / 7.9 |

16.7 ms is one vsync interval, so the far and close rows sit on the budget line for both renderers; the mid row is
where the renderers differ. The `work p95` column is the renderer's own frame function (`data-frame-p95`), so the
WebGL mid frame has 4 to 5 ms of headroom in work terms (12.8, 11.6 and 12.6 ms of 16.7). Close-tier bake p95 (`data-bake-p95`, sticky once set) was 5.9 / 8.3 / 6.1 ms
for Canvas and 5.9 / 6.6 / 5.5 ms for WebGL (r1 / r2 / r3). The far and mid rows show a startup bake of 5.3 to 21.9 ms (WebGL 16.3 / 6.0 / 21.9; Canvas 5.3 in r2, otherwise not set): a one-off value kept by the hook, not a per-frame cost.

**Quality was Low in every run, for both renderers** (`data-quality`). Auto's guard dropped to Low at startup on this
machine, as in the Foundations runs. These numbers are the Low path. High was not measured.

### Phone, emulated (412×823, DPR 1.75, touch, CDP CPU ×4), `--gpu` launch

Emulated, not a device. The WebGL context here is the host GPU (ANGLE D3D11 on the RTX 3070, the same `renderer=` line as
the desktop runs), so this is **not** a SwiftShader result. The ×4 CPU throttle applies to the page's JavaScript and
draw submission. Auto keeps Canvas only on software GPUs (SwiftShader, llvmpipe). Real phones normally have hardware GPUs,
so Auto picks WebGL there; what a real phone gains is unmeasured. Reported, not a target.

| tier | renderer | p50 (r1 / r2 / r3) | p95 (r1 / r2 / r3) | work p95 (r1 / r2 / r3) |
|---|---|---|---|---|
| far | Canvas | 50.0 / 33.4 / 33.4 | 83.3 / 66.6 / 83.2 | 25.9 / 18.5 / 18.1 |
| far | WebGL | 50.0 / 66.6 / 50.1 | 83.3 / 100.0 / 83.4 | 30.4 / 30.1 / 29.1 |
| mid | Canvas | 83.4 / 83.3 / 66.7 | 133.3 / 116.7 / 100.1 | 65.8 / 69.6 / 55.3 |
| mid | WebGL | 66.7 / 83.3 / 50.0 | 116.7 / 133.3 / 100.0 | 56.6 / 63.7 / 53.2 |
| close 40 px | Canvas | 83.3 / 66.6 / 66.7 | 133.3 / 99.9 / 116.7 | 79.0 / 77.0 / 74.2 |
| close 40 px | WebGL | 66.6 / 66.7 / 66.7 | 116.6 / 116.7 / 116.6 | 69.7 / 78.5 / 70.9 |

Reading: the emulated phone misses the 33 ms budget at every tier with either renderer. WebGL is not faster here
(far is slower under the throttle; mid and close are within the run-to-run spread). The close-tier work is mostly the
close-chunk bake (46–70 ms bake p95 at ×4 CPU), which WebGL does not change: the bake is still 2D canvas work.

### Real phone

**Real phone: pending, read with Settings → Show frame rate on the live site.** Nothing in this table is a device
measurement.

### What the numbers do not say

- Only desktop mid is a target, and it is met on this one machine with one GPU. Other GPUs are not measured.
- The desktop run is the default Auto path after the guard drops to Low; High quality is not in the table.
- At the time of this table the aurora was drawn in the GL pass; since 2026-12-25 it is a painted disaster (next section).
- The pixel-diff gate (VALIDATION §R11 WebGL) compares paused frames only. Frame times here are sim-running runs.

## R11 Disasters: painted pictures (2026-12-26, branch `r11-disasters`)

Files: `docs/data/round11/disasters/gate/frames.txt` and `painters.txt`. The machine and the method are those of the WebGL section, live build `8d8cf8b`
against `5b52e3f`, one browser at a time, three runs of each in turn. Emulated desktop, not a device.

| | live | new |
|---|---|---|
| Shown frames, 95th percentile, far / mid / close | 16.7 to 16.8 ms at each | 16.7 to 16.8 ms at each |
| Frames a second, far / mid / close | 58.9–59.3 / 57.1–58.6 / 58.5–58.9 | 59.2–59.3 / 58.4–58.9 / 59.1–59.6 |
| Work of a frame at mid with a storm, 95th percentile, mean of six samples | 17.7 ms (13.5 to 21.2) | 18.6 ms (15.2 to 22.0) |
| The same without a storm | 17.4 ms (15.3 to 20.3) | 17.3 ms (15.4 to 19.8) |

- The storm costs about 1 ms more than the old sprites (+0.9; limit 1 ms). The samples of one build differ by much more than that.
- One whole picture takes 0.4 to 14.2 ms (`npx tsx benchmarks/disaster-paint.ts`), more than the 4 ms of the design for large disasters. The stage paints
  about 3 ms in a frame and goes on in the next one; below 30 frames a second the share grows with the length of the frame, so that a slow device sees movement.
- Not measured: a real phone.
