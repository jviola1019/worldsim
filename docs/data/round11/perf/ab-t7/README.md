Interleaved tier-bench A/B, base 918e1fe vs head 5ee9805, desktop 1920×1080 emulation (`desktop` and `desktop --gpu`), same machine.
Order per round: base GPU, base SwiftShader, head GPU, head SwiftShader; two rounds (r1, r2); files `r{1,2}-{base,head}-{gpu,sw}.txt` in UTF-8 (converted from UTF-16); `.err` files omitted.
Conclusion: head = base within noise in every tier (close p50 16.7 GPU / 33.3 SwiftShader for both); one outlier, r1 head GPU close p95 33.3 vs base 16.8, not repeated in r2 (16.8).
Mid runs at 15–19 fps and SwiftShader close at 29–36 fps in base as well as head, so both predate Task 7.
The old `baseline-*.txt` came from a different machine state and is not a fair comparison.
