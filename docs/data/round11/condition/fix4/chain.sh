#!/bin/bash
# round 11 fix 4b measurements, in order: confirmation (seed 1 at e163597 vs parent 4bf2e34), then the 12-world set at fc59c08, then at HEAD
F="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond/docs/data/round11/condition/fix4/famine-run.sh"
M="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond/docs/data/round11/condition/fix4/measure.mts"
O="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond/docs/data/round11/condition/fix4"
( cd "C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-f4-e163" && ROOT="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-f4-e163" npx tsx "$M" 50 128 observer:10:famine-1 > "$O/confirm/e163597-observer-10-famine-1.txt" 2> "$O/confirm/e163597-observer-10-famine-1.err" ) &
( cd "C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-f4-4bf2" && ROOT="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-f4-4bf2" npx tsx "$M" 50 128 observer:10:famine-1 > "$O/confirm/4bf2e34-observer-10-famine-1.txt" 2> "$O/confirm/4bf2e34-observer-10-famine-1.err" ) &
wait
bash "$F" "C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-f4-fc59" "$O/fc59c08"
bash "$F" "C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-cond" "$O/head"
echo chain-done > "$O/CHAIN-DONE"
