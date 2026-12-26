# Proof runs of ENGINE_VERSION 0.7.0: disasters that follow the land, and five late eras

What changed in the simulation since 0.6.0: floods run along rivers over low land, tsunamis come from the sea, tornadoes are new (by
nature and as a god power), a god's drought lasts 18 months, every disaster does its harm and says so in the news. The late eras, the
mountains, the animals' size and the smoke are pictures only: the state hash did not move with them.

**Rules, written 2026-12-26 before these runs. They are not edited to pass.** Every miss is reported with its size.

1. **Eras** (`npx tsx scripts/eras-audit.ts`). Three worlds grown from their first tribes (seeds unfold-1 to unfold-3, at most 4,000
   years) reach all fifteen eras. Ten worlds, one started at each era 1 to 10, still have living people and at least one tribe or nation
   after 30 years.
2. **Natural disasters.** Over the three grown worlds together, each of the five yearly kinds (earthquake, volcanic eruption, flood,
   storm, tornado) happens at least once, and no kind more than five times as often as the rarest of the five.
3. **Balance.** Paired comparison with the committed 0.6.0 worlds (`../presets/balance/0.6.0-era*.jsonl`): seeds 101 to 124 at start eras
   1 (300 years), 3 (150), 6 (100) and 10 (50); rules 2 to 4 in the head of `scripts/works-audit.ts`. A shown population loss of more
   than 5 % at any start era stops the change until the owner has decided. (The plan named eras 1 and 7. The committed worlds of
   0.6.0 are 1, 3, 6 and 10, so these four are used.)
4. **Every choice proves itself.** `scripts/preset-audit.ts` in full, 12 worlds an end, its own rules unchanged: all 63 pass, as on 0.6.0.
5. **Realistic worlds.** `scripts/events-audit.ts empty` (6 worlds of 1,000 years) and `era10` (6 of 300): no fiction (endings, monsters
   and horrors all 0), and floods, tornadoes and storms among the natural disasters.

Known before the runs: on six probe worlds of 200 years at 128 tiles floods and earthquakes came about equally often (200 and 205).

**Second start (2026-12-26).** The first start of rule 1 was stopped at about year 500 and its unfinished logs were not kept: the final code review
found that a tornado broke nothing on the end of a long diagonal path (11.5 % of 1,830 measured paths). Repaired before any result was
known; the rules above are unchanged. State hash after the repair (`npx tsx scripts/state-hash.ts 120`):
`91a1d54ac36c0cda / b3e69ba0df756c56 / 45a4d8f7bad987da`.

**Third start (2026-12-26).** `eras-run1/` is the second start: the ten start worlds and two of the three grown worlds had finished. **Rule 2
failed there:** no eruption in the 898 years of unfold-1 (34 earthquakes) and 3 in the 2,266 years of unfold-3 (84 earthquakes). Cause: an
eruption was drawn as often as an earthquake, but had to find a volcano in 40 random tiles, which works in 0.4 % of the draws on
128-tile worlds. This is old, not of 0.7.0. Each volcano now erupts by itself about once in 100 years (`eruptionYears`), all together at
most as often as the earth quakes; a world without a volcano has none. The rules are unchanged and everything runs again on the
repaired code. State hash: `b5aa0fe47c0b1b99 / 3fed65f36cb59c4e / 6e6eb32fb4807d19`.

**Fourth start (2026-12-26).** `eras-run2/` and `balance-run2/` are the third start; rules 1, 2 and 3 were met there. The saved worlds showed two
old faults, which the live 0.6.0 has too (same seeds: 92 of 100 towns without a home at era 15 in unfold-2):

- **Towns without homes.** At era 14 in unfold-2, 88 of 100 towns, with 3.4 of 5.6 million people, had no home. One residential tower holds a
  whole city; the planner pulled it down for a solar plant, and a full town could not build a new one. Homes are now given up only when
  the rest hold the people; a full town builds on its ruins and, for a dense home, on its outermost field.
- **Famine in the space age.** 19 to 60 % of all deaths from one saved era to the next between eras 11 and 15 (37 to 45 % over eras 12 to 15).
  Vertical farms were never built in any of these worlds: their wish did not rise with hunger, and a full town had no site for them. Now they answer hunger, where a nation serves at least a fifth of the electricity asked for.

The rising sea also takes the road, the rail and the claim with the land, and a town keeps its centre dry. Two rules are added, written after
trials of 100 years on the saved worlds and before the runs of the fourth start; rules 1 to 5 are unchanged and everything runs again:

6. **Homes.** In the saves of eras 8 to 15 of the three grown worlds, at most 5 % of the people live in towns without a single home.
7. **Famine.** In each of the three worlds, at most 25 % of all deaths between the saves of era 12 and era 15 are famine deaths.

State hash: `076b06c53a1085c4 / b14527d8e32bb8d8 / 1b74512456a15d6e`.
