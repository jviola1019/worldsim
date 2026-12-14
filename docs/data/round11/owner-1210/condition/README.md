# Building condition re-measure after the owner follow-ups (2026-12-10)

Command: `npx tsx scripts/condition-audit.ts 6 300 128 1` (era 1) and `npx tsx scripts/condition-audit.ts 6 150 128 7`
(era 7), seeds `cond-a..f`, the same as the round-11 final audits (`../../condition/final/`).

| Commit | What it adds | Era-7 B5 per world (funded settlements) | B5 |
|---|---|---|---|
| final (`2f70a68`) | round 11 Part 1 | 0.577, 0.589, 0.611, 0.539, 0.615, 0.535 (17, 13, 12, 30, 21, 12) | PASS |
| `ea3d2cb` | Foundations, pace lock, halo, render perf | 0.577, 0.514, 0.611, 0.539, 0.615, 0.535 (17, 13, 12, 30, 21, 12) | PASS |
| `49f9990` | slow CO₂ decay | 0.551, 0.489, 0.622, 0.573, 0.492, 0.473 (19, 11, 26, 31, 30, 12) | **FAIL** |
| `240a3b4` | founders seek | identical to `49f9990` | **FAIL** |

Era 1 at `240a3b4`: B5 PASS (0.737, 0.664, 0.665, 0.707, 0.691, 0.652); B3, B4 PASS; B1, B2 not evaluable as before.
Era 7 at `240a3b4`: B1 PASS (ratio 10.51, but on 2 rushed collapses), B2 PASS (6 authoritarian nation-years), B3 PASS,
B4 PASS (worst world 1.42 %), B5 FAIL.

What the bisect shows:
- The B5 change comes from the CO₂ commit alone; the founders seek changes nothing in era-7 starts.
- Repair itself did not slow: repairs completed 83,417 (`ea3d2cb`) and 83,255 (`240a3b4`); world 0's mean condition
  is 0.570 and 0.569 at year 150.
- The funded set moved: B5 picks "funded" nations at the horizon (endpoint selection), and the warmer climate changed
  which nations those are (world 2: 12 → 26 settlements; world 4: 21 → 30). Three worlds end 0.008–0.027 below the 0.5
  line. Fix round 4 (`../../condition/fix4/`) also had one world at 0.472, so this band sits close to its line.
- Not tuned to pass. Owner question: retune repair, change the B5 selection (for example, funded over the whole run),
  or accept "near Fair".
