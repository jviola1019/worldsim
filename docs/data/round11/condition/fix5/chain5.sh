#!/bin/bash
# fix 5 measurements at HEAD (wt-cond): advance audit (default args) and hash probes, each twice for determinism
cd "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond" || exit 1
for combo in "god 4" "god 7" "god 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/advance/advance-$1-e$2.txt" 2> "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/advance/advance-$1-e$2.err" & done; wait
for combo in "realistic 4" "realistic 7" "realistic 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/advance/advance-$1-e$2.txt" 2> "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/advance/advance-$1-e$2.err" & done; wait
echo ok > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/advance/ADVANCE-DONE"
for r in 1 2; do
npx tsx docs/data/round11/condition/hash-probe.ts > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/hash/era1-run$r.txt" 2> "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/hash/era1-run$r.err"
npx tsx docs/data/round11/condition/hash-probe-era7.ts > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/hash/era7-run$r.txt" 2> "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/hash/era7-run$r.err"
done
echo ok > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/hash/HASH-DONE"
