# Off-world colony cap: before and after (round 11, Task 13)

Owner decision 2026-12-09: off-world colony growth is logistic toward a habitat-and-supply cap
(`BALANCE.colonyCap`, `BALANCE.colonySupplyCapBonus`), and landless colony-owning civs are labelled and counted as off-world nations.

Probe: `colony-probe.ts` (a throwaway, not committed), seed `soakprobe`, era 10, 256x256, 10 civs, 480 years, sampled every 20 years.

| Year | Before: colony pop | Before: landless civs | After: colony pop | After: landless civs |
|---|---|---|---|---|
| 300 | 0.76M | 0 | 0.49M | 0 |
| 400 | 63.07M | 1 (17.7M people) | 7.77M | 0 |
| 480 | 287.44M | 15 (264.3M people) | 13.47M | 9 (10.6M people) |

Settled population at year 480: 25.7M before, 24.9M after. Maximum single colony at year 480: 27.68M before, 1.51M after.

Nation and tribe counts are not printed by the probe, so they are not reported here.

Files: `colony-probe-soakprobe-480.txt` (before), `colony-probe-soakprobe-480-after.txt` (after).

State hash (`npx tsx scripts/state-hash.ts 120`): the three probe hashes (a, b, c) match `docs/data/round11/perf/state-hash-after.txt` exactly. No colony forms within 120 years in this seed (the first appears around year 180), so no change is expected there.

Caveat: the colony cap binds at the 500k Mars base. The after maximum (1.51M) is above the base cap because civ orbital industry raises the cap by `1 + bonus x orbitalIndustry`.
