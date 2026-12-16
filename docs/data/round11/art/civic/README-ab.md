# Civic close-art A/B (Task 10, fix round 3)

## What each arm is
- **on**: the build as shipped. The 16 civic types draw their hand-drawn close sprites (`bld32.<TYPE>.<tier>.<facing>`), through `closeBuildingId` in the bake (`closeLayer.ts`, `cityLayer.ts`).
- **off**: the same source with the civic sprite set removed from the registry: `closeCivic: {}` in `src/rendering/art/index.ts` (see `ab-off-arm.patch`). The civic types fall back to the stamped sprite path, as before the civic art.

## Build commit
Both arms were built from commit **74dd0af** (`art(civic): fix round 2 ...`). The on arm is `74dd0af` as shipped. The later commit `77f1a91` is data only; the warehouse redesign came after the A/B (round 3), so it is not in these arms.

## Reproduce
1. `git checkout 74dd0af` (or a scratch worktree at that commit) and `npm ci` or junction `node_modules`.
2. On arm: `npm run build`, then `npx vite preview --port 4197 --strictPort --outDir <copy of dist> --bypass-lock`.
3. Off arm: `git apply docs/data/round11/art/civic/ab-off-arm.patch` in a second worktree, `npx vite build`, then `npx vite preview --port 4198 --strictPort --outDir <copy of dist> --bypass-lock`.
4. For each of 3 rounds: `BENCH_QUALITY=high URL=http://localhost:4198/ timeout 420 node benchmarks/tier-bench.mjs desktop --gpu > tier-bench-civic-off-r<n>.txt`, then the same with `URL=http://localhost:4197/` for `on`.
5. Read `tier=close work p95` and `bake p95` (close lines) from each file.

## Results (close zoom, desktop GPU, high, n=3 interleaved rounds per arm)
| arm | close work p95 (ms) | bake p95 (ms) |
|---|---|---|
| off | 11.0, 11.4, 8.4 (median 11.0) | 3.4, 3.6, 3.4 |
| on | 8.6, 8.4, 10.5 (median 8.6) | 3.2, 3.2, 3.7 |

Presented p95 is at the vsync cap (16.7-16.8 ms) in all six runs.

## Conclusion (softened)
No difference detected at about ±2 ms resolution (n=3 interleaved rounds per arm). A smaller cost cannot be excluded. The earlier +3 ms (5.4/5.7 to 9.4/8.0 ms) did not reproduce in this run.

## Raw-file outliers
- `tier-bench-civic-on-r1.txt`: far and mid `bake p95=11.60`. A one-off in the far and mid passes; close bake is 3.20.
- `tier-bench-civic-off-r2.txt`: far and mid `bake p95=19.70`. A one-off; close bake is 3.60.
These lines are kept as recorded and are not excluded from the close summary above.

## Files
- `tier-bench-civic-{on,off}-r{1,2,3}.txt`: raw bench output (close lines are the source of the table).
- `ab-off-arm.patch`: the exact off-arm change.
- `gl-diff-r4.txt`, `gl-diff-r5.txt`: gl-diff on the fix-round-2 and fix-round-3 builds (all PASS).
- `tier-bench-{before,after}-t10-r{1,2}.txt`, `gl-diff-t10.txt`: task-10 evidence (9410db1), restored.
- `tier-bench-{before,after}-fix1-r{1,2}.txt`, `gl-diff-fix1.txt`: fix-round-1 evidence (9394998).
