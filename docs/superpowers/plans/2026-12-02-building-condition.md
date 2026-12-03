# Building condition and rushed building: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every building has a condition that wears with age and upkeep. Cities rush construction under pressure, on a propensity set by their current government. Poor condition cuts housing and output, worsens disasters, and causes collapses and unrest.

**Architecture:**
- A new `map.cond` byte layer and a `BLDF.RUSHED` flag hold per-building state.
- A new `src/civilizations/condition.ts` owns wear, aggregation, collapse, rush propensity and pressure as pure or yearly functions.
- `urban.ts` adds the repair candidate and rush jobs to the existing planner.
- Effects read one per-city aggregate, `s.cond`.
- Rendering reads `DAMAGED` only and draws no sim RNG.

**Tech Stack:** TypeScript, Vitest 5, Canvas2D, Preact, Playwright, axe-core.

**Spec:** `docs/superpowers/specs/2026-12-02-building-condition-design.md` (approved by the owner 2026-12-02).

## Global Constraints

- Work on branch `r11-cond` in a manual worktree off `round11`. Merge into `round11` after the task reviews; push to origin `round11`. No PR.
- Run Vitest from PowerShell with an uppercase cwd: `Set-Location 'C:\Users\jviol\Downloads\worldsim'` (or the worktree path with uppercase `C:\`).
- Every new BALANCE coefficient is class `[S]` with a one-line doc comment. After changing balance.ts, run `node tools/param-registry.mjs`; after adding source files, run `node tools/guide-facts.mjs`.
- The rush decision draws no random number. Rendering and UI draw no sim RNG.
- Docs carry measured numbers only, each with the command or file that produced it.
- WCAG 2.2 AA: condition words always go with colour, and `npm run a11y` passes.
- Values pinned by the spec (BALANCE names):
  - `condWearYear` 255/80
  - `condRushWear` 2
  - `condRepair` 0.5
  - `repairScore` 1.2
  - `repairCost` 0.25 (materials)
  - `repairLabor` 0.3
  - `repairRestore` 0.9
  - `rushLabor` 0.5
  - `rushMaterials` 0.7
  - `rushStart` 0.55
  - `condPoor` 0.35
  - housing and output floor 0.6
  - `condDisaster` 1.5
  - `condCollapse` 0.12
  - `condCollapseRate` 0.02
  - `condUnrest` 0.15
  - rush pressure: homeless share ÷ 0.15; rebuilding for 5 years; capital growth above 3 %/yr
  - ethos multipliers: expansionist and militarist ×1.3, traditionalist and ecological ×0.7
  - default infrastructure share 0.15 (`civ.ts:165`)
- `SAVE_VERSION` goes 1 → 2.

## Review Focus

1. **Loading a round-10 or early round-11 save** (version 1, no `cond` layer) must load, with every existing building at full condition and no collapse wave in the first year. Test: Task 1, `loads a version-1 save at full condition`.
2. **A city that changes hands in the middle of a rushed project.** The project in progress finishes as it was started, and the next project follows the new government. Test: Task 4, `a transferred city follows its new government at the next project`.
3. **Multi-tile buildings (footprint 2).** Condition lives on the anchor tile only. `PART` tiles never wear, collapse or count toward `s.cond`, and a collapse removes the whole footprint. Test: Task 2, `PART tiles are ignored and a collapse removes the whole footprint`.
4. **A city with no buildings, or one just founded.** `s.cond` stays 1 (no division by zero, no NaN in housing). Test: Task 2, `a city with no buildings keeps cond 1`.
5. **Repair and renovation on the same tile.** Renovation clears `RUSHED` and restores 255; repair keeps `RUSHED` and restores 0.9. Test: Task 4, `renovation clears RUSHED, repair keeps it`.

---

### Task 1: The condition layer, the RUSHED flag and save v2

**Files:**
- Modify: `src/world/tilemap.ts:33-39` (add `RUSHED: 1 << 7` to `BLDF`); `:71-79`, `:99-103` and `:107-110` (a `cond: Uint8Array` field, allocated and added to `FIELDS` after `bldFlags`).
- Modify: `src/config/laws.ts:7`: `SAVE_VERSION = 2`.
- Modify: `src/persistence/migrations.ts`: migration `1`.
- Modify: `src/persistence/serialize.ts:166-178` (accept the layers a migration says to synthesise) and the map build after `:199`.
- Modify: `src/civilizations/urban.ts:31-52`: `placeBuilding` sets `m.cond[tile] = 255` on the anchor tile.
- Test: `tests/persistence/condition-save.test.ts`.

**Interfaces:**
- Produces:
  - `TileMap.cond: Uint8Array`;
  - `BLDF.RUSHED`;
  - `placeBuilding(...)` unchanged in signature, with the anchor at cond 255;
  - migration 1→2 sets `h.synthLayers = ['cond']`.

- [ ] **Step 1: Write the failing tests** in `tests/persistence/condition-save.test.ts`:
  - `round-trips the cond layer`:
    - `makeSim('cond-save', 64)`, `runYears(40)`;
    - set one building anchor's `cond` to 77;
    - encode, then decode;
    - expect `map.cond[i]` to be 77 and the two encodes to be byte-identical (`createdAt` zeroed).
  - `loads a version-1 save at full condition`:
    - encode, rewrite the header to `saveVersion: 1`, drop the `map.cond` entry from the table (use the helpers `roundtrip.test.ts` uses to edit headers), then decode;
    - every tile with `bld !== 0` and no `PART` has `cond` 255, and every other tile has 0.
  - `rejects a version-2 save missing the cond layer`: expect a `SaveError` matching `/missing map layer "cond"/`.
  - `new buildings start at full condition`: after `placeBuilding`, the anchor `cond` is 255.
- [ ] **Step 2: Run** `npx vitest run tests/persistence/condition-save.test.ts`. Expected: FAIL (`cond` undefined).
- [ ] **Step 3: Implement.**
  - The migration is `1: (h) => { h.synthLayers = ['cond']; h.saveVersion = 2; return h; }`.
  - `decodeWorld` skips the missing-layer error for keys in `parsed.synthLayers` (validated as an array of known field names) and, after building the map, fills `cond = 255` on built anchors.
- [ ] **Step 4: Run** the new test plus `tests/persistence/` and `tests/security/`. Expected: all PASS.
- [ ] **Step 5: Commit:** `feat(save): cond map layer and BLDF.RUSHED; save v2 migrates v1 saves at full condition`.

### Task 2: Wear, aggregation and collapse (`condition.ts`)

**Files:**
- Create: `src/civilizations/condition.ts`.
- Modify: `src/config/balance.ts`: `condWearYear`, `condRushWear`, `condPoor`, `condCollapse`, `condCollapseRate`, all `[S]`.
- Modify: `src/sim/types.ts:300-345`: `Settlement.cond?: number` (0..1, absent means 1) and `Settlement.poorShare?: number`.
- Modify: `src/civilizations/settlement.ts:314-316`: in `settlementYearly`, call `conditionYearly(sim, s, civ)` **before** `recomputeHousing(s)`.
- Test: `tests/civilizations/condition.test.ts`.

**Interfaces:**
- Consumes: `bldTiles(sim, sid)` (`territory.ts:65`), `removeBuilding(sim, tile, ruins)`, `removePeople(sim, s, n, cause)` (`demography.ts:363`), `markTile`, `logEvent`.
- Produces:
  - `wearPerYear(civ: Civ, rushed: boolean): number`, in cond units per year:
    - `condWearYear × (rushed ? condRushWear : 1) × clamp(1.5 − civ.budget.infrastructure / 0.15 × 0.5, 0.75, 1.5)`.
  - `conditionYearly(sim: Sim, s: Settlement, civ: Civ): void`:
    - wears every anchor tile;
    - sets or clears `DAMAGED` at `condPoor × 255` and calls `markTile` when the flag changes;
    - collapses: for each anchor below `condCollapse × 255`, `sim.rng.chance(condCollapseRate)` → `removeBuilding(sim, tile, true)`, and deaths of `0.02 ×` the building's housing via `removePeople(..., 'collapse')`;
    - logs one `building_collapse` event per city per year when any collapse happens (importance 2 if 3 or more, else 1);
    - then sets `s.cond` (mean cond/255 over anchors, 1 if none) and `s.poorShare` (the share of anchors below `condPoor`).
  - `condFactor(s: Settlement): number`: `s.cond ≥ condPoor ? 1 : lerp(0.6, 1, s.cond / condPoor)`.

- [ ] **Step 1: Write the failing tests:**
  - `normal buildings wear 255/80 a year and rushed twice that at the default budget`: `wearPerYear` with `budget.infrastructure = 0.15` gives 255/80, and rushed gives 2 × that.
  - `low infrastructure spending speeds wear, high spending slows it, clamped`: `infrastructure` at 0, 0.15, 0.6 gives multipliers 1.5, 1, 0.75.
  - `conditionYearly sets DAMAGED below condPoor and clears it above`.
  - `PART tiles are ignored and a collapse removes the whole footprint`: a footprint-2 building with anchor cond 0 is removed whole after enough years under a forced `sim.rng`; `PART` cond stays 0 and does not affect `s.cond`.
  - `a city with no buildings keeps cond 1`.
  - `condFactor is 1 at or above condPoor and 0.6 at zero condition`.
- [ ] **Step 2: Run** `npx vitest run tests/civilizations/condition.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `condition.ts` and the BALANCE entries; wire `conditionYearly` into `settlementYearly`; run `node tools/param-registry.mjs`.
- [ ] **Step 4: Run** the test, `tests/civilizations/` and `tests/config/` (the parameter-class test). Expected: PASS.
- [ ] **Step 5: Commit:** `feat(condition): yearly wear, DAMAGED flag, city condition, collapse of failing buildings`.

### Task 3: Consequences (housing, output, disasters, unrest)

**Files:**
- Modify: `src/civilizations/urban.ts:106-110`: `recomputeHousing(s)` multiplies by `condFactor(s)`.
- Modify: `src/economy/production.ts:371-380`: `staff()` returns `(a / jobs) * condFactor(s)` (a one-line change; `wt-elec` also edits this file, so rebase it last).
- Modify: `src/world/environment.ts:214-258`: every `rng.chance(p * close)` damage roll on `m.bld[i]` becomes `rng.chance(p * close * disasterMult(m, i))`.
- Modify: `src/civilizations/settlement.ts:308`: add `+ BALANCE.condUnrest * (s.poorShare ?? 0) * 0.03` inside the unrest update (a steady-state contribution of `condUnrest × poorShare`).
- Modify: `src/config/balance.ts`: `condDisaster`, `condUnrest`, `[S]`.
- Test: `tests/civilizations/condition-effects.test.ts`.

**Interfaces:**
- Consumes: `condFactor(s)` (Task 2).
- Produces: `disasterMult(m: TileMap, i: number): number`, exported from `condition.ts`: `1 + condDisaster × (1 − cond/255)` for built anchors and 1 otherwise.

- [ ] **Step 1: Write the failing tests:**
  - `housing falls to 60 % at zero condition`: set `s.cond = 0`, call `recomputeHousing`, expect `housing ≈ 0.6 ×` the sum.
  - `poor buildings fall more often in an earthquake`: two identical maps, one with every anchor at cond 0 and one at 255, same seed, same `triggerDisaster('earthquake', …)`; the worn map loses more buildings.
  - `unrest settles near condUnrest × poorShare`: 240 monthly updates with adequacy 1 and `poorShare` 1 → unrest within 0.02 of 0.15.
  - `disasterMult is 1 on empty tiles and 2.5 at zero condition`.
- [ ] **Step 2: Run** `npx vitest run tests/civilizations/condition-effects.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the four edits and the BALANCE entries; run `node tools/param-registry.mjs`.
- [ ] **Step 4: Run** the new test, `tests/civilizations/`, `tests/economy/` and `tests/world/`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(condition): poor condition cuts housing and staffing, worsens disaster damage and raises unrest`.

### Task 4: Repair in the planner, and rushing by government

**Files:**
- Modify: `src/civilizations/condition.ts`: `rushPropensity`, `rushPressure`, `worstBuilding`.
- Modify: `src/civilizations/urban.ts:313-546` (`planConstruction`: the repair candidate and the rush mark), `:740-760` (job creation: repair and rush costs), `:833-870` (`completeProject`: repair, rush, renovation).
- Modify: `src/sim/types.ts:260-281`:
  - `Construction.repair?: boolean`, `Construction.rush?: boolean`;
  - `SettlementWorks.repaired?: number`;
  - `Settlement.rebuildUntil?: number` (year), `Settlement.popYearAgo?: number`, `Settlement.rushing?: boolean`.
- Modify: `src/world/environment.ts` (`triggerDisaster`: settlements that lost buildings get `rebuildUntil = sim.year + 5`) and `src/military/war.ts:490` (a sacked city gets the same).
- Modify: `src/civilizations/settlement.ts` (`settlementYearly`: record `popYearAgo`; when `rushing` flips, log `rush_start` or `rush_end`).
- Modify: `src/config/balance.ts`: `condRepair`, `repairScore`, `repairCost`, `repairLabor`, `repairRestore`, `rushLabor`, `rushMaterials`, `rushStart`, `[S]`.
- Test: `tests/civilizations/rush.test.ts`.

**Interfaces:**
- Consumes: `condition.ts` (Task 2), `transferSettlement(sim, s, to, cause, quiet)`.
- Produces:
  - `rushPropensity(civ: Civ): number`:
    - `(0.4 + 0.6·inst.centralization + 0.5·inst.stateEconomy + 0.3·inst.militaryInfluence − 0.5·inst.ruleOfLaw − 0.3·inst.liberties − 0.3·inst.competition)`, floored at 0;
    - times the ethos multiplier.
  - `rushPressure(sim: Sim, s: Settlement): number`: the largest of
    - `max(0, s.pop − s.housing) / max(1, s.pop) / 0.15`;
    - `(sim.year ≤ (s.rebuildUntil ?? −1e9)) ? 1 : 0`;
    - `s.capital && popYearAgo ? (s.pop / popYearAgo − 1) / 0.03 : 0`.
  - `worstBuilding(sim: Sim, s: Settlement): number | null`: the anchor with the lowest cond below `condRepair × 255`.
  - `planConstruction` sets `rush = rushPropensity(civ) * rushPressure(sim, s) >= 1` on the chosen project and stores `s.rushing = rush`.
  - Repair jobs: `upgrade: true`, `repair: true`, labour `def.labor × repairLabor`, materials `× repairCost`.
  - Rush jobs: labour `× rushLabor`, materials `× rushMaterials`.
  - `completeProject`:
    - repair → `cond = round(repairRestore × 255)`, flags kept, `works.repaired++`, no `placeBuilding`;
    - rush → after `placeBuilding`, `cond = round(rushStart × 255)` and `bldFlags |= RUSHED`;
    - renovation → `placeBuilding` resets the flags, so `RUSHED` is cleared and cond is 255.

- [ ] **Step 1: Write the failing tests:**
  - `a command state rushes more than a rule-of-law democracy`: `rushPropensity` with `{centralization 0.9, stateEconomy 0.9, ruleOfLaw 0.2, …}` is above 1, and with `{centralization 0.3, ruleOfLaw 0.9, liberties 0.9, competition 0.9}` is below 0.3.
  - `ethos scales propensity`: expansionist is 1.3×, traditionalist is 0.7×.
  - `a crowded city of a command state starts a rushed project; it completes at 55 % with RUSHED`: run `planConstruction` and `progressConstruction` to completion.
  - `a transferred city follows its new government at the next project`:
    - the city of a command civ is crowded and its project is rushed;
    - `transferSettlement` to a civ with democratic institutions;
    - the job in progress keeps `rush: true` until it completes;
    - the next `planConstruction` gives `rush` false and `s.rushing` false.
  - `the planner offers repair for a building below 50 % and restores it to 90 %`.
  - `renovation clears RUSHED, repair keeps it`.
  - `rushPressure is 1 for five years after a disaster destroyed buildings`.
  - `rushPressure counts capital growth above 3 %/yr`.
- [ ] **Step 2: Run** `npx vitest run tests/civilizations/rush.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** the functions, the planner and job edits, the `rebuildUntil` hooks, the `rush_start`/`rush_end` events and the BALANCE entries; run `node tools/param-registry.mjs`.
  - Event titles:
    - `${s.name} rushes its building as ${reason}`, where the reason is "the city overflows", "it rebuilds" or "the capital booms";
    - `${s.name} ends its rushed building programme`, with "under its new rulers" appended when the city changed hands within the last year (record `s.transferredYear` in `transferSettlement`).
- [ ] **Step 4: Run** the test plus `tests/civilizations/` (planning, construction, cityWorks). Expected: PASS.
- [ ] **Step 5: Commit:** `feat(condition): planner repairs failing buildings; cities rush under pressure on a propensity set by their current government`.

### Task 5: What the player sees (map, inspector, feed)

**Files:**
- Modify: `src/rendering/cityBlocks.ts:158-200`: `BlockContext.worn: boolean` (anchor has `DAMAGED`), and `blockSignature` includes it.
- Modify: the block draw in `src/rendering/cityLayer.ts:240` (`drawPlan`): when worn, roofs are drawn 25 % darker and 2–3 crack pixels are placed from the tile hash `h`. Construction tiles of a repair job show scaffolding (the existing construction look on the old building).
- Modify: `src/ui/panels/Inspector.tsx:695-705`:
  - a Condition row: a word plus a %, with Good ≥ 0.7, Fair ≥ 0.5, Poor ≥ `condPoor`, Failing below that;
  - a "Rushed" row: the share of anchors with `RUSHED`;
  - "Repaired" in the works table.
- Modify: `src/history/` feed headline mapping, if needed, so `building_collapse` and `rush_start`/`rush_end` are postable.
- Test: `tests/rendering/cityBlocks.test.ts` (extend), `tests/ui/inspector-condition.test.ts`, and the e2e/a11y run.

**Interfaces:**
- Consumes: `BLDF.DAMAGED` and `BLDF.RUSHED` (Task 1), `s.cond` (Task 2), the event types (Tasks 2 and 4).
- Produces: `conditionWord(c: number): 'Good' | 'Fair' | 'Poor' | 'Failing'`, exported from `condition.ts` for UI and postcards.

- [ ] **Step 1: Write the failing tests:**
  - `worn blocks have a different signature and no sim RNG is drawn`: flip `DAMAGED`; the signature changes; `sim.rng` state is unchanged across `blockContext` and `composeBlock`.
  - `conditionWord thresholds`: 0.8 is Good, 0.6 Fair, 0.4 Poor, 0.2 Failing.
  - `inspector shows Condition as a word and a percent`: render the city tab; the text contains `Fair · 58 %`.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement.** Use the frontend-design and interaction-design skills for the inspector row; keep the existing `Kv` component.
- [ ] **Step 4: Run** `npx vitest run tests/rendering tests/ui`, `npm run a11y`, and `npm run e2e`, plus a Playwright MCP screenshot of the inspector condition row saved to `docs/data/round11/condition/inspector.png`. Expected: PASS, with no new axe violations.
- [ ] **Step 5: Commit:** `feat(ui): worn districts on the map, condition and rushed share in the inspector, collapse and rush posts in the feed`.

### Task 6: Audit, determinism and docs

**Files:**
- Create: `scripts/condition-audit.ts`: 6 worlds × 300 years, using `scripts/lib/checkpoint.ts`. It writes `docs/data/round11/condition/audit.md` and `audit.json`.
- Modify: `docs/VALIDATION.md` (§R11 condition), `docs/STATUS.md`, `docs/PARAMETERS.md` (regenerated), `public/guide/facts.json` (regenerated), and the ledger `.superpowers/sdd/2026-12-02-round11/progress.md`.
- Test: the audit's own asserts, plus the hash probe.

**Interfaces:**
- Consumes: everything above; `transferSettlement` causes ('Annexation after defeat', 'Ceded…', 'Secession', 'Joined the secession', 'Federal union', 'Seized by…'); `destroySettlement` 'abandoned'.

- [ ] **Step 1: Write the audit with its acceptance bands fixed before running** (the spec, section 6.3):
  - ~~rushed buildings make up more than half of collapses~~ (owner decision 2026-12-03, replaced by B1: rushed buildings collapse at least 2x as often per standing building-year as non-rushed ones; reason: rushed buildings are 0.6-1.3 % of building-years, so a majority share would need 14-28 % rushed);
  - the mean `rushPropensity` of authoritarian, junta, one-party and dictatorship nations exceeds that of democracies;
  - at least one city failure or transfer across the 6 worlds;
  - no world loses more than 10 % of housing to `condFactor` alone.
  - **B5 (added by the owner on 2026-12-03):** funded cities hold Fair: the mean condition of settlements in nations at or above the default infrastructure share is at least 0.5 at the horizon, in every world (reported per world).

  The audit also reports, per transfer, the propensity before and after.
- [ ] **Step 2: Run** `npx tsx scripts/condition-audit.ts` (with `CHECKPOINT=out/cond-ckpt`). Expected: a report with every band PASS or FAIL listed; FAILs go back through systematic-debugging, never edited bands.
- [ ] **Step 3: Determinism:** run the hash probe for 3 seeds (`createdAt` zeroed) twice at HEAD; expect identical sha256. Record the new baseline hashes against round11 HEAD (they change, as expected for a sim feature).
- [ ] **Step 4: Full gate:**
  - `npx tsc --noEmit`;
  - `npx vitest run` (rerun any known long sim tests that time out under load on their own, and say so);
  - `npm run build`, `npm run e2e`, `npm run a11y`;
  - `npx tsx scripts/advance-audit.ts` and `npx tsx scripts/mode-audit.ts`, compared with the round-11 baseline;
  - `npm run bench` before and after, to check that the ms per simulated year moves less than 5 % (spec 6.5).

  Quote the output in VALIDATION.
- [ ] **Step 5: Commit** the audit, data and docs, merge `r11-cond` into `round11`, push, and update the ledger.
