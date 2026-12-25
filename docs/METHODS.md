# Methods: how EPOCH's numbers are produced

This document is the measurement contract behind every figure in [VALIDATION.md](VALIDATION.md), [STATUS.md](STATUS.md) and the README.
- Every claim names its data and the command that reproduces it.
- Every model coefficient is listed with its evidence class in [PARAMETERS.md](PARAMETERS.md).
- Uncertainty is stated, not hidden.

EPOCH is a **stylized simulation, not a forecasting model**. Its experiments establish two things: that mechanisms behave as designed, and that aggregate behaviour stays plausible and stable as the code changes. **None of its outputs are predictions about the real world.**

## 1. Reproducibility contract

| Guarantee | Mechanism | Enforced by |
|---|---|---|
| **Same seed and settings, same history** | Only `sim.rng` (a seeded PRNG whose state is saved) may influence history. Rendering uses a stateless hash (`hash3`); `Math.random` is confined to cosmetic UI code. | `tests/sim/determinism*.test.ts`; static guard in `tests/security/hardening.test.ts` |
| **A loaded save continues the identical history** | The full state, including the RNG state, is serialized (`persistence/serialize.ts`) | Save/reload round-trip tests (e.g. `tests/sim/pace.test.ts`) |
| **Standard settings are unchanged by optional features** | Optional levers are applied as `x * 1` on the standard path, with no extra random draws (e.g. `paceMult` returns exactly 1) | `pace.test.ts` (standard = 1); byte-identical balance-run diffs when a change claims to be neutral |
| **An interrupted long run resumes identically** (round 10 addendum) | `scripts/lib/checkpoint.ts` saves the world through the save format (RNG synced first, written atomically) every 100 years; `pace-calibrate`, `modernization`, `events-audit` and `disease-audit` resume from it (round 11: the checkpoint name includes the run length). `wild-audit` and `life-audit` do not support it | `tests/scripts/checkpoint.test.ts`; resumed and uninterrupted outputs compared byte for byte |
| **Invariants hold every year** | The population ledger balances (births − deaths ± migration); every state value is finite; GDP = C + I + G + NX | `scripts/multi-seed.ts` (fields `ledgerOk`, `finiteOk`, `gdpOk`); unit tests |

**Provenance:** each round's raw outputs live in `docs/data/round<N>/` (for example `docs/data/round11/`), written by the scripts below at the commit recorded in that round's VALIDATION section. The session ledger records the exact commit of each measurement batch.

## 2. Experiment designs

### 2.1 Twin-world counterfactuals (mechanism tests)
1. Build one world and run it to a state of interest.
2. Clone it through the save format (an exact copy, RNG included).
3. Change **one** thing in one copy, a lever or an input, and run both copies the same way.
4. The outcome difference is attributable to that one change.

Random side channels that are not under test are switched off in both arms (example: serendipity in the knowledge-diffusion control, `tests/integration/causal2.test.ts`). These tests assert a **direction or a bound**, never an exact magnitude.

### 2.2 Long-run balance comparison (regression across rounds)
- **Command:** `npx tsx scripts/modernization.ts <seed> 1000 128 [preset]` for four natural histories: `modern-1..3` (default preset) and `realistic-1`, which runs the Observer preset (the old hands-off "Realistic") so rounds stay comparable.
- **Comparison:** `node tools/balance-compare.mjs docs/data/<prev> final- docs/data/<this> final-`.
- **Measures, per world:**
  - era-milestone years;
  - mean unemployment, years 700–1,000;
  - food shortfall at year 1,000;
  - warming at year 1,000;
  - world population (from the file header).
- **Decision rule:**
  - A milestone shift within **±15%** is treated as trajectory noise.
  - Larger shifts, or any food shortage or collapse, must be explained from the run's own records (warming, disasters, wars) before acceptance.
  - Re-tuning happens only if the outcome is unrealistic. This rule was set by the owner in round 10.

### 2.3 Multi-seed invariants (breadth)
`npx tsx scripts/multi-seed.ts 20 600 96`: 20 seeds, 600 years each, on a 96² map. It reports the min, median and max of era, nations alive and fallen, wars, religions, population and speed, plus the three invariant flags. **Pass: 20/20 on every flag.**

