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
