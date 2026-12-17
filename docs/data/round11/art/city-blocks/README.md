# Varied city blocks (close zoom): evidence for Task 2

Scope: lots of different sizes, setbacks and alleys (`src/rendering/cityBlocks.ts`), full-width outdoor main lots
(FARM, PASTURE, PLANTATION, FISHERY, NAVAL_BASE) and their sprites (`src/rendering/art/close_industry.ts`,
`close_civic.ts` fitLot). Spec: `docs/superpowers/specs/2026-12-16-varied-city-blocks-design.md`.

Builds compared:
- **BASE** = `30bab4e` (the plan's base, before the street work), built from a temporary worktree with a node_modules
  junction (no install), served on port 4198.
- **HEAD** = `a1d007b` (lots `3e6f44c`, outdoor sprites `318a4b1`, tsc fix `a1d007b`), built with `npm run build`, served on
  port 4197 (`npx vite preview`).

## Commands and results

| Gate | Command | Result |
|---|---|---|
| Typecheck | `npx tsc --noEmit` | exit 0 (after commit `a1d007b`) |
| Full suite | `npx vitest run` (PowerShell, uppercase cwd), log `full-vitest-task2.txt` | 136 files: 129 passed, 7 failed; 1644 passed, 1 expected fail, 2 skipped, **6 failed tests, all timeouts** (no assertion failures). Started on `318a4b1`; the type-only fix `a1d007b` landed during the run (no runtime change). |
| Isolated reruns | each failing file alone, log `rerun-isolated-task2.txt` | ethos, causal2, endings, media, explorers, ledger: pass alone. **causal.test.ts "#9 religions spread across borders" still times out alone** (306 s against a 240 s limit; not an assertion). The sim does not import the render code (`grep` over `src/sim`, `civilizations`, `economy`, `world`, `persistence`: no hit), so this is load, not this change, but it is not proven green. |
| State hash | `npx tsx scripts/state-hash.ts` | `probe-a` acd2924caba1e00a, `probe-b` 33112eb57fcb1004, `probe-c` 46ab418b0085daf6: **all three match** (log `state-hash-and-build.txt`) |
| Build | `npm run build` | exit 0 (tsc + sprites:export + vite build; same log) |
| Rendering tests | `npx vitest run tests/rendering` | 31 files, 557 tests passed (before the sprite fix commit; closeArt 235/235 and cityBlocks 36/36 re-run after it) |
| gl-diff | `URL=http://127.0.0.1:4197/ node benchmarks/gl-diff.mjs` (log `gl-diff.txt`) | **PASS**. canvas vs webgl differ by more than 8/255 on: far 0.292 %, mid 0.342 %, close 0.142 %, aurora 0.141 % (gate 0.5 % each). |
| Tier-bench close A/B | `BENCH_QUALITY=high URL=... node benchmarks/tier-bench.mjs desktop --gpu`, interleaved base, head, n = 3 (files `tier-bench-{base,head}-r{1,2,3}.txt`) | **measured cost, see below** |

### Tier-bench, close tier (ms, desktop GPU, quality high)

| round | BASE work p95 | HEAD work p95 | BASE bake p95 | HEAD bake p95 | BASE presented p95 | HEAD presented p95 |
|---|---|---|---|---|---|---|
| 1 | 12.4 | 15.9 | 4.20 | 5.60 | 16.7 | 16.8 |
| 2 | 11.8 | 13.2 | 3.90 | 5.00 | 16.8 | 16.7 |
| 3 | 15.4 | 18.8 | 5.10 | 6.10 | 16.8 | 33.3 |

Work p95 medians: BASE 12.4, HEAD 15.9. Paired differences (HEAD minus BASE, same interleaved round): +3.5, +1.4, +3.4 ms.
The sign is the same in all three pairs. Bake p95 is +0.9 to +1.1 ms higher on HEAD in every round.
Presented p95 is at the vsync cap (16.7 to 16.8) in five of six runs; HEAD round 3 shows 33.3 (one missed frame at the
p95 level). Run-to-run spread on BASE alone is 11.8 to 15.4 ms.

**Conclusion:** a measured cost, not "no difference detected". The HEAD close layer does about +2 to +3.5 ms more
work at p95 on this machine (n = 3, paired). This run did not isolate the cause (candidate sources: more lots and
setback cuts per block, the back court feature, and the larger outdoor sprites). Frame time stayed at the 60 Hz cap in
five of six runs. Emulated desktop GPU only; this is not a device measurement.

## Visual evidence (docs/images/art/city-blocks/)

The same seed (`city-blocks`), Medium, start era 3 or 6, run to year 40 at Fast, paused, centred on the first nation's
capital, then wheel-zoomed to the tile size (`tools/city-block-shots.mjs`). The sim is unchanged by render-only work
(state hash above), so both builds grow the same city.
- "tiers about 3 and 6" is read as **building era tiers 3 and 6**; the start era sets the tier.
- Close zoom is the close tier (enter at 22 px per tile, `src/rendering/tiers.ts`). Shots at 25.2 px (whole town) and
  62.0 px (block detail).

| File | Build | Start era | Tile px |
|---|---|---|---|
| `before-era3-zoom62.0.png` / `after-era3-zoom62.0.png` | BASE / HEAD | 3 | 62.0 |
| `before-era6-zoom62.0.png` / `after-era6-zoom62.0.png` | BASE / HEAD | 6 | 62.0 |
| `before-era3-zoom25.2.png` / `after-era3-zoom25.2.png` | BASE / HEAD | 3 | 25.2 |
| `before-era6-zoom25.2.png` / `after-era6-zoom25.2.png` | BASE / HEAD | 6 | 25.2 |
| `outdoor-sheet-3x.png` | HEAD, 3x sheet of FARM, PASTURE, PLANTATION, FISHERY, NAVAL_BASE next to `lot.hut.a.0` | | |

Canvas hashes (sha256 of RGBA, printed by the tool at capture): before-era3-62 `9d9de966…`, after-era3-62 `a283a497…`,
after-era6-62 `5676e403…`. The shots differ by build, as expected from the lot change.

## Files in this folder

- `README.md` (this file)
- `gl-diff.txt`: gl-diff output
- `tier-bench-base-r{1,2,3}.txt`, `tier-bench-head-r{1,2,3}.txt`: close-tier A/B (raw)
- `full-vitest-task2.txt`: full suite log, with the 6 timeouts
- `rerun-isolated-task2.txt`: each failing file rerun alone
- `state-hash-and-build.txt`: state-hash probe and `npm run build` output

Images: `docs/images/art/city-blocks/` (listed above). Tool: `tools/city-block-shots.mjs`.

### Fix round 1 (controller review)

- **Where the close-tier cost lands.** The extra time is in `closeTier.draw` (close tier p95, ms, same tier-bench logs): BASE 9.1, 9.0, 11.6 against HEAD 12.3, 10.4, 14.2 for rounds 1 to 3. `closeTier.drawDetails` is 0.2 to 0.3 ms in both. The per-tile plan is cached, so the cost is in drawing the lots and sprites, not in composing the block.
- **Outdoor sheets.** `outdoor-sheet-3x.png` is the first sheet, from before the tier fix. `outdoor-all-tiers-prefix-3x.png` shows every front tier before the fix. `outdoor-all-tiers-3x.png` (fronts) and `outdoor-all-tiers-back-3x.png` (backs) show every tier after it, next to `lot.hut.a.0`.
- **gl-diff after the sprite fix:** `gl-diff-fix1.txt`. All four shots PASS; the largest canvas-vs-WebGL share is 0.342 % (mid), against the 0.5 % gate.
- **State hash after the sprite fix:** unchanged (acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6).
- **Narrowest outdoor main lot:** 22 px (tier 6, road 3), measured with `composeBlock` over every tier, road and neighbour set. Outdoor sprite bodies are 22 px, plus a 2 px cast.
