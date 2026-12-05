#!/bin/bash
# round 11 fix 4b: condition audit on both sets at HEAD. era 1: 6 worlds x 300 years; era 7: 6 worlds x 150 years.
# The audit writes docs/data/round11/condition/audit{,-era7}.{md,json}; the caller moves them into fix4/ and restores the committed files.
cd "$1" || exit 1
mkdir -p "$2/ckpt-era1" "$2/ckpt-era7"
CHECKPOINT="$2/ckpt-era1" npx tsx scripts/condition-audit.ts 6 300 128 1 > "$2/audit-era1.log" 2>&1
CHECKPOINT="$2/ckpt-era7" npx tsx scripts/condition-audit.ts 6 150 128 7 > "$2/audit-era7.log" 2>&1
echo done > "$2/AUDIT-DONE"
