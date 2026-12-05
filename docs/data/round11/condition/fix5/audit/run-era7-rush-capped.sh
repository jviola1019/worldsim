#!/bin/bash
cd "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-abl" || exit 1
ABL_CAP=1 CHECKPOINT="/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/audit-cap/ckpt-era7" npx tsx scripts/condition-audit.ts 6 150 128 7 > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/audit-cap/audit-era7.log" 2>&1
echo done > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/audit-cap/AUDIT7-DONE"
