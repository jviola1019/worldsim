# Founders diagnostic: do lone people meet, and do couples raise children?

Measurement only. Nothing in `src/` was changed. Probe: `docs/data/round11/founders/meet-probe.ts`.
Raw output: `meet-probe-A.txt` (meeting, base and override), `meet-probe-B.txt` (couples and band of 10).
All runs: Realistic settings, 128 x 128 map, seeds `meet-1..20` (A) and `couple-1..20` (B).

## A. Meeting

Ten young adults (alternating woman and man) placed one per call with `applyPower('spawn_human')`, scattered
within 6 tiles of a start site. 50 years. Distance is measured between band centres once per month (600 months).

| Arm | Seeds with a pair within 2 tiles | Months with a pair within 2 tiles (of 12,000) | Merges (world-state count) | Everyone dead by year 50 |
|---|---|---|---|---|
| Base (as the code stands) | 17 / 20 | 223 (1.9 %) | 43 | 0 / 20 |
| Override (probe only) | 20 / 20 | 545 (4.5 %) | 72 | 0 / 20 |

- Base: the first close pair came in year 0 to 12 on 17 seeds; `meet-2`, `meet-4` and `meet-17` never had one.
  Merges happen on 17 seeds. Survivors at year 50 ranged from 2 to 23 people.
- Override: bands closed within 2 tiles on all 20 seeds (19 of them in year 0); 72 merges.
- The premise that bands never meet does not hold for the code as it stands. Bands do meet and merge, but
  rarely: 1.9 % of months. The override raises the rate to 4.5 %, which is still low.
- **Override, what it is and is not.** Every tick, each human band with fewer than `bandMergeSize` members aims at the
  nearest other human band within 12 tiles, and the merge pass also runs at each month start. This overwrites the
  target `chooseCamp` set, so the camp choice no longer decides where the band goes. It does **not** remove the
  crowding term inside `chooseCamp` (bands.ts:212-233): the probe cannot reach it without editing src. So "crowding is
  not applied between small human bands" is only approximated, and the numbers above measure the pull, not the
  change in crowding.
- No seed in either arm had everyone dead by year 50. The earlier `placed10` row in `merge-probe-fix2.txt` (all dead by
  year 50) used a different placement, so this table does not reproduce it; the die-off there is not general.

## B. Couples and a band of 10

One woman and one man (couple) or five women and five men (band of 10) placed on one tile, young adults (16 to 25).
300 years, scanned monthly. `births` = children whose mother or father is a founder. `childrenWhoPaired` = children
who had a spouse in any month. The `ledger*` columns are the group's civ ledger (cumulative): all deaths, famine
deaths and births in the civ.

| Arm (20 seeds each) | Founders paired | Births (children of founders) | Children who paired | Children alive at 50 | Population at 50 / 100 / 300 | Ledger deaths (300 y) |
|---|---|---|---|---|---|---|
| Couple | 19 / 20 (one never) | 0 to 13 (median 4) | **0 / 20 seeds (0 in every seed)** | 0 to 13 | 0 to 7 / 0 (19 of 20 seeds) / 0 | 2 to 15 |
| Band of 10 | 20 / 20 (pairs within the band) | 15 to 41 | 6 to 29 per seed | 15 to 41 | 15 to 72 / 20 to 201 / 35 to 5,482 | 116 to 4,611 |

Per-seed values are in `meet-probe-B.txt`.

### Answer

Couples do have children, but the line stops after one generation. A founding couple has a few births (0 to 13 over
300 years). No child of a couple ever pairs, so each generation dies out, and the population is 0 by year 100 in 19 of
20 seeds. A band of 10 keeps growing, and its children pair (6 to 29 per seed).

### Cause (file:line evidence)

The mechanism is the marriage market, not births, food or child mortality.

1. **Pairing is local to the band.** `individualMonth` receives only that band's members (bands.ts:214,
   `individualMonth(sim, b.members, ...)` inside `bandMonthly`). Single adults are collected
   from that list (demography.ts:235) and paired inside it (demography.ts:263-275). A couple is therefore a band of
   two, with no one else to pair with.
2. **Close kin never pair.** `closeKin` (demography.ts:280-285) rules out parent, child and sibling pairs. A child of
   the couple has only their own parents in the band, so the only candidate is excluded.
3. **Births need a living partnered mother.** Births occur only to a woman with a living spouse (demography.ts:237-240);
   there is no band-size term in `tfrFor` (demography.ts:119-131). So births stop when the founding mother's
   partner dies or the founders die, and her children cannot continue the line.

Ruled out by the data:
- **Births rule for minimum band size:** none exists (demography.ts:237-242 and 119-131 have no size term).
- **Child mortality:** the couple arm's total deaths are 2 to 15 in 300 years, against 0 to 13 births, so the small
  group is not losing children faster than it has them.
- **Food:** the couple arm's `ledgerFamine` is 0 in all 20 seeds.

So the cause is item 1 with item 2: the couple's children have no eligible partner. The band of 10 avoids this because
it has unrelated adults to pair with, and that is the situation the founders test has to avoid measuring as a gap.

## What this means for the founders test

- Lone people do meet at the base rate above (17 of 20 seeds had a close pair), so the premise that they never meet
  is false, though meeting is rare.
- A group of one couple cannot sustain itself under the current marriage rule, because pairing is band-local and kin
  is excluded. The founders test should expect "dies out" for small single-family groups, and it should report the
  cause as the marriage market, not as a fertility or food effect.
- Whether a fix belongs in the merge rule (joining a neighbouring band) or in the pairing rule (pairing across bands
  at a settlement or within a radius) is a design question, not something this probe decides.
