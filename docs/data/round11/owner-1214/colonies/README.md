# Colony audit, owner decisions of 2026-12-14

`npx tsx scripts/colony-audit.ts 3 300 128`: 3 worlds (seeds colony-a..c), 128×128, era-10 start, 8 nations, 300 years,
printed every 50 years. Before = `171658a` (package upgrades); after = `89d4ef8` (colony fates + repair fix and the other
2026-12-14 changes, so histories differ for more reasons than colonies).

| Seed | Before (y300) | After (y300) |
|---|---|---|
| colony-a | 6 colonies, 0.01M people, 0 orphaned | 4 colonies, 0.01M people, 1 struck by a pandemic, 0 orphaned |
| colony-b | none | none |
| colony-c | 1 colony, 0 orphaned | 1 colony, 0 orphaned |

Reading:
- Colonies are rare at world scale on the Slow pace: none exists before year 250 in any world, and the largest is a few
  thousand people. This audit therefore exercises the new code only lightly.
- The mechanics themselves are covered by `tests/future/colonyFates.test.ts`: life without a spaceport, independent
  colonies, handover on the owner's death, and pandemic reach.
- Orphaned colonies (owner dead, colony still assigned) were 0 before and after. Before the fix that could only happen
  if an owner died while holding colonies, which did not occur in these runs either.
- One colony was reached by a pandemic in the after runs (world a), which the old code could not do.
- Pandemic counts (pandemic or engineered diseases so far) were 11/14/10 before and 16/17/12 after. Not attributed:
  the histories differ (research fade, repair, rush), and three worlds are not enough to separate causes.
