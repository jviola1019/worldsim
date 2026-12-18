# Explorers: 36-world measurement (round 11 style pass, final fix I3)

Raw per-world output behind the explorers threshold in `tests/population/explorers.test.ts` (3 of 8, worlds 0 to 7).

- `explorers-real.txt`: the current coefficients (`lighthouseFishery` 0.15, `lighthouseSeaCost` 0.85, `mintTradeCost` 0.9). TOTAL 28 of 36.
- `explorers-neutral.txt`: the same worlds with fishery 0, sea cost 1 and mint 1 (the HEAD baseline). TOTAL 29 of 36.

Each line: `world N explored=<bool> contacts=<n> pass=<bool>`. A world passes when it logs an exploration event and gains more
than 2 known civs in 40 years (islands config, seeds `audit-islands-0` to `audit-islands-35`). `contacts` is the recorded
value from the measurement run (its exact definition was in the deleted script).

Per-world flips (neutral to real): world 3 (pass to fail), 24 (pass to fail), 7 (pass to fail); world 28 and 6 (fail to pass).
Net change one world, within the pre-registered 2-world rule.

Provenance: the counting script was a scratch file (`_explorers-count.ts`) and was deleted after use, so this output is not
reproducible from the repo as committed. It was recorded in commit 1f94306 (the lighthouse and mint change, task 5). The 0-to-7
subset of the real run gives the test's 3 of 8. The neutral run reproduced the HEAD state hash (task-5 report).
