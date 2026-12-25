# Balance checks of ENGINE_VERSION 0.6.0: coups are a yearly chance

Why the change: the scored preset audit (`../run1`) found the world law "Rebellions" doing next to nothing. The old rule for a coup
asked for an army with over 25 % of the influence, unhappier than −0.25, under rulers below 40 % legitimacy. In 1,606 nation-years of
medium worlds started at era 7 this was met 0 times. `../revolts/probe.txt` holds the 36 tuning worlds (seeds tune-0 to tune-2, start eras
4, 7 and 10, 100 years) that chose the repair.

**Rules, written 2026-12-25 before these runs. They are not edited to pass.**

1. Paired comparison (`scripts/works-audit.ts compare`; its rules 2 to 4): worlds 101 to 124 at start eras 1 (300 years), 3 (150),
   6 (100) and 10 (50). Before: the committed 0.5.0 runs (`../../art/town/balance/0.5.0-era*.jsonl`), reused only if one world run again on
   the code just before the repair gives the same line (done for start era 10, world 101: the same in every measure). A shown population loss of more than 5 % at any start era stops the change until
   the owner has decided. Every "worse" is reported with its size.
2. No nation falls below half of its start population by year 20 in more worlds than before.
3. The preset audit is run again in full on the repaired code, into `../run2`, with its rules unchanged.
