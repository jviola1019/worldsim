Interleaved tier-bench A/B, base 918e1fe vs head 5ee9805, desktop 1920×1080 emulation (`desktop` and `desktop --gpu`), same machine.
Run by `ab-bench.ps1` (copied here): base served from a `git archive 918e1fe` export (`ab-base/`, no `.git` in the export, so the commit is as recorded by the controller), head served from the worktree, both by `vite preview --port 4196`; the bench script is the head's `benchmarks/tier-bench.mjs` for both runs.
Order as run by the script, per round: base GPU, base SwiftShader, then head GPU, head SwiftShader; two rounds (r1, r2). `run-log.txt` lists the eight runs and their exit codes.
Files `r{1,2}-{base,head}-{gpu,sw}.txt` are UTF-8 (converted from the runner's UTF-16); `.err` files are omitted.
Conclusion: head = base within noise in every tier (close p50 16.7 GPU / 33.3 SwiftShader for both); one outlier, r1 head GPU close p95 33.3 vs base 16.8, not repeated in r2 (16.8).
Mid runs at 15–19 fps and SwiftShader close at 29–36 fps in base as well as head, so both predate Task 7.
Mid p50 flips between 50.0 and 66.7 ms (16.7 ms frame quantisation) in both builds, so a single p50 is not a reliable comparison.
The old `baseline-*.txt` was run on the same machine at a different time, under background load that was not recorded (other browser sessions were running during the Task 7 runs). Interleaving controls for that load; the baseline comparison does not.
