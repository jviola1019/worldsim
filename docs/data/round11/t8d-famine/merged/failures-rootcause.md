# Root cause of the three merged-tree failures (r11-famine-merged, 794231e)

Scope: read-only. No test or code was changed. Reproduced with `npx vitest run tests/population/explorers.test.ts tests/economy/fossilFuel.test.ts` on the merged tree (3 failed, 8 passed).

## Famine table (12 worlds, 50 years, 128 map; same scripts as final/)

| Tree | Observer e10 famine sum (target <= 1.52M) | Realistic e10 famine sum (target <= 0.72M) | Worst nation y20 (target >= 0.50) | Advance 6 combos |
|---|---|---|---|---|
| round11 41e5679 alone (round11-base/) | 4,151,873 | 2,761,920 | 0.517 (realistic-e7-famine-1, civ7) | 6/6 in all six |
| r11-famine before merge (b4327f2, final/) | 2,477,084 | 963,354 | 0.607 | 6/6 in all six |
| r11-famine-merged (794231e, merged/) | 2,676,464 | 1,511,737 | 0.352 (observer-e7-famine-1, civ7) | 6/6 in all six |

Read: with electricity in, the famine changes still cut famine (obs e10 -35%, real e10 -45% vs round11 alone), but the merge gives back about 200k (obs) and 550k (real) compared with the pre-merge famine tree. Both famine-sum targets are NOT met on any of the three trees. The worst-nation target is met on round11 alone (0.517) and before the merge (0.607), but not on the merged tree (0.352).

## Failure 1 and 2: fossilFuel.test.ts "strict-policy nation ... builds a plant" (line 86) and "the same nation ... still builds" (line 99)

Actual error (not 0 vs 245): `TypeError: Cannot read properties of undefined (reading 'id')` at `tests/economy/fossilFuel.test.ts:91` and `:103`. The lookup `c.name.includes('Liozar')` finds no nation.

Evidence:
- Round11 tree (wt-r11check): space_race-1 nations are Selolarese, **Liozarese**, Losvian, Homamisi, Varekorese. Liozar has 6 towns and 7 plants at year 3.
- Famine tree (wt-famine): nations are Selolarese, **Naushaurk**, Zabreardese, Uisuill, Zhasor. No Liozar.
- Cause: the famine bootstrap draws extra RNG for the rank-size spread (`src/sim/bootstrap.ts:298-299`, `rng.chance`/`rng.int` for capRank). That shifts every later RNG draw, so nation names (and towns) change. The test selects by name, so it breaks.
- Behaviour check, not by name: with all nation stocks of ENERGY set to 0 (the second test's setup), after 3 years every nation on the famine tree has plants or plants under construction: Selolar 10, Naushaurk 6, Zabreard 11, Uisuill 3, Zhasor 20 (`t8d/rootcause/energy0-famine.txt`). Uisuill has zero coal, oil and gas and still builds 3.
- The "245 before" figure in the test title is not reproduced by any run here; round11 Liozar has 7 plants at year 3.

Classification: **test-fixture**, not a real regression. The plant-building behaviour holds on the famine tree for every nation tested.

Proposed smallest action: select the nation by a rule that does not depend on RNG-named towns (for example the first alive civ with `settlements.length >= 3` and era 10, or the civ with the most settlements), and keep the same two assertions. Also note that `includes('Choatly')` in the same file only passes by accident (the famine tree names it "Choatlyan"); same fix.
Caveat: I did not confirm that the chosen nations use the same "strict" policy as Liozar; the probe checks building, not policy. Confirm before editing.

## Failure 3: explorers.test.ts "every sea route runs mostly over water" (line 52, assert at line 59)

Actual error: `route 13: 60% water: expected 0.6 to be greater than 0.6`.

Evidence (`t8d/rootcause/order-plain.txt`, `order-test-order.txt`, both match the test run order):
- Route 13 is in world 5 (`islands`, `audit-islands-5`, 200 years): length 5 tiles, 3 water, 3/5 = 0.600 exactly.
- The same route is produced whether or not the earlier 8 islands worlds run first (order-independent).
- All other sea routes on the famine tree are 0.867-0.968 water. Round11 world 5 has no 5-tile route (its only sea route is 22 tiles, 0.909 water). So the new route comes from the changed world 5 layout (the rank-size and nation-fit changes), not from a routing change.
- The route is a short coastal hop: two land end tiles and three water tiles. It is a real route, not a bug in the path.

Classification: **test-fixture (boundary)**. "Mostly over water" with a strict `> 0.6` rejects an exact 3/5. The review-fix intent (catch routes that are mostly land) is still met at `>= 0.6` or `> 0.5`.

Proposed smallest action: change `toBeGreaterThan(0.6)` to `toBeGreaterThanOrEqual(0.6)` (or `> 0.5` for "majority water") and keep the comment. Owner should pick the threshold; I have not edited it.

## Not changed

No test, code, or threshold was edited. Probe scripts are in `t8d/rootcause/` in the scratchpad (not committed).
