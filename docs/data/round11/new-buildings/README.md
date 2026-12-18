# Art Task 9: new buildings audits (2026-12-15)

Results and rules: `docs/VALIDATION.md` §R11 Art: new buildings audits.

Commits: base `ee6b31d` (art plan base); branch `7614610` (new buildings, art fix rounds); Task 9 commit `fb675f7`
(floor repair, builder reserve, ENGINE_VERSION 0.4.0, audits and docs). The census script was added in the fix round
after `fb675f7`.

Runs were made in a scratch worktree of the branch (`wt-art-branch`), which held the same code as the main checkout.
The condition audit writes into that tree's `docs/data/round11/condition/`; the copies here are from that tree.

## Commands

- Condition audit, era 7, 24 worlds: `CHECKPOINT=<dir> npx tsx scripts/condition-audit.ts 24 150 128 7`
  (`condition/era7-24w-audit.md|json`, log `condition/branch-cond-era7-24w.log`)
- Condition audit, era 1, 6 worlds: `CHECKPOINT=<dir> npx tsx scripts/condition-audit.ts 6 300 128 1`
  (`condition/era1-6w-audit.md|json`, log `condition/branch-cond-era1-6w.log`)
- Pre-reserve (floor repair only) era-7 24-world log: `condition/prereserve-era7-24w.log`; base logs:
  `condition/base-era1-6w.log`, `condition/base-era7-24w.log`
- Famine, 12 worlds x 50 years, 128 map: `docs/data/round11/t8d-famine/v5/measure.mts` run with `ROOT=<tree>`
  (batch script `scratchpad/nb/famine.sh`, not committed; this run is not reproducible from the repo). Outputs: `famine/no-reserve/` (floor repair only),
  `famine/reserve/` (with the builder reserve). Each batch file holds three worlds' `RUN` and `WORST20` lines.
- Mode audit, 12 seeds: `npx tsx scripts/mode-audit.ts industrial,islands,islands4,space_race 12`
  (`mode/branch-mode12.log`, base `mode/base-mode12.txt`)
- Events audit: `CHECKPOINT=<dir> npx tsx scripts/events-audit.ts empty` and `... era10`
  (`events/branch-events-*.log`; base `events/base-events-*.txt`)
- State hash: `npx tsx scripts/state-hash.ts` (`hash/state-hash-0.4.0.txt`)

- Census of the new types, era 1 (6 x 300) and era 7 (6 x 150), on the main checkout:
  `npx tsx scripts/census-new-buildings.ts docs/data/round11/new-buildings/census/era1-6w.json 6 300 128 1` and
  `... era7-6w.json 6 150 128 7` (outputs `census/*.json`, logs `census/*.log`). Written after `fb675f7`; the older v2 census
  (pre-floor-repair, pre-reserve) is quoted in VALIDATION only.
