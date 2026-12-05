#!/bin/bash
T="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond"
O="$T/docs/data/round11/condition/final"
mkdir -p "$O"
cd "$T"
bash docs/data/round11/condition/task7/chain7.sh "$T" "$O/advance" advance &
bash docs/data/round11/condition/task7/chain7.sh "$T" "$O/hash" hash &
bash docs/data/round11/condition/task7/chain7.sh "$T" "$O/famine" famine &
(CHECKPOINT="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/ckA1" npx tsx scripts/condition-audit.ts 6 300 128 1 > "$O/audit-era1.stdout" 2> "$O/audit-era1.err"; echo done > "$O/AUDIT1-DONE") &
(CHECKPOINT="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/ckA7" npx tsx scripts/condition-audit.ts 6 150 128 7 > "$O/audit-era7.stdout" 2> "$O/audit-era7.err"; echo done > "$O/AUDIT7-DONE") &
wait
echo done > "$O/ALL-DONE"
