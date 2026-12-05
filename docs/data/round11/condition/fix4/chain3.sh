#!/bin/bash
# round 11 fix 4b separation: merge 25a4d91 (condition + round11, without R-C1) vs HEAD, and fc59c08 (round11) for the hash probes; era-7 audit at 25a4d91.
S="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad"; F="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond/docs/data/round11/condition/fix4"; W="$S/wt-f4-merge"; R="$S/wt-f4-fc59"
cd "$W" && npx tsx docs/data/round11/condition/hash-probe.ts > "$F/separate/merge-25a4d91-hash-era1.txt" 2> "$F/separate/merge-25a4d91-hash-era1.err"
cd "$W" && npx tsx docs/data/round11/condition/hash-probe-era7.ts > "$F/separate/merge-25a4d91-hash-era7.txt" 2> "$F/separate/merge-25a4d91-hash-era7.err"
cd "$R" && npx tsx docs/data/round11/condition/hash-probe.ts > "$F/separate/fc59c08-hash-era1.txt" 2> "$F/separate/fc59c08-hash-era1.err"
cd "$R" && npx tsx docs/data/round11/condition/hash-probe-era7.ts > "$F/separate/fc59c08-hash-era7.txt" 2> "$F/separate/fc59c08-hash-era7.err"
cd "$W" && mkdir -p "$F/separate/ckpt-merge-era7" && CHECKPOINT="$F/separate/ckpt-merge-era7" npx tsx scripts/condition-audit.ts 6 150 128 7 > "$F/separate/merge-25a4d91-audit-era7.log" 2>&1
cp "$W/docs/data/round11/condition/audit-era7.md" "$F/separate/merge-25a4d91-audit-era7.md" 2>/dev/null
cp "$W/docs/data/round11/condition/audit-era7.json" "$F/separate/merge-25a4d91-audit-era7.json" 2>/dev/null
echo done > "$F/separate/CHAIN3-DONE"