### 2.4 Calibration (targets for [C] parameters)
1. State a target, e.g. Slow pace: a first village after **~100 years** (every seed within 40–250) and a first city of 10,000 after **~1,000 years** (600–1,600), with no band dying out before year 300.
2. Run a fixed set of seeds (`scripts/pace-calibrate.ts`, seeds `pace-a..e`) at each candidate value.
3. Adjust one lever at a time. Each run and its outcome are recorded in the round ledger, and the final table in VALIDATION.

A calibrated value is fitted to **the simulation's own behaviour**, not to real-world data.

### 2.5 Promise audits (product claims)
`scripts/mode-audit.ts` turns each game mode's description and objectives into measurable promises and runs **3 worlds per mode** to its horizon. A failure triggers root-cause analysis (instrumented probes, recorded in the ledger) before any fix. `tests/modes/promises.test.ts` keeps the start-of-world promises under test.

### 2.5a Preset audit (round 11: every choice proves itself)
`scripts/preset-audit.ts` tests every New World choice, every world law, every start and every scenario on 12 worlds each. Its header holds the table (what each promises to change, and in which direction) and the pass rules, committed before the first scored run. Both ends of a choice use the same seeds, so the count of worlds in the named direction is a paired sign count: for a choice that does nothing, 10 or more of 12 comes up by luck in about 2 % of cases. Land shapes: `SHAPE_SEEDS=12 SHAPE_SIZE=192 npx vitest run tests/world/presets.test.ts -t geometry`.

### 2.6 Life audit (round 10 addendum: placed life reproduces where it could live)
`npx tsx scripts/life-audit.ts 3 100 96` places, by hand:
- one band of 24 humans in every land biome on the map;
- every real animal once in its home biome and once at a hostile site (temperature at least 8 °C outside its range, in a biome it does not live in).

Three seeds, 100 years each. Each drop goes on land that is naturally that biome, so its climate comes with it. The worlds are otherwise empty, so the counts measure only what was placed. Predators are the exception: they are dropped into the same map **with** its natural wildlife, at the home tile with the most prey of their realm, because a predator in an empty world starves anywhere.

**Expectations are written in the script header before any run.** The one revision after the first run is stated there: "moved" (walking off a harsh drop site) counts as a realistic outcome. The growth expectations were not changed. Verdicts: grows (×1.25 or more), holds, declines (under ×0.8), dies, or moved. Data: `docs/data/round10/life-audit.txt`. Round 11 ran the same audit on 3 maps (149 of 153 meet the expectation) and on 6 maps with `npx tsx scripts/life-audit.ts 6 100 96` (291 of 298; `docs/data/round11/audits/life-audit-6maps.txt`).

### 2.7 Events audit (round 10 addendum: every technically possible event)
Round 11 added two modes to `scripts/events-audit.ts`, built by one shared builder (`scripts/lib/eventsWorld.ts`):
- `npx tsx scripts/events-audit.ts empty`: Realistic from one placed band of 20 and no nations, 6 worlds × 1,000 years, 96² (`docs/data/round11/audits/events-empty.txt`). It checks for fiction in a world that starts with nothing.
- `npx tsx scripts/events-audit.ts era10`: Realistic started at era 10 with six nations, 6 worlds × 300 years, 96² (`docs/data/round11/audits/events-era10.txt`).

The round-10 form, `npx tsx scripts/events-audit.ts 6 300 96 11`, runs six developed worlds under Realistic rules: the Realistic preset, starting in era 11 with six nations. It counts every event type, natural disaster, logged catastrophe and civ ending. Realistic endings that never occurred are listed as "possible, not observed"; that is not evidence they cannot happen. Fictional endings must be absent. Disaster counts are per world-year. They are compared with whole-Earth frequencies only as orders of magnitude ([research notes](data/round10/research-notes.md) §3), because a world map is a continent-scale region and the regional-disaster rate is stylized. Data: `docs/data/round10/events-audit.txt`.

### 2.8a Disease audit (round 10 second addendum, Task 4)
`npx tsx scripts/disease-audit.ts [worlds=6] [years=600] [size=96] [startEra=1]` runs Observer worlds and measures the local outbreak model and the world pandemic draw per era band: pre-industrial (eras 1–6), industrial (7–9) and modern (10+). It reports world-years, outbreaks, logged epidemics, pandemics drawn and logged per world-century, deaths as a share of the population, and the largest events. It also compares each pandemic's drawn share with its realised share. Data: `docs/data/round10/disease-audit-era1.txt` (start era 1) and `disease-audit-era10.txt` (`... 6 600 96 10`). Reference rates are the research notes' historical figures (`docs/data/round10/research-notes.md` §5), not targets fitted to these runs.

