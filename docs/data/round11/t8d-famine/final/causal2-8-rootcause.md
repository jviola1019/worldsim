# causal2 #8 embargo: root cause (HEAD bc094d6, committed tree 4118906)

Probe: `causal8/probe.mts` (read-only copy of the test's setup; `SEED=<seed>` forces one seed). Outputs: `causal8/*.txt`. Pre-cap tree = `wt-v7-head` (c6c50fb code, no farm cap). HEAD = `wt-famine`.

## Question 1: does the cap change the pick?
Yes. The cap changes which trade routes exist, so the pick moves.

| Tree | Seed | Pick (route, good, importer to exporter) | dep | Result |
|---|---|---|---|---|
| pre-cap | int-trade | route 1, METAL, 5 to 4 | 0.99999999999 | embargo: FOOD -1.1%, METAL had -72%; PASS |
| HEAD | int-trade | no pick (no route is active for 3 years) | - | - |
| pre-cap | int-trade-2 | route 2, good 13, 1 to 5 | 0.498 | dep below 0.5, so the test would move on |
| HEAD | int-trade-2 | route 1, METAL, 5 to 4 | 0.683 | embargo: FOOD +1.0%, METAL had -11.6%; FAIL |

Evidence: `causal8/precap-int-trade.txt`, `causal8/head-int-trade.txt`, `causal8/precap-int-trade-2.txt`, `causal8/head2.txt`.

## Question 2: why does the importer end with more FOOD under embargo (HEAD, int-trade-2)?
Candidates checked:
- **Pick degenerate (defect in the test, not the cap).** `dep` is computed from `imp.acc.prod[g]`, which is read at the year boundary after `runYears(40)`. On the pre-cap int-trade pick, `importerAccProd` for METAL is exactly 0, so dep is 1.0 for any route. On HEAD int-trade-2 it is 50, so dep is 0.68. The pick criterion is a year-boundary artefact. (`causal8/precap-pd.txt`, `causal8/head-pd.txt`.)
- **Harness overcount (defect in the test, no effect on pass or fail).** `tradeYearly` runs once a year (`src/sim/simulation.ts:113`) and sets `r.flows` there (`src/economy/trade.ts:122`). The test adds `|f|` on every 10-tick month, so `delivered` is about 12 times the annual transfer. It only decides which goods count (`delivered > 0`), so it does not change the outcome.
- **Assertion dominated by FOOD (defect in the test).** The check is value-weighted over every delivered good. FOOD has base price 1 and about 2.09M of stock-plus-use, against METAL at about 5k. The embargo's FOOD effect is +1.0% (+21k), which swamps the METAL drop (-590 units, -11.6%). The METAL price rises 3.4%, short of the 5% threshold in the `pricier` clause. So the picked good behaves as the embargo predicts, and the aggregate hides it.
- **Farm ramp.** Importer FOOD production rises 270,725 to 276,316 (+2.1%), but the importer is short for fewer months under embargo (20/36 vs 22/36). This does not explain the rise. Not resolved.
- **Accounting double count in the sim.** Not found. Pool draws (`production.ts:341`) do not touch `acc.use`; eating (`production.ts:348`) does; trade moves stock and `from.acc.use` (`trade.ts:223`). FOOD spoilage is 0.35 a year (`resources.ts:74`), which is a plausible sink for imports held in stock, but I did not quantify it. Not resolved.
- **Cap bug.** The cap runs at the start, before the trade routes that the pick uses. On a shared world (`int-trade-2`, HEAD vs pre-cap) the routes differ, so this is a different world, not a same-world comparison. No evidence of a cap bug.

## Question 3: real effect or defect?
- The METAL effect is real and goes the expected way: had -11.6%, consistent with an embargo cutting a dependent flow.
- The FOOD rise (+1.0%) is small and its mechanism is not established. It is not attributed to the cap.
- The test's failure comes from its design: the pick criterion is a year-boundary artefact, the `delivered` accounting overcounts, and the value check is dominated by FOOD. It is a test-design defect, not a 4118906 defect.

## Proposed test change (NOT applied; owner ruling needed)
Smallest principled change: check the picked good directly, using the annual flow for `delivered`.
- Assert `hadB[pick.good] < hadA[pick.good]` OR `ib.prices[pick.good] > ia.prices[pick.good] * 1.05`, instead of the value-weighted sum over all delivered goods.
- Compute `dep` from the annual flow over the year's production, or sample the pick at mid-year, not at the year boundary.
- With this change, HEAD int-trade-2 passes on METAL (-11.6%), and the pre-cap int-trade pick passes too.

## Known limits
- Single-world probe: the embargo result depends on the seed, and only four seeds were examined.
- `acc.use` and `acc.prod` are sampled at monthly ticks and reset yearly, so the sums are approximate.
- The FOOD mechanism is not established.

## Status
Applied by ruling R-F1 (picked-good verdict and annual-flow dep in tests/integration/causal2.test.ts; results and before/after text in RESULT.md).
