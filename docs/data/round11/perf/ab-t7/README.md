Interleaved tier-bench A/B, base 918e1fe vs head 5ee9805, desktop 1920×1080 emulation (`desktop` and `desktop --gpu`), same machine.
Run by `ab-bench.ps1` (copied here): base served from `ab-base/`, an export of 918e1fe made by the controller (not in the folder), head served from the worktree, both by `vite preview --port 4196`; the bench script is the head's `benchmarks/tier-bench.mjs` for both runs.
Order as run by the script, per round: base GPU, base SwiftShader, then head GPU, head SwiftShader; two rounds (r1, r2). `run-log.txt` lists the eight runs and their exit codes.
Files `r{1,2}-{base,head}-{gpu,sw}.txt` are UTF-8 (converted from the runner's UTF-16); `.err` files are omitted.
Conclusion: head = base within noise in every tier (close p50 16.7 GPU / 33.3 SwiftShader for both); one outlier, r1 head GPU close p95 33.3 vs base 16.8, not repeated in r2 (16.8).
Mid runs at 15–19.2 fps and SwiftShader close at 29–36 fps in base as well as head, so both predate Task 7.
Mid p50 flips between 50.0 and 66.7 ms (one run at 50.1; 16.7 ms frame quantisation) in both builds, so a single p50 is not a reliable comparison.
The old `baseline-*.txt` files were committed earlier (cef8bae, 15:19, and 4eb9e22, 15:58, before the Task 7 runs); their headers record no load or machine state, so the interleaving does not control for whatever differed at that time.