### 2.8b Wild audit (round 10 second addendum, Task 5 and Part C)
`npx tsx scripts/wild-audit.ts [worlds=6] [years=200] [size=128]` runs Realistic natural worlds with their wildlife and no people. Each world runs twice from the same seed: as generated, and with every predator removed at the start (the control). A species counts as persisting if it has a herd at the horizon. A prey species lost with predators present, but kept in the control, is counted as lost to predation. The control also frees the herd slots that sea herds (seals) hold, so a loss can reflect competition for slots rather than predation; see `task-8c-report.md`, concern 1. Data: `docs/data/round10/wild-audit.txt`.

### 2.8 Interface measurements
- **Accessibility:** `npm run a11y`. axe-core with the WCAG 2.2 A/AA rules runs on the settled page, after entrance animations finish, in Chromium and WebKit. It adds scripted checks of keyboard focus, Escape, reflow at 320 px and text spacing. The colour tokens are verified arithmetically by `tests/ui/mediumTheme.test.ts`.
- **Design floors:** `tools/viewports.mjs` and `tools/design-capture.mjs` check text size, touch targets and contrast.

## 3. Statistical limits (read before quoting a number)

- **Small samples.** Balance comparisons use 4 worlds; audits use 3 per mode; the multi-seed check uses 20. They detect gross changes and broken mechanisms, not small effects. **No significance tests are run and no p-values are claimed.** "2/3" means two of three audited worlds, not a 67% probability.
- **Chaotic trajectories.** A one-line change can send a world down a different history; the same seed is not a matched sample across code versions. Compare distributions (medians and ranges across seeds), not single worlds. Explain outliers from their own records (example: modern-2's −25% population in round 10, traced to a hotter history).
- **Stylized magnitudes.** Most coefficients are [S] (stylized; 87 of 108 in round 10). Absolute levels, such as 10% unemployment or 6.5 °C of warming, describe the model, not the world.
- **Timing is approximate.** `msPerYear` figures come from a shared 4-vCPU cloud container that often runs other simulations at the same time. Compare timings only within one batch. Browser timing is measured separately in [PERFORMANCE.md](PERFORMANCE.md).
- **Emulation is not devices.** Browser tests use Playwright emulation of an iPhone 13 and desktop in Chromium and WebKit. No physical phone, tablet or screen reader has been used.

## 4. Known modelling gaps (stated so they are not mistaken for results)

| Area | What is modelled | What is not |
|---|---|---|
| Wildlife | Predator–prey dynamics (Lotka–Volterra style; round 10 addendum: capped, sustainable predation, packs hunt over 5 tiles); people hunt animals | Wild animals attacking people (worldwide this is small next to disease, famine and war); ambush predation and packs ranging between prey herds (hand-placed packs die out in the life audit); herd counts are population units, not headcounts, so predator-to-prey ratios are stylized |
| "Monsters" | Fantasy creatures and god-only horrors, only where fantasy or god mode allows | Real-world equivalents are modelled as other systems: dangerous wildlife (above), rogue AI (the "AI takeover" ending), nuclear war (blast, fallout, radiation sickness, nuclear winter). **Mutants are not modelled**: radiation causes illness, not new creatures |
| Climate | CO₂, lagged warming, sea level, a finite feedback store, policy response | Grid storage; efficiency-driven demand reduction; carbon removal |
| Economy | Physical goods, labour, prices, GDP identity, automation, public jobs | Finance and credit cycles beyond debt and inflation |

## 5. How to reproduce a round

1. Check out the commit named in that round's VALIDATION section.
2. Run:
   ```bash
   npm ci
   npx tsx scripts/modernization.ts modern-1 1000 128        # repeat for modern-2, modern-3
   npx tsx scripts/modernization.ts realistic-1 1000 128 realistic
   npx tsx scripts/multi-seed.ts 20 600 96
   npx tsx scripts/pace-calibrate.ts 1600 slow
   npx tsx scripts/mode-audit.ts all 3
   npx tsx scripts/life-audit.ts 3 100 96
   CHECKPOINT=<dir> npx tsx scripts/events-audit.ts era10
   npx tsx scripts/disease-audit.ts 6 600 96 10
   npx tsx scripts/wild-audit.ts 6 200 128
   node tools/balance-compare.mjs docs/data/<prev> final- <your output dir> final-
   ```
3. Outputs should match `docs/data/round<N>/` byte for byte, apart from the wall-clock seconds on each file's first line.
