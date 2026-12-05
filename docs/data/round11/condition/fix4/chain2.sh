#!/bin/bash
# round 11 fix 4b: hash probes (era 1, era 7) and the advance audit at HEAD, default arguments; then done marker.
T="$1"; O="$2"; cd "$T" || exit 1
npx tsx docs/data/round11/condition/hash-probe.ts > "$O/hash-probe-era1.txt" 2> "$O/hash-probe-era1.err"
npx tsx docs/data/round11/condition/hash-probe-era7.ts > "$O/hash-probe-era7.txt" 2> "$O/hash-probe-era7.err"
for combo in "god 4" "god 7" "god 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "$O/advance/advance-$1-e$2.txt" 2> "$O/advance/advance-$1-e$2.err" & done; wait
for combo in "realistic 4" "realistic 7" "realistic 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "$O/advance/advance-$1-e$2.txt" 2> "$O/advance/advance-$1-e$2.err" & done; wait
echo done > "$O/CHAIN2-DONE"
