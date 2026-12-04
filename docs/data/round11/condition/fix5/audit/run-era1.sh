#!/bin/bash
cd "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/wt-abl" || exit 1
CHECKPOINT="/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/audit/ckpt-era1" npx tsx scripts/condition-audit.ts 6 300 128 1 > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/audit/audit-era1.log" 2>&1
echo done > "/c/Users/jviol/AppData/Local/Temp/claude/1a355c93242dd724/160e87cf-1706-4801-bec2-47571465e7ca/scratchpad/f5diag/audit/AUDIT1-DONE"
