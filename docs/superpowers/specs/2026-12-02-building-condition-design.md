# Building condition and rushed building: design

Round 11 · 2026-12-02 · status: **draft, awaiting owner approval**

## What the owner asked for

- "Add conditioning to buildings … should have similar concepts to planning."
- "Some cities and capitals should also be able to rush building, which will in turn cause problems in the future."
- Decisions so far:
  - condition is stored **per building**;
  - **cities decide** when to rush (no new player controls);
  - "verify the fact of some cities ending up failing, overtaken by other governments, and their decisions may change based on the ruling power."
- Postcards (plan 2.9) must look like the reference cards in `docs/design/references/postcards/` but be drawn from the actual city, with its real landmarks. Condition feeds that later (worn districts, scaffolding); the postcard work itself stays in 2.9.

Items marked **(proposal)** are my choices and can be changed. Every new coefficient is class `[S]` (scenario assumption) until an audit backs it, and is registered in `docs/PARAMETERS.md`.

## 1. State

- **`map.cond: Uint8Array`** is a new map layer: one byte per tile, 0 to 255 (shown as 0 to 100 %).
  - Only building anchor tiles are meaningful; others stay 0.
  - Cost: 16 KB on a 128² map.
- **`BLDF.RUSHED = 1 << 7`** uses the last free bit of `bldFlags`. It is set when a rushed project completes.
- **`BLDF.DAMAGED`** already exists and is never set. It now means condition below `condPoor`.
- **Settlement aggregate `s.cond`** is the mean condition of the city's buildings (0..1), recomputed yearly from its tile list.
  - Most effects use this one number, so housing and production code paths do not each need per-tile lookups.
- **Save format:** `SAVE_VERSION` goes 1 → 2.
  - `migrate()` adds a `cond` layer to version-1 saves: 255 on every built tile, which is the state a save without condition implies.
  - `decodeWorld` still rejects a missing layer at version 2.

## 2. Wear and repair

- **Wear (proposal):**
  - A new building starts at 255 and loses `condWearYear` per year: 255/80, so it is poor after about 50 years with no upkeep.
  - Rushed buildings wear `condRushWear` × faster (×2).
  - Wear is applied in the yearly urban pass over the settlement's tile list; no full-map scan.
- **Upkeep:** a nation's infrastructure spending (`civ.budget.infrastructure`, `types.ts:422`) slows wear. Wear is scaled by `clamp(1.5 − infraShare / defaultInfraShare × 0.5, 0.75, 1.5)`, so spending above the default slows it and below the default speeds it up.
  - Poor or broke nations decay faster. That is the "problems in the future" path for non-rushed cities too.
- **Repair as a planner candidate,** the same pattern as renovation (`urban.ts:479-483`):
  - The worst building below `condRepair` (0.5) is offered at `repairScore` 1.2, just above renovation's 1.1 and below urgent needs.
  - Cost: `repairCost` 0.25 of new materials and 0.3 of the labour.
  - Completion restores 0.9 of full condition. `RUSHED` stays: a repaired rushed building is still badly built, so it keeps wearing faster.
  - Only a full renovation (rebuild) clears `RUSHED` and resets condition to 255.

## 3. Rushing

