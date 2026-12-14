# Building condition after the owner decisions of 2026-12-14

Command: `npx tsx scripts/condition-audit.ts 6 150 128 7` (era 7) and `npx tsx scripts/condition-audit.ts 6 300 128 1`
(era 1), seeds `cond-era7-a..f` and `cond-a..f`, as in `../../owner-1210/condition/`.

## Era 7

| Commit | What it adds | B5 per world (funded settlements) | B5 |
|---|---|---|---|
| `240a3b4` (2026-12-10) | slow CO2 decay, founders seek | 0.551, 0.489, 0.622, 0.573, 0.492, 0.473 | FAIL |
| `32858f4` | rush lean ethos-only, Slow research fade, colony fates | 0.635, 0.530, 0.738, 0.615, 0.540, 0.450 (21, 11, 8, 29, 20, 12) | FAIL |
| `89d4ef8` | repair the worst affordable building | 0.591, 0.565, 0.679, 0.608, 0.607, 0.567 (21, 10, 32, 26, 27, 7) | **PASS** |

Root cause (found with the B5 diagnostic added in `32858f4`, then a probe of world `cond-era7-f` at year 150): the
planner offered only the single worst failing building for repair. When that building's type needed a good the nation
lacked (metal for tenements and universities, electronics for research laboratories), `canAfford` refused it and no
other repair was tried, so the city repaired nothing. In that world 11 of 12 funded cities had an empty build slot with
28.5 % of their buildings below the repair line; after the fix the same state starts a repair in every blocked city,
and at year 150 the share below the line is 2.84 %. No coefficient was changed.

Other bands at `89d4ef8`, era 7: B1 PASS (ratio 2.33, on 10 rushed collapses of 779), B2 reported only (superseded:
the lean no longer depends on government form), B3 PASS (1 failure, 45 transfers), B4 PASS (worst world 0.95 %).

Files: `era7-32858f4-before-fix.{md,json}`, `era7-89d4ef8-after-fix.{md,json}`.

## Era 1 at `89d4ef8`

B5 PASS: 0.733, 0.778, 0.659, 0.723, 0.730, 0.723 (settlements 33, 37, 33, 24, 13, 26; at `240a3b4` the lowest was
0.652). B1 PASS (ratio 3.90, on 6 rushed collapses of 56; before, B1 was not evaluable at era 1). B2 not evaluable (no
authoritarian or democratic nations in era-1 worlds). B3 PASS (7 failures). B4 PASS (worst world 4.09 %).
File: `era1-89d4ef8.{md,json}`.
