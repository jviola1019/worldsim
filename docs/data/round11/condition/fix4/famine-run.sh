#!/bin/bash
# usage: famine-run.sh <tree> <outdir>  (round 11 fix 4b: the 12-world final2 set, 50 years, size 128, at most 4 probes at a time)
# Probe: measure.mts (copied from docs/data/round11/t8d-famine/v5). Writes <outdir>/<preset>-<era>-<seed>.txt and .err
T="$1"; O="$2"; M="$(dirname "$0")/measure.mts"; mkdir -p "$O"
cd "$T" || exit 1
run() { ROOT="$T" npx tsx "$M" 50 128 "$1" > "$O/$(echo $1 | tr ':' '-').txt" 2> "$O/$(echo $1 | tr ':' '-').err"; }
WORLDS=(observer:10:famine-1 observer:10:famine-2 observer:10:famine-3 observer:10:famine-4 realistic:10:famine-1 realistic:10:famine-2 realistic:10:famine-3 realistic:10:famine-4 observer:7:famine-1 observer:7:famine-2 realistic:7:famine-1 realistic:7:famine-2)
for w in "${WORLDS[@]}"; do
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done
  run "$w" &
done
wait
echo done > "$O/DONE"
