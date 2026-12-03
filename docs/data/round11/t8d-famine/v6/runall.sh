#!/bin/bash
# usage: runall.sh <tree> <label>   (12-world 50y batch, natural 50y, hashes, advance 6 combos) outputs into v6/<label>
T="$1"; L="$2"; S="C:/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad"; O="$S/t8d/famine/v6/$L"; mkdir -p "$O/out" "$O/advance"
M="$S/t8d/famine/v5/measure.mts"; H="$S/t8d/famine/v2/hash.mts"
cd "$T"
( ROOT="$T" npx tsx "$M" 50 96 observer:1:hash-a observer:1:hash-b observer:1:hash-c > "$O/out/natural50.txt" 2>"$O/out/natural50.err"; ROOT="$T" npx tsx "$H" 96 god-natural:god::hash-a god-natural:god::hash-b god-natural:god::hash-c > "$O/out/hash.txt" 2>&1 ) &
batch() { ROOT="$T" npx tsx "$M" 50 128 "$@" > "$O/out/$(echo $1 | tr ':' '-').txt" 2>"$O/out/$(echo $1 | tr ':' '-').err"; }
batch observer:10:famine-1 observer:10:famine-2 observer:10:famine-3 &
batch observer:10:famine-4 realistic:10:famine-1 realistic:10:famine-2 &
batch realistic:10:famine-3 realistic:10:famine-4 observer:7:famine-1 &
batch observer:7:famine-2 realistic:7:famine-1 realistic:7:famine-2 &
for combo in "god 4" "god 7" "god 10" "realistic 4" "realistic 7" "realistic 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 6 128 > "$O/advance/advance-$1-e$2.txt" 2> "$O/advance/advance-$1-e$2.err" & done
wait
echo done > "$O/DONE"