- **When a city rushes:** `planConstruction` already picks one project per settlement. It marks the project `rush: true` when **pressure × propensity ≥ 1**.
- **Pressure** is the largest of:
  - homeless share ÷ 0.15, **capped at 1** (owner ruling 2026-12-04, R-C7: homelessness alone cannot push a city past the rush line; the nation's own lean, its propensity from institutions and ethos, still can, so a nation above propensity 1 rushes under full homelessness pressure);
  - rebuilding within 5 years of a disaster, war damage or a sack;
  - a capital growing faster than 3 %/yr (uncapped; not covered by the ruling).
- **Propensity** comes from the city's **current** nation, read every time it plans:
  - It rises with `centralization`, `stateEconomy` and `militaryInfluence`.
  - It falls with `ruleOfLaw`, `liberties` and `competition`.
  - Ethos modifiers: expansionist and militarist ×1.3, traditionalist and ecological ×0.7.
  - **(proposal)** A command economy under a strong centre rushes most; a rule-of-law democracy rarely does.
- **Following the ruler:** propensity is read from the current nation, so a city that is annexed, ceded, seceded or seized takes on the new government's habits at its next project.
  - A change of government form within a nation (for example a revolution to a junta) changes it too.
- **Effect of rushing:** the project needs `rushLabor` 0.5 of the labour and `rushMaterials` 0.7 of the materials. It completes at condition `rushStart` (0.55 × 255) with `RUSHED` set.
- **Determinism:** the rush decision uses no random draw. It is a pure function of state, so rendering and UI can call it.

## 4. Consequences of poor condition

| Effect | Rule (proposal) | Where |
|---|---|---|
| Housing capacity | `s.housing × lerp(0.6, 1, s.cond / condPoor)` below `condPoor` (0.35) | `recomputeHousing` |
| Output | the same factor on the city's building output | settlement production |
| Disaster damage | every per-tile damage roll in `environment.ts` × `1 + condDisaster × (1 − cond)` (condDisaster 1.5) | environment |
| Collapse | yearly chance `condCollapseRate` (2 %) for buildings below `condCollapse` (0.12): the building is removed, a few residents die, and a feed post is made when a cluster collapses | urban yearly pass |
| Unrest | `+ condUnrest × poorShare` on settlement unrest (condUnrest 0.15) | settlement monthly |

The intended story in play:

- a capital rushes housing in a boom;
- 30–40 years later its rushed blocks reach poor condition;
- repairs compete with new building, and an earthquake or fire hits rushed districts hardest;
- collapses and unrest follow, and a weak city can fail or secede.

## 5. What the player sees (UI)

- **Inspector, city tab:** a Condition row (mean, as a word plus a %), the rushed share of buildings, and repairs queued; the `works` table gains "Repaired".
- **Tile hover / close zoom:** worn buildings (`DAMAGED`) are drawn with darker roofs and crack pixels, and scaffolding is shown while a repair or rush job runs.
  - This is original pixel art drawn in the renderer, with no new sim RNG.
- **Feed:**
  - "Kesh rushes 14 homes as the capital overflows";
  - "Tenement collapse in Kesh's old quarter";
  - "Kesh's new rulers halt the rushed building programme" when an owner change flips the propensity.
- **Accessibility:** condition words (Good, Fair, Poor, Failing) always go with colour (WCAG 1.4.1). The text contrast is checked by `npm run a11y`.

## 6. Verification (all measured; nothing claimed without output)

1. **Unit tests (TDD, written first):**
   - wear per year, rushed ×2, repair restores 0.9 and keeps `RUSHED`, renovation clears it;
   - the propensity order (command and centralised above rule-of-law democracy);
   - **a city transferred to another nation takes the new nation's propensity**;
   - collapse removes the building;
   - the save migration v1 → v2;
   - `decodeWorld` rejects a malformed `cond` layer.
2. **Determinism:** two runs with the same seed are byte-identical (3 seeds, `createdAt` zeroed); rendering reads `cond` and draws no sim RNG.
3. **New audit `scripts/condition-audit.ts`** (6 worlds × 300 years, checkpointed). It reports:
   - rushed share by government form;
   - mean condition over time;
   - collapses per century, rushed against not rushed;
   - **cities abandoned, annexed, ceded and seceded**, the owner's "cities failing and taken over" check;
   - rush propensity before and after each transfer.

   Its acceptance bands **(proposal)**, set before the run:
   - ~~rushed buildings make up most collapses~~ **Changed by the owner on 2026-12-03 (B1):** rushed buildings collapse at least 2x as often as non-rushed ones (collapse hazard per standing building-year, rushed against not). Reason: rushed buildings are a small share of building-years (0.6-1.3 % measured on the era-7 set before the repair change; 1.0-1.4 % after it), so a majority of collapses would need 14-28 % rushed.
   - authoritarian and command nations rush more than democracies;
   - at least one city failure or transfer appears across the 6 worlds;
   - no world loses more than 10 % of housing to condition alone in 300 years;
   - **Added by the owner on 2026-12-03 (B5):** funded cities hold Fair. The mean condition of settlements in nations at or above the default infrastructure share is at least 0.5 at the horizon, in every world, reported per world.
4. **Regression:** the full suite, advance-audit, mode-audit and the life audit, compared with the round-11 baseline.
5. **Performance:** the yearly pass covers only tile lists. The frame budget and soak are measured with the plan's soak harness.
6. **UI:** a Playwright screenshot of the inspector condition row; an axe pass; keyboard reachability.

## 7. Out of scope here

- Per-building maintenance jobs and workers. Repair goes through the existing builder labour.
- Player rush or repair powers. The owner chose cities-only.
- The postcard renderer (plan 2.9). It will read `cond` and `RUSHED`.
