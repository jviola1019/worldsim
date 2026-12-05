#!/bin/bash
# round 11 fix 4b after the merge of round11 04f219c: famine at 04f219c and at merged HEAD (12 worlds, 50 y, size 128), condition audits,
# advance audit (default arguments), hash probes. Each stage writes its own DONE marker.
S="/tmp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad"; F="/tmp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond/docs/data/round11/condition/fix4"; W="$S/wt-cond"; B="$S/wt-f4-042"
bash "$F/famine-run.sh" "$B" "$F/post/base-04f219c" && echo ok > "$F/post/BASE-DONE"
bash "$F/famine-run.sh" "$W" "$F/post/head" && echo ok > "$F/post/HEAD-DONE"
cd "$W" && mkdir -p "$F/post/ckpt-era1" "$F/post/ckpt-era7" && CHECKPOINT="$F/post/ckpt-era1" npx tsx scripts/condition-audit.ts 6 300 128 1 > "$F/post/audit-era1.log" 2>&1
cp docs/data/round11/condition/audit.md docs/data/round11/condition/audit.json "$F/post/" 
CHECKPOINT="$F/post/ckpt-era7" npx tsx scripts/condition-audit.ts 6 150 128 7 > "$F/post/audit-era7.log" 2>&1
cp docs/data/round11/condition/audit-era7.md docs/data/round11/condition/audit-era7.json "$F/post/"
git checkout -q -- docs/data/round11/condition/audit.md docs/data/round11/condition/audit.json docs/data/round11/condition/audit-era7.md docs/data/round11/condition/audit-era7.json
echo ok > "$F/post/AUDIT-DONE"
cd "$W" && for combo in "god 4" "god 7" "god 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "$F/post/advance/advance-$1-e$2.txt" 2> "$F/post/advance/advance-$1-e$2.err" & done; wait
for combo in "realistic 4" "realistic 7" "realistic 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "$F/post/advance/advance-$1-e$2.txt" 2> "$F/post/advance/advance-$1-e$2.err" & done; wait
echo ok > "$F/post/ADVANCE-DONE"
npx tsx docs/data/round11/condition/hash-probe.ts > "$F/post/hash-probe-era1.txt" 2> "$F/post/hash-probe-era1.err"
npx tsx docs/data/round11/condition/hash-probe-era7.ts > "$F/post/hash-probe-era7.txt" 2> "$F/post/hash-probe-era7.err"
echo ok > "$F/post/HASH-DONE"
