#!/bin/bash
# usage: chain7.sh <tree (C:/... path)> <outdir (C:/... path)> <what: advance|hash|famine>
# Task 7 measurements at one tree: advance audit (default args, 3 at a time), hash probes (each run twice), famine (12 worlds, 50 years).
T="$1"; O="$2"; W="$3"; mkdir -p "$O"; cd "$T" || exit 1
if [ "$W" = advance ]; then
  for combo in "god 4" "god 7" "god 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "$O/advance-$1-e$2.txt" 2> "$O/advance-$1-e$2.err" & done; wait
  for combo in "realistic 4" "realistic 7" "realistic 10"; do set -- $combo; npx tsx scripts/advance-audit.ts $1 $2 > "$O/advance-$1-e$2.txt" 2> "$O/advance-$1-e$2.err" & done; wait
  echo done > "$O/ADVANCE-DONE"
fi
if [ "$W" = hash ]; then
  for r in 1 2; do
    npx tsx docs/data/round11/condition/hash-probe.ts > "$O/hash-era1-run$r.txt" 2> "$O/hash-era1-run$r.err"
    npx tsx docs/data/round11/condition/hash-probe-era7.ts > "$O/hash-era7-run$r.txt" 2> "$O/hash-era7-run$r.err"
  done
  echo done > "$O/HASH-DONE"
fi
if [ "$W" = famine ]; then
  M="docs/data/round11/t8d-famine/v5/measure.mts"
  batch() { ROOT="$T" npx tsx "$M" 50 128 "$@" > "$O/$(echo $1 | tr ':' '-').txt" 2>"$O/$(echo $1 | tr ':' '-').err"; }
  batch observer:10:famine-1 observer:10:famine-2 observer:10:famine-3 &
  batch observer:10:famine-4 realistic:10:famine-1 realistic:10:famine-2 &
  batch realistic:10:famine-3 realistic:10:famine-4 observer:7:famine-1 &
  batch observer:7:famine-2 realistic:7:famine-1 realistic:7:famine-2 &
  wait
  echo done > "$O/FAMINE-DONE"
fi
