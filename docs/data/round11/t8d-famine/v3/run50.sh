#!/bin/bash
# usage: run50.sh <tree-dir> <label>   (12 developed worlds, 50 years, 128 map; 4 parallel batches)
T="$1"; L="$2"; D="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/t8d/famine/v3"; O="$D/out/$L"; mkdir -p "$O"
cd "$T"
batch() { ROOT="$T" npx tsx "$D/measure.mts" 50 128 "$@" > "$O/$(echo $1 | tr ':' '-').txt" 2>"$O/$(echo $1 | tr ':' '-').err"; }
batch observer:10:famine-1 observer:10:famine-2 observer:10:famine-3 &
batch observer:10:famine-4 realistic:10:famine-1 realistic:10:famine-2 &
batch realistic:10:famine-3 realistic:10:famine-4 observer:7:famine-1 &
batch observer:7:famine-2 realistic:7:famine-1 realistic:7:famine-2 &
wait
echo done > "$O/DONE"
