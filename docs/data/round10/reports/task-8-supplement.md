# Task 8 supplement (controller rulings from Tasks 1–7)

Task 8 is split into three sequential parts, each with its own implementer and review:
- **Part A:** 8f and 8a (developed starts and the Realistic village), plus the 8f finding below.
- **Part B:** 8b, 8c, 8d and 8e (mode promises), then the `mode-audit all 6` rerun saved to `docs/data/round10/mode-audit-3.txt`.
- **Part C:** 8g and 8h (added items below).

## Findings routed to 8f (Part A)
- Task 4 found that era-10 world populations fall over 600 years. Pandemics, at 3.4% a century, do not explain it. Investigate this together with "developed starts advance".
- Task 4 minor: protection scaling amplifies inequality. In a modern world, an unprotected nation faces up to 11× lethality (cap 0.9). Audit one asymmetric world (one modern nation beside one pre-industrial nation) and report the pandemic deaths of each.
- Task 1 note: Space Race reachability at era 10 is 8d (Part B).
- Open owner questions (STATUS items 9–11):
  - modern research stalls in developed starts;
  - no pandemics in modern starts (Task 4 should have fixed this; confirm);
  - placed predators die out (Task 5 changed this; Part C).

## 8g. Predators (Part C)
Owner choice from Task 5: "Mature ecosystems + territorial hunting". Task 5 results: wolves 30/30, great cats 18/30, crocodiles 12/30 hand-placed drops persist 100 years; natural great cats lost in 2/6 natural worlds; natural seals now seeded in only 3/6 natural worlds (6/6 before), because the 1:100 biomass cap rarely places seals (fish weigh little).
- Find the cause for great cats and crocodiles: they start as packs of 2–6 at the cold edge of their range and lose ground as wolves grow. Fix the cause. The target is a clear majority of hand-placed cats and crocodiles persisting 100 years, with wolves and seals no worse.
- Crocodiles eating fish (their real main diet) is an option. It reverses an earlier review fix that stopped wolves living off fish shoals, so it needs its own justification (cite the source), must be crocodile-specific, and needs a test that wolves still cannot eat fish.
- Seals: restore natural seal seeding (a marine predator should be placed against marine prey biomass in a way that does not make it vanish). Target: no worse than before (seals in 6/6 natural worlds where coasts with fish exist).
- Task 5 minor: the step-1 prey filter in `pickTarget` accepts omnivores (boar and bear) that the pack never eats. Restrict it to herbivores, with a test.
- Re-measure: the life audit (`scripts/life-audit.ts`) and the wild audit (`scripts/wild-audit.ts`, 6 × 200 years), compared with the Task 5 numbers above.

## 8h. Catastrophe realism (Part C)
- An airburst (a meteor that explodes in the air, like Tunguska) still leaves a crater. Real airbursts flatten and burn forest over a wide area and leave no crater. Fix it in the simulation (this changes history; measure it).
- A geomagnetic storm in a world with no electrified nation logs no event, so no aurora shows. Real auroras appear whether or not anyone has electricity; only the damage to grids needs electricity. Log or show the aurora regardless, with damage only for electrified nations.

## Rules for every part
- Cause first (systematic-debugging), one failing test per root cause before its fix.
- Each item records its measured cause, fix, test and before/after numbers in the report. The controller copies them to the ledger.
- Commit per fix: `fix(<area>): <cause> (<promise> was x/n, now y/n)`.
- New BALANCE coefficients get an `[E]/[S]/[C]/[T]` class; rerun `node tools/param-registry.mjs`. After adding source files, rerun `node tools/guide-facts.mjs`.
- Long runs use `CHECKPOINT=<dir>` (the `scripts/lib/checkpoint.ts` helper) so a worker restart can resume them.

## Part D (added after Part A): climate emissions and early famine
Part A found that era-10 worlds lose people mainly to climate:
- CO₂ rises 7–12 ppm a year, against about 1.5–2.4 ppm a year observed (NOAA Mauna Loa, 1960s–2020s);
- warming reaches up to 8.8 °C;
- floods and lost farmland follow;
- famine kills 0.3–1.2M per 50 years.

Era-10 starts also lose 0.6–1.0M to famine in their first 50 years, and Realistic era-10 worlds still shrink 5–23% over 300 years in 5 of 6 worlds.

- **Controller ruling:** recalibrate emissions to observed rates. The owner asked for realistic rates and to "tune what is needed".
  1. Find where the excess comes from (per-capita emission, the sink, or the fuel mix).
  2. Calibrate against observed CO₂ growth and cite sources.
  3. Keep the climate response, mitigation and the finite feedback store from round 8 working.
- Find the cause of the early famine in developed starts. Its likely suspects are the starting food stocks, farmland or trade at world creation. Fix it if it is a defect.
- **Re-measure:** era-10 population and warming over 300 years (6 worlds), and the developed-start advance audit (no regression from 36/36).
- R7–R9 warming figures in VALIDATION will be superseded. Record the new figures in the report; the controller re-documents them in Task 10.
- Also in Part D (from Part B): era-10 electricity meets only 1–10% of demand, before and after Part B, so the new chip fabs make almost nothing and Space Race worlds 0 and 3 never build a spaceport. Find the cause in the same energy system as the emissions work.
- Also in Part D (from Part C): era-7 nations own fossil plants but mine no coal (one mines coal but has no plants) — part of the electricity cause.
