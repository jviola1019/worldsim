# Balance checks of ENGINE_VERSION 0.5.0: factories at the edge of towns

Owner, 2026-12-23: factories "Yes, at the edge (Recommended)", with balance checks first and the results shown to the owner
before it goes live. Code under test: commit `5d7d4e8`. Before: `7c1ad09` (0.4.0, the live version).

**Rules, written 2026-12-24 before these runs. They are not edited to pass.**

1. Paired comparison (`scripts/works-audit.ts`; its rules 1 to 4 are in the head of the file): worlds 101 to 124 at start eras
   1, 3, 6 and 10, on both versions. When this file was written, 58 of the 192 worlds had run and no comparison had been made.
2. The rules version 0.4.0 had to pass (VALIDATION §R11 Art: new buildings audits), against its committed results:
   - (a) condition audit, era 7, 24 worlds x 150 years: B5 fails in no more worlds than before (0);
   - (c) famine, 12 worlds x 50 years: no nation below 0.5 of its start population at year 20;
   - (d) mode audit, 12 seeds (`industrial,islands,islands4,space_race`): no promise drops by 0.25 or more.

Worlds 1 to 4 were used to choose `worksSoilCost` (0, 4 and 8 were tried) and are not part of the comparison.
