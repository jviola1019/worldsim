# Status report

This report tracks completion against the requirements (R-IDs from [REQUIREMENTS.md](REQUIREMENTS.md)) and the round-5 phases ([ROADMAP.md](ROADMAP.md)). Labels:

- **Complete:** implemented, used by the simulation and covered by tests or verified in the browser.
- **Partial:** works, with the stated gaps.
- **Experimental:** works, but balance or behavior is not yet validated.
- **Missing:** not implemented.

Last verified 2026-12-23 (round 11, art review gate; files in `docs/data/round11/art/review/gate/`; VALIDATION §R11 Art review). Each row names the round whose gate it comes from; the round-10 figures are kept where no later gate ran.

| Check | Result |
|---|---|
| Typecheck | `tsc` (TypeScript 7.1.2): exit 0, as part of the build (`build.txt`). |
| Unit tests | `npx vitest run` in four shards: 158 files, **2,016 passed, 1 expected fail** (`unit-1.txt` to `unit-4.txt`). |
| Build | `vite build` (vite 8.4.5): exit 0 (`build.txt`). |
| E2E | **182/182 on Chromium and 182/182 on WebKit**, WebKit after two repeats (causes in VALIDATION §R11 Art review). Emulation only, not a physical device. |
| Accessibility | `npm run a11y` (axe-core): **88/88 in Chromium and WebKit**, 0 moderate/minor findings (`a11y-*-fixed.txt`). Automated and scripted checks only: no screen reader, no physical device. |
| Design floors | 6/6 emulated device profiles (`viewports.txt`, 2026-12-23); 121 captures with 0 violations (an earlier round, not rerun) |
| Dependencies | Round 11 (2026-12-14): `npm audit` 0 vulnerabilities; preact 11.3.0, the fonts 5.3.1, vite 8.4.2, tsx 4.23.16 and @types/node 26.6.12 upgraded (2026-12-04: vitest 5.1.2, fake-indexeddb 6.2.9); all direct dependencies on their latest releases (SECURITY, outdated packages). 2026-12-23: TypeScript 7.1.2, vite 8.4.5, CI Playwright 1.66.1, `upload-pages-artifact` v5.0.1; `npm audit` 0 vulnerabilities. |
| GitHub Actions | CI (now with a WebKit e2e step), then Pages after a green CI (`workflow_run`); weekly long run (VALIDATION §R7–§R9) |
| Multi-seed invariants | 20 seeds × 600 years: **20/20** (round-10 code) |
| Game modes | 17 modes audited in round 11 Part 1.3 (`scripts/mode-audit.ts`, 6 seeds each): 38 of 44 promise lines all-pass at HEAD; six lines moved, not all traced (VALIDATION §R11 Part 1.3). |

Evidence for every figure is in [VALIDATION.md](VALIDATION.md); performance is in [PERFORMANCE.md](PERFORMANCE.md) and security in [SECURITY.md](SECURITY.md).

**Style pass (round 11, 2026-12-16 to 17; VALIDATION §R11 Style pass):** layers 1 (palette: navy sea `#143864`, lime grass `#b4f05c`, approved at the owner gate 2026-12-17; the owner replaced the lime with a calm meadow green on 2026-12-23, item 18), 1b (hand shading for housing, civic, industry and vegetation, terrain shading and blending "Dithered, neighbour-aware"), 2 (era groups and the nature kit), 3a (era material swaps) and 3b (street dressing and rounder roofs on the box types) are on `r11-webgl-art`. Frame times are emulated desktop WebGL only; mid 95 % upper bounds are 2.17 (terrain), 3.43 (nature) and 3.07 ms (era swaps), each with its mean; the close tier is inconclusive in every run. **Real phone pending.** Emulation is not a phone test. Owner VISUAL list: §R11 Style pass.

**Style pass open items:** (1) mid budget: accepted by the owner on the mean ("Accept on the average, re-measure later", 2026-12-18); the 95 % upper bounds (nature 3.43, era swaps 3.07, dressing 5.81 ms) stay labelled budget NOT demonstrated. Open: re-measure mid on a quiet machine or a real device after merge. (2) Dressing sprites are redrawn to 3 px bodies (the sprite spill is resolved in fix round 2); owner visual review of the small sprites is pending (VALIDATION §R11 Style pass, layer 3b). (3) Real phone frame times pending.

## Requirements

| ID | Area | Status | Evidence / gaps |
|---|---|---|---|
| R0 | Principles: autonomy, emergence, original IP, truthful docs | Complete | 20-seed runs diverge. Every name is generated, and a list of real brands is blocked (`culture/naming.ts`). |
| R1 | World creation, starts, no forced quests | Complete | Three starts (Realistic, God mode, Observer), a start era from Prehistoric to Atomic & Space (cap: era 10), **17 map shapes** (VALIDATION §R10 second addendum). |
| R2.1–2.4 | Terrain, generation, dynamics with causal effects | Complete | Drought counterfactual; undo restores land exactly; natural catastrophes at real-order base rates. |
| R2.5 | Resources, depletion, extraction | Complete | Industrial extraction scales both the rate and the recoverable reserves. Modern worlds keep their metal access: 0–7% food short in the final 1,000-year runs. |
| R3.1–3.5 | Individuals, development, notables, demography, transition | Complete | The fertility transition is driven by development and access, and starvation adds mortality. The Malthusian ceiling of round 2 is gone (VALIDATION §R5). |
| R4–R6 | Civilizations, religion, government | Complete | 11 ethos archetypes scored relative to other nations; contested ideals stop all governments converging (measured: 7 ethos types and 4–5 government forms over 6 seeds). Emergent missions. |
| R7 | Technology | Complete | Leapfrogging and sclerosis (counterfactual test); tech-lead history; geography dead ends removed (rare metals, oil or coal). |
| R8.1–8.4 | Cities, transport, economy, trade | Complete | Redevelopment of obsolete districts; transport by era; ports and airports; visitor accords; GDP identity 20/20. |
| R9 | War and diplomacy | Complete | Era weapons and doctrines, nuclear deterrence and arms control (`war-nuclear.test.ts`); war counterfactual #4. |
| R10 | Disease, ecology, powers | Complete | God-mode horrors are refused in observer worlds (test). |
| R11 | Modern and future systems | **Complete** (was Experimental) | 4 of 4 natural worlds reach Atomic & Space; 2 become Spacefaring; media and AI simulation; space programs; typed endings, including AI takeover. Unemployment of 15–36% remains (below). Warming is 4.7–6.3 °C at year 300 in era-10 runs after the CO₂ recalibration (known issue 3). |
| R12 | History, statistics, feed, album | Complete | Era-medium feed derived from recorded events (8 tests); 50-year album (5 tests); population ledger exact. |
| R13 | UI, touch, inspectors, overlays | Complete | Era interface frames, nation overview with city pictures, album tab. Chromium emulation only: **no WebKit or physical-device testing.** |
| R14 | Art and asset manifest | Complete | Sprite pack (venues, ports, airports, ethos housing, era vehicles, job characters); [contact sheet](images/sprites/contact-sheet.png). |
| R15 | Architecture, determinism, performance | Partial | Determinism complete (the round-trip and digest tests include every round-5 entity). Multi-seed cost: median 32 ms per simulated year on 96². **Physical iPhone performance is unverified.** |
| R16 | Persistence and security | Complete | Validating decoder, now including the round-5 fields. 92-threat audit with CSP, frame check, validated preferences and pinned CI (SECURITY.md). |
| R17 | Tests, benchmarks, docs, CI | Partial | 1,058 tests in 97 files and 145 e2e checks at round 11 (see the table above); CI on every push; weekly long run; ERD and data dictionary. Missing: Firefox and physical-device runs. |

## Round 6 (close-up cities, planning rule, design review)

| Item | Status | Evidence |
|---|---|---|
| Close-up city blocks (streets, yards, shops, gyms, cafés, parks, civic grounds, street-scale life) | Complete | 28 rendering tests; e2e; screenshots in the README |
| Planning rule (street access, parks, compactness) | Complete | 8 planning tests (counterfactual); balance within ±15% on reached milestones (VALIDATION §R6) |
| Photos from the close-up drawing | Complete | e2e (aerial blocks) |
| Full design review (13 findings) | Complete: 12 fixed, 1 partly (D11 spacing, low) | DESIGN-REVIEW.md; floors enforced in viewports |
| Save determinism with fires (nuclear strike, rain) | Fixed (pre-existing bug) | `fire-determinism.test.ts` |
| Duplicate league names | Fixed (pre-existing bug) | sports uniqueness test |
| Final whole-branch review | 1 critical and 3 important findings fixed with tests (close-up cache thrash at large screens, reduce-motion weather, 2×2 access, a doc correction) | VALIDATION §R6 |

## Round 11 Part 2.1: Foundations (2026-12-09, branch `r11-foundations`, not merged to `main`)

Sub-project 1 of the Part 2 overhaul (spec `docs/superpowers/specs/2026-12-05-round11-foundations-design.md`). Evidence: [VALIDATION §R11 Part 2.1](VALIDATION.md#r11-part-21-foundations) (acceptance verdicts), [PERFORMANCE §R11 Foundations](PERFORMANCE.md#r11-foundations-part-21-measured-at-tasks-11a-and-12) (numbers, emulated phone).

| Item | Status | Evidence |
|---|---|---|
| Renderer split, tiers with hysteresis, 32 px close layer, mid and far redraw, painters, style bible, PNG export and overrides, quality guard | **Complete** (Tasks 1 to 10, 12, 13; each reviewed; still-frame pixel identity where intended) | ledger `.superpowers/sdd/2026-12-05-round11-foundations/`; VALIDATION §R11 Part 2.1 |
| Frame budget (33 ms phone, 16.7 ms desktop) | **Open, not met.** Emulated phone close presented p95 183.2 and 200.0 ms at HEAD (far 133 to 150, mid 133 to 217); close-floor 200.0 and 266.7. Desktop GPU mid 33.3 to 33.4 in most runs; desktop software mid 50.0 (T11a, not re-measured). Auto sits at Low on the dev machine, and Low misses too. Owner decision 2026-12-09: no OffscreenCanvas worker. | PERFORMANCE §R11 Foundations; VALIDATION §R11 Part 2.1 |
| Colony growth (`src/future/space.ts`) | **Fixed** (Task 13): logistic growth toward a habitat and supply cap. Probe at year 480: colony population 287.44 M to 13.47 M; landless colony-owning civs 15 to 9, now counted as off-world nations. Colony behaviour changed; `ENGINE_VERSION` and `SAVE_VERSION` were **not** bumped (owner question). | `docs/data/round11/colony-cap/README.md` |
| Old-save colonies | An old save's colony above its cap shrinks by the logistic step, bounded at 10 % of its people a year (`BALANCE.colonyOvercapShrink`, final-review fix I-1); a colony at zero people is pruned and its civ can end (I-2). No migration. The owner confirmed the bound on 2026-12-14 (item 14). | VALIDATION §R11 Part 2.1; `task-13-report.md` |
| 2-hour Fast soak | r1 failed at minute 44 (the colony bug above, found and fixed by Task 13). Leak gate (30 min paused) pass, ratio 1.036. **r2 failed** at minute 59.6 (Playwright waited on a navigation the app never started; cause not established; machine shared; colony era not reached). **r3 passed** at `1d8122c` on an idle machine: 120 minutes, no crash, years 12 to 1197 (one run). | PERFORMANCE §R11 Foundations |
| Famine worst-nation question | **Answered** (owner, 2026-12-06): the 0.777 line does not bind; 0.618 stands; the gate is the owner's 50 % line. Closed here. | owner decision 2026-12-06 |
| CI | The quality gate was red from `dde9276` to `db3477e` (a test read a folder git does not keep, ENOENT). `a0e3c46` is green: GitHub Actions run 48393074040 (workflow CI) concluded success, checked with `gh run view` on 2026-12-10. | VALIDATION §R11 Part 2.1 |

## Round 11 play-through (2026-12-04)

- **Fixed (VALIDATION §R11 play-through):** epidemics froze in towns under 30 people (a plagued town stayed sick for ever); save slots counted tribes as nations; the tutorial did not fit Realistic or Observer; a plural; the tool hint under the founder picker. **Routed to Part 2:** chunk seams on the map, a headline hidden under the tool controls on desktop, small-town pictures, "years alive" counted from the band's placement.

## Round 11 Part 1.3 audits (2026-12-04)

- **Audits on the merged round-11 code (VALIDATION §R11 Part 1.3):** events modes (empty, era10; no fiction), life 149/153 (3 maps) and 291/298 (6 maps), mode audit 38/44 promise lines all-pass, advance 36/36, balance and multi-seed re-run. Findings: the pace-c band drift comes from the follow-ups merge (one seed, A/B); crocodiles on jungle ground die or decline in 4 of 7 life-audit misses; the era-10 events run logs 60 `pandemic` events (answered: one event per closed pandemic with at least 20 deaths, see item 10); the round-10 `final2` balance numbers do not reproduce at `acb0d6b`.

## Round 11 building condition (Task 6 and fix round 1, measured)
- Ledger drift fixed: collapse deaths are recorded (`c0ee44a`); the 3 ledger failures are cleared.
- Era-1 audit (6 × 300 years, Observer): B1 FAIL 10.9 % (need > 50 %), B2 FAIL (no authoritarian or democratic nations), B3 PASS, B4 PASS (4.11 %). Reproduced after the diagnostics commit.
- Era-7 audit (6 × 150 years, developed start): B1 FAIL 10.2 %, B2 PASS (7 authoritarian nation-years against 5,057 democratic), B3 PASS (18 transfers, none crossing propensity 1), B4 FAIL (11.69 % in the worst world, not diagnosed).
- B1 cause (measured, VALIDATION §10): rushed buildings are 1.9 % and 4.2 % of standing building-years, with collapse hazard 2.6–6.3× unrushed. Passing needs a rushed share above 1/(R+1), so rarity is the limit. No defect found in the RUSHED flag, wear or repair.
- Gate: tsc and the full suite, see VALIDATION §10 fix round 1 for the output.
- Bench: first century HEAD 153–184 ms/year against base 149–277 on alternating same-session runs. Noise exceeds the 21 % gap seen earlier; the 5 % band is not measured.
- Mode-audit, 9 seeds: late 7/9 → 5/9, coal 6/9 → 6/9, station 6/9 → 6/9. Within seed noise.
- Fix round 2 (`4081300`): B4 era-7 cause was the bootstrap stamping 34 % of the starting stock RUSHED at condition 140 (world 3: 244 of 714). Fixed under TDD (`startCondition.test.ts`, RED 133 rushed). Era-7 post-fix: B1 3.6 % FAIL (266 of 7,427 collapses; the band then was the rushed share of all collapses), B2 PASS (7 authoritarian nation-years), B3 PASS (24 transfers, 1 failure), B4 PASS (worst world 8.38 %). Era-1 unchanged (B1 10.9 %, B4 4.11 %).
- ~~Open: repair does not keep up with wear~~ (world 0 mean condition 0.749 → 0.387 over 150 years). Answered by fix round 3 (repair 2.5, band B5) and by the owner on 2026-12-10 (funded cities hold near Fair; only unfunded or rushed buildings decline).
- Re-measure after the owner follow-ups (`docs/data/round11/owner-1210/condition/README.md`): era 1 B5 PASS (lowest world 0.652). Era 7 B5 FAIL at `240a3b4`: three worlds at 0.473–0.492 against 0.5. A bisect puts it on the slow CO₂ decay (`49f9990`); repairs completed and world 0's condition series are unchanged, but the warmer history changes which nations are funded at the horizon. Not tuned to pass; owner question.
- **Fixed 2026-12-14 (owner: retune repair):** the cause was not the coefficients. The planner offered only the single worst failing building for repair, and when its type needed a good the nation lacked (metal, electronics) the city repaired nothing. It now repairs the worst building it can afford (`89d4ef8`). Era 7 B5 PASS (lowest world 0.565, was 0.450); era 1 B5 PASS (lowest 0.659); B1, B3, B4 PASS at both eras; B2 reported only, as the lean is now ethos-only (`docs/data/round11/owner-1214/condition/README.md`).
- Planning distribution (read-only, rule unchanged): era-7 product ≥ 1 7.00 %, ≥ 0.75 9.36 %, ≥ 0.5 12.85 % of 52,990 decisions; era-1 4.30 / 5.45 / 9.33 % of 35,255. Collapse and housing effects under 0.5 and 0.75 are not measured (counterfactual run needed).
- Gate at `4081300`: tsc exit 0; vitest 943 of 944 passed, the one timeout (`ethos.test.ts`, 240 s, cause not established; a flake risk) passes 9/9 alone. VALIDATION §10 fix round 2.
- Fix round 3 (`c8e7fe1`, owner decisions of 2026-12-03). B1 is now the rushed collapse hazard ratio: rushed against unrushed collapses per standing building-year (year-end sample), ≥ 2. Era 1 11.58 PASS; era 7 7.92 PASS. B2: era 7 PASS, underpowered (7 authoritarian nation-years); era 1 FAIL, not evaluable (0 nation-years). B3 PASS both sets. B4 PASS (4.11 %, 3.02 %). B5 (new): funded cities hold Fair, PASS both sets (lowest world 0.682 era 1, 0.534 era 7).
- Repair tuned (`repairScore` 1.2 → 2.5, scaled by share against the default): funded cities no longer fall below Fair in the probe. Collapses fell with it (era 7 7,427 → 2,199; era 1 137 → 76), so the B1 trend is a correlation with the stock fix and the repair change together.
- Gate at `c8e7fe1`: tsc 0; vitest 86 files, 946 passed; build 0; e2e 135/135; a11y 84/84 (0 moderate/minor); advance-audit 36/36; mode-audit 129 of 132 promises at 3/3 (industrial late and coal, islands sea trade at 2/3); bench 139.6 ms/year first century (one run); hash probes: era 1 unchanged, era 7 a new baseline. VALIDATION §10 fix round 3.
- Open: repair at 2.5 outranks a food shortage under a 6 % deficit (advance audit holds; no famine-specific check). Three mode promises at 2/3, not investigated. B2 underpowered.

- Fix round 4 (4b, measured numbers in VALIDATION §10 "Fix round 4"): planning test "keeps access" is a fixture change (plan-1 built out by year 40); sample pooled over three seeds (`5e1488d`, ruling R-C2), access holds (0 violations). Round11 `04f219c` merged (`c9c6cca`).
- Fix round 4b gate at `c9c6cca`: tsc 0; vitest 1022 of 1023 (one open failure: `causal.test.ts` #4, precondition "a pair that would stay at peace"); build 0; e2e 145/145; a11y 88/88. Not ruled on.
- Open after the merge: era 7 B5 fails (two worlds, 0.449 and 0.496); the famine final2 totals do not reproduce (observer e10 1,311,273 against 2,449,828; worst nation y20 0.592 against 0.777); hash baselines from fix3 are out of date.
- Advance audit 36/36 at merged HEAD; era 1 B1 5.62 PASS, B2 FAIL (no nations of either government form), B3 PASS, B4 7.63 % PASS (margin 2.4 points), B5 PASS.

- Fix round 5 (the last round, measured numbers in VALIDATION §10 "Fix round 5"; report `.superpowers/sdd/2026-12-02-building-condition/fix5-report.md`). Root cause of the famine regression located: the rush trigger reads the homeless share, and developed starts begin homeless (the bootstrap stops at a project cap). With rush disabled, observer-e7-1 matches 04f219c row for row. Repair and built-out land were tested and rejected. No sim fix committed: the fix needs an owner ruling (capping pressure at 1 meets the famine targets but fails B1).
- Fix round 5 numbers (HEAD `5cec25f`): observer e10 1,311,273 (target 1.52M, met); realistic e10 756,889 (target 0.72M, missed); worst nation y20 0.592 (target 0.777, missed). Ablation: rush disabled gives 1,194,937 / 515,022 / 0.903.
- Open after fix round 5: era-7 B5 fails (0.449, 0.496; still fails with rush capped); causal #4 fails (behaviour change from early wars, not a fixture shift; passes with rush off); era-1 B2 n/a. Hash baselines replaced (fix3 files). Advance 36/36.
- Fix round 5 gate: tsc 0; vitest 92 of 93 files, 1022 passed, 1 failed (causal #4), 1 expected fail (parked start-housing test, `it.fails`); build 0; e2e 145/145; a11y 88/88 (0 moderate/minor).
- Task 7 (2026-12-04, owner decisions): rush cap on homelessness only at 1 (owner ruling R-C5; `9a91f28`; supersedes the whole-pressure cap `153e1a3`, which is reverted in `22b2605`); the capital-boom term is unchanged. Era-7 B5 cause: a failing funded building was never reached by the planner walk (8-site cap hit in 19.5 % of repair-candidate calls; affordability blocked 12.0 %). Fix attempt 1 (`6b20b64`, repairs tried after the cap) passes B5 in all six worlds (0.541–0.662); attempt 2 not used. HEAD famine: observer e10 1,363,913 (≤ 1.52M), realistic e10 618,151 (≤ 0.72M), worst y20 0.903 (≥ 0.777), all met. Advance 36/36. Gate: tsc 0; vitest 94 files, 1025 passed, 2 failed at this point (superseded: both closed in fix round 1 and fix round 2); 1 expected fail; build 0; e2e 145/145; a11y 84/86 (superseded: the inherited focus failures are cleared by the merge, see fix round 1). Open at the time: B1 not evaluable (0 rushed collapses); the audit script printing FAIL for not-evaluable rows (fixed in fix round 1). Detail: VALIDATION §10 "Task 7".
- Task 7 fix round 1 (superseded in part by fix round 2): broke-arm fixture pinned per tick (value 0.229; test passes); causal2 #10 was a measurement defect (asymmetric skip set counted the arm's own research target; 337.51 vs 243.79 becomes 0.0000; claim unchanged); audit prints "not evaluable (n = …)" for B1/B2. At the merged HEAD: famine 1,363,913 / 618,151 / 0.903 (all met), advance 36/36, hashes unchanged, audits' band values unchanged. Gate: tsc 0; vitest 95 files, 1047 passed, 1 expected fail, 0 failed; build 0; e2e 145/145 (first run 144/145 on a timing-sensitive reduced-motion eruption sample, rerun 145/145); a11y 88/88, 0 findings. Open: parked `it.fails` test; B1 (both eras) and B2 (era 1) not evaluable.
- Task 7 fix round 2 (superseded in part by the final fix wave: its famine and audit figures; review findings; owner rulings R-C4b, R-C5; `22b2605`): the rush cap covers homelessness only (overflow term at 1); the capital-boom term is uncapped, as before Task 7. causal2 #10 measures every learnable tech (baseline and numerator on the same set); the delta is the research rate and passes. At HEAD: famine observer e10 1,382,086 (≤ 1.52M), realistic e10 618,479 (≤ 0.72M), worst nation y20 0.776 (**misses ≥ 0.777 by 0.001**, `realistic-e7-famine-1`); advance 36/36; era-7 hash seed a year 2 changed (baseline replaced). Audits: B1 not evaluable in both eras (n = 0 rushed collapses; rushed building-years 2,110 era 1 and 795 era 7); era 1 B4 7.63 % and B5 min 0.513; era 7 B5 world 2 rests on one funded settlement. Repair-versus-wear reconciliation does not close (restored 1.84 × wear); the 48 % figure is withdrawn. Gate: tsc 0; vitest 95 files, 1047 passed, 1 expected fail, 0 failed; build 0; e2e 145/145; a11y 88/88.
- Final-review fix wave (2026-12-04; VALIDATION §10 "Final-review fix wave"; commits `6f83182` R-C1, `6af8bdb` minors and R-C7 wording, `c91210a` Repairs queued). Owner ruling R-C7 (wording): the homelessness term is capped at 1; a nation whose own lean (rush propensity from institutions and ethos) is above 1 still rushes under full homelessness pressure. The capital-boom term is uncapped (R-C5).
  - R-C1: an in-flight repair yields to a farm under a food deficit (TDD: RED `expected 2 to be 10` against HEAD, GREEN after). A displaced repair's paid progress is not refunded.
  - Measured at `c91210a`: vitest 96 files, 1052 passed, 1 expected fail, 0 failed; build 0; e2e 145/145; a11y 88/88; advance 36/36; frame-time check (`tools/perf-closeup.mjs`, emulation, CPU ×4): close-up on median 100 ms, p95 183 ms; close-up off median 133 ms, p95 200 ms. Soak not run.
  - Famine: observer e10 1,064,956 (≤ 1.52 M met), realistic e10 529,290 (≤ 0.72 M met). **Worst nation era 7 misses the ≥ 0.777 regression line: `realistic-e7-famine-1` 0.618 (was 0.776) and `observer-e7-famine-1` 0.714 (was 0.832); attributed to R-C1 by A/B, mechanism untraced. The owner line (no nation loses more than 50 % of its start population by year 20) holds. **Answered by the owner (2026-12-06): the 0.777 line does not bind; 0.618 stands; the gate is the owner's 50 % line.**
  - Audits: B1 not evaluable in both eras (era 1 n = 0 of 75 rushed collapses; era 7 n = 0 of 1,179). B2 era 7 PASS (0.548 vs 0.265); era 1 not evaluable. B3, B4, B5 PASS in both eras (era-7 B5 min 0.535; world 2 now 13 funded settlements).
  - Hash: no change at the probe seeds from R-C1. The era-7 `hash-a` year-2 change at `22b2605` is caused by the uncapped capital-boom term (tick 117, a capital at boom 1.815, product 1.004 against 0.553 under the whole-pressure cap).
  - Deferred gaps: `s.rushing` lags (not cleared on completion or transfer; disclosed); fire spread ignores `disasterMult`; `src/rendering/cityLayer.ts:417` scaffolds the whole block.

## Round 11 (famine wave, branch r11-famine-merged; code 05b6c26, docs 6a6d4a4)

- **ACID saves (branch r11-acid, tasks 1 and 2 of the 2026-12-04 plan).** Task 1 made the summary describe the bytes (C1), made a failed save leave the device history unchanged (A1), checked the stored size on load (C2), chose the autosave slot inside its transaction (I1) and asked for strict durability (D1). Task 2 asks for persistent storage on a manual save only, shows whether saves are kept in the Save menu, and documents the guarantees in ARCHITECTURE §Persistence. Tests: `tests/persistence/acid.test.ts`, run with fake-indexeddb. Real browser durability is not tested. Gate (2026-12-04, final-review fix wave): tsc exit 0; `npx vitest run tests/persistence` 62/62; full vitest 979/979 in 85 files (exit 0, 1122 s, no timeouts); build exit 0; e2e 145/145 (exit 0); a11y 88/88 (exit 0). A failed encode now rolls back the device stamp, and `remove()` uses strict durability.

- **Founders audit (branch r11-founders, task 4).** Measured, not tuned: with Realistic rules, 2 founders always die out (the close-kin rule explains the clustered deaths; regional and scattered are not attributed), 10 founders grow in 17 of 20 runs only when clustered (3 of 20 regional, 2 of 20 scattered), and 50 or 100 founders grow in most runs. Observer control: 20 of 20 grow. The first run reported populations with band members counted twice (fixed in 25790fe, and the audit was rerun). The spread effects (regional and scattered against clustered) are confounded with groups not meeting: groups have no pull toward each other, and at 10 founders 14 of 20 regional and 11 of 20 scattered runs have two or more tribes at year 50. The audit measures founders plus the merge-radius rule, not spread alone. Whether groups should seek each other out is an open owner question for Part 2. Known gap: map placement has no keyboard path (WCAG 2.1.1), for the round-11 WCAG work. Numbers and limits: VALIDATION §R11, `docs/data/round11/founders/audit.md`.

- **CO2 calibration (branch r11-co2, commits 78c8ca8, d22663a, 055c44e and the fix round).** Airborne fraction 0.45 [E] (GCB 2024) and `emissionToPpm` 6.9e-12 [C]. Fit set (4 seeds): era-10 years 1-10 mean 2.455 ppm/yr (was 46.6). Held-out set (8 new seeds): mean 2.175 ppm/yr, which misses the 2.2-2.6 band; per world, 2 of 12 (fit realistic-1 and held-out observer-3, both 1.823) are 0.017 below NOAA's 2020-25 floor of 1.84, though inside its 2000-2025 range (1.54-3.33); accepted by ruling, not retuned. Tipping does not fire in 60-year era-10 runs (year-60 anomaly 0.82-1.46 C). Population at year 60 is +6.8 %; 300-year re-measure (6 new era-10 worlds, `docs/data/round11/co2/long300/SUMMARY.md`): population +6.8 % to +113 % at year 300 (4 of 6 decline from an early peak), warming 4.7-6.3 °C at year 300 (3 °C passed in years 108-173), tipping feedback now fires in real runs. **Open: the 0.004 decay double-counts the sink** (at year 300 it removes 80-108 % of the airborne emissions term), which makes long-run warming milder than the airborne-fraction model alone; not changed this round. Source: `docs/data/round11/co2/RESULT.md`.
- **CO2 long-run risk (partly answered):** population at year 60 is +6.8 % against the baseline, a consequence of less warming. The 300-year re-measure is done (`docs/data/round11/co2/long300/SUMMARY.md`): population is +6.8 % to +113 % at year 300, and warming 4.7–6.3 °C. The 0.004 decay term double-counts the sink; it is still open (known issue 3).

- *Superseded:* at the famine merge the era-10 targets were missed (observer 2,449,828 against <= 1.52M; realistic 1,479,100 against <= 0.72M; `docs/data/round11/t8d-famine/RESULT.md`, `merged/final2/`). On the building-condition code (`c91210a`, same 12 worlds) both are met: observer 1,064,956 and realistic 529,290 (`docs/data/round11/condition/final/`, VALIDATION §10).
- **Worst nation at year 20 (current, `c91210a`):** 0.618 (realistic-e7-1) and 0.714 (observer-e7-1), below the controller's 0.777 regression line, which was the famine merge's value. The owner line (no nation loses more than 50 % of its start population by year 20) holds. Whether 0.777 should bind was an open owner question; **answered 2026-12-06: it does not bind** (see Round 11 Part 2.1). (Earlier: the probe-B measure of 0.987 was not reproduced; B used a trailing refit.)
- Option B (staffed-farm output, cap by free labour, top-up after the cap) is committed. Finding [3] (fit before construction) is not applied: it breaks housing-to-pop and jobs.
- Three developed-start towns still miss their reserve target after the cap, listed as `KNOWN_GAPS` in `tests/sim/developedFood.test.ts`. Open owner decision. Not re-checked after the final-review fix wave.
- Gate: tsc exit 0; full vitest 897/899 (ethos and refugia timed out under 8 workers, both 10/10 alone); build exit 0.
- **Era-10 electricity (round 11 Part D, `fuelYieldMult` 15 [S], PARAMETERS):** the median household share of demand went from 0.104 to 0.523 at era 10 (20 values per file, `docs/data/round11/t8d-elec/pass2/CORRECTIONS.md` item 5). The round-10 finding was 1–10%. The multiplier is a stylized scale, not a sourced value.
- Options table: `docs/data/round11/t8d-famine/merged/options/options-table.md`.
- Open: the decision also asked to "find why developed-start towns produce only 75-90% of the food they were sized for in the first decade, fix that, and remeasure". Option B changes which food is counted (staffed farms), not the production shortfall. The cause is not diagnosed in round 11.

## Round 10 (nation count, Realistic sandbox, Slow pace, medium-themed feed, era typography, accessibility, game modes)

| Item | Status | Evidence |
|---|---|---|
| Honest nation count (tribes are not nations; singular forms; the line wraps) | Complete | `peoples.test.ts`; e2e at year 0 and 320 px |
| Realistic: grounded powers, empty start at year 0, Slow pace | Complete | `powerSets.test.ts`, `presets.test.ts`; e2e |
| Observer (the old hands-off mode) | Complete | `presets.test.ts`; byte-identical to round 9 before the history fixes |
| Slow pace | Complete; calibrated (VALIDATION §R10) | `pace.test.ts`; `scripts/pace-calibrate.ts` |
| The feed panel takes its medium; one scroll; the "every sheet grew instead of scrolling" bug fixed | Complete | `mediumTheme.test.ts`; e2e |
| Era typography (8 mediums, postcards); no generic system fonts | Complete | `fonts.test.ts`; DESIGN-REVIEW §R10 |
| Nation tabs on phones (swipeable, ARIA), header actions, following a nation or a tribe | Complete | e2e |
| WCAG 2.2 AA audit, Chromium and WebKit | Complete (automated and scripted) | `run-a11y.mjs`; DESIGN-REVIEW §R10 |
| Game-mode audit: fixed developed start eras, a diplomatic past, slayable monsters, explorers, sea routes, Island Realms (era 3) and Space Race (era 13) start eras | Complete | `promises.test.ts` and 5 more test files; VALIDATION §R10 |

## Round 9 (device-labelled saves, close zoom, follow camera, warming, unemployment, WebKit)

| Item | Status | Evidence |
|---|---|---|
| Saves labelled by device (history, fixed origin, Load screen grouped, device name in Settings) | Complete. A "device" is a browser profile, not hardware. | `device.test.ts` (8); e2e in both browsers |
| WorldBox-style close zoom (readable sprites, real residents, notables and crowds, herds, bands, smoke and flags, tap a person) | Complete | `closeup.test.ts`; e2e; screenshots `docs/images/r9-close-zoom-*.png` |
| Follow camera and favourites (+ keyboard zoom) | Complete | e2e (follow, favourite) |
| Warming: power urgency and clean-power bonus | Complete, **modest**: warming 6.26 → 6.14 °C (4-world mean, mixed across worlds) | VALIDATION §R9 |
| Unemployment: elder-care jobs | Complete, **modest**: 12.4% → 11.3% (4-world mean, one world rose) | Counterfactual test; VALIDATION §R9 |
| Safari/WebKit testing | Complete in emulation (74/74 locally, step added to CI). **No physical iPhone or Mac tested.** | VALIDATION §R9 |
| Code review of the round-9 diff | 9 findings, all fixed | VALIDATION §R9 |

## Round 8 (city composition, public jobs, climate, leftovers, code guide)

| Item | Status | Evidence |
|---|---|---|
| Public-service jobs | Complete | Counterfactual test; modern unemployment 22.6% → 12.4% (4-world mean) |
| City composition (workshops, schools) | Complete | `round8.test.ts`; VALIDATION §R8 |
| Climate response (policy follows warming, clean power, electric steel, merit-order dispatch, finite feedback store) | Complete. The feedback fix does most of the work; the levers are measured as small (about 4% fewer emissions in a test world). | Warming 7.96 → 6.26 °C (4-world mean) |
| Round-6 leftovers (ethos signature, landmark clipping, ruins, chunk edges) | Complete | `round8.test.ts` |
| Code guide (`docs/GUIDE.md` and `/guide/`) | Complete | `tests/ui/guide.test.ts`; e2e |

## Round 7 (concept effects, render-cache freshness, city life, jobs, WorldBox-style caching)

| Item | Status | Evidence |
|---|---|---|
| A map effect for every concept (123 powers, every event type), area rings, sequences, a per-place cap, screen flashes | Complete | `conceptFx.test.ts` (coverage, one source, hooks, cap, determinism); e2e (an earthquake plays and ends) |
| Reduce motion everywhere (still markers, no flash, sheets without animation) | Complete | e2e reduced-motion run; renderer collapses sequences |
| Render caches follow every concept ("recall cache") | Complete: **9 stale-drawing cases found and fixed** | `cacheFreshness.test.ts` (every power and 30-year runs from 3 eras) |
| WorldBox-style zone caching of the overview and overlays | Complete | `pixelCache.test.ts` (byte-equal to a full rebuild); PERFORMANCE §2d |
| Jobs tracked and shown (41 occupations; history per nation) | Complete | `occupations.test.ts`; e2e (jobs panel) |
| Streets and parks at real-world rates; traffic from demand over capacity | Complete. Parks are simulated (target and zoning) and drawn; streets and traffic are drawn and derived. | `cityLife.test.ts`; VALIDATION §R7 |
| Homes past huts and caves (16 forms) | Complete (a visual and reporting mix; the housing stock is unchanged) | `cityLife.test.ts` |
| Highways and future roads; road networks share trunk lines | Complete | `cityWorks.test.ts`; close-up arterials |
| Renovation, build-up and redevelopment, counted per settlement | Complete | `cityWorks.test.ts` |
| Repeated "third straight title" headlines | Fixed (pre-existing) | sports test |
| Whole-branch review | 8 findings, all fixed | VALIDATION §R7 |

Round-6 deferred minor fixed in round 7: blocks now use the simulated road tier (arterials and highways).

Deferred minor findings from the round-6 final review:
- an ethos switch between militarist and mercantile (same block signature) waits for another change to redraw;
- fences and streets across a map-chunk boundary update within a year;
- tall landmarks in a chunk's first row can clip;
- some planning tests check less than their names suggest;
- ruins count as built for planning but open for drawing.

## Bug ledger, rounds 4 and 5

Each fix has a regression test. "Mutation" means the test was confirmed to fail with the fix reverted.

| # | Severity | Root cause | Fix | Regression evidence |
|---|---|---|---|---|
| 22 | High | Malthusian ceiling in modern worlds: fertility ignored development, and starvation only scaled existing mortality. | Development-driven fertility transition; additive starvation mortality | `modern.test.ts` (mutation); 1,000-year runs |
| 23 | High | Metal collapse: deposits ran dry and modern extraction did not scale. | The industrial extraction factor raises both the rate and the recoverable reserves; concrete substitution capped per job | `modern.test.ts` (mutation, including the per-step cap bug) |
| 24 | High | Spaceports were never built: capital-only placement, a 2×2 footprint, circular priority, and an electronics deadlock in which households ate the reserve. | Largest city; priority by scarcity; construction reserve | `modern-civ.test.ts` |
| 25 | High | All modern nations converged to the same government (single-faction ideals ratcheted). Developed starts were all democracies. | Contested hereditary rule and military influence; randomized institutions | Diversity test |
| 26 | Medium | Ethos collapsed onto one archetype. | Relative scoring with hysteresis | `ethos.test.ts` |
| 27 | Medium | Traditionalist caution 0.8 hit the autarky threshold, so trade closed by accident. | 0.7 | Covered by the trade tests |
| 28 | Medium | Feed scroll text lower-cased proper adjectives. | Colon format | `feed.test.ts` |
| 29 | Low | The world app frame said "0% of people online" because it read no nation. | Population-weighted world share | `feed.test.ts` (mutation) |
| 30–36 | Low | Security R5-1…R5-6: no CSP, no frame protection, a third-party font, unvalidated preferences, loose round-5 save fields, mutable CI action tags. | See SECURITY.md §2 | `tests/security/hardening.test.ts` (9 mutations caught) + 5 e2e checks |
| — | Doc | The water-first claim (90.5% vs 83.6%) came from a 2-seed sample. | Corrected: over 8 seeds, 82.4% vs 81.6% (within noise); the test checks the outcome only | ROADMAP, VALIDATION |

## Known issues and next steps (ranked)

0. **Art Task 9 (2026-12-15, `docs/VALIDATION.md` §R11 Art: new buildings audits):** B1 era 7 is below 2 at 24 worlds on base (1.93; branch 0.85 after the builder reserve). The era-1 B1 check at 6 worlds fails on the branch (1.71, one rushed collapse of 28; base 3.90). Owner 2026-12-15: "Accept, redesign B1 later." Repairs now prevent most collapses, so a collapse-count ratio cannot show the cost of rushing, and repair timing for rushed buildings was not measured.
   - **Open: B1 redesign.** Measure the cost of rushing by condition wear (rushed vs unrushed condition loss per year), not by collapse counts.
1. **Modern unemployment:** 5–14% in the round-10 runs (mean 10.8%; round 9: 11.3%). Automation still displaces labour faster than services absorb it.
2. **City composition:** fixed in round 8 (workshop and school targets capped). Existing districts are retired gradually through redevelopment, so old cities change over decades, not at once.
3. **Warming is still strong:** round-10 runs reached 5.7–7.7 °C by year 1,000 (mean 6.49 °C). Round 11 recalibrated the CO₂ emissions term to observed rates (airborne fraction 0.45, `emissionToPpm` 6.9e-12; `docs/data/round11/co2/RESULT.md`). In era-10 starts over 300 years, warming is 4.7–6.3 °C at year 300 (6 worlds; `docs/data/round11/co2/long300/SUMMARY.md`). That is a different, shorter run, not a re-measure of the 1,000-year figures. The 0.004 decay term double-counted the sink; the owner replaced it on 2026-12-10 with the slow carbon-cycle mode, 1/394.4 per year (Joos et al. 2013, Table 5). On the same seeds the first decade holds (2.47 ppm/yr fit set, 2.22 held-out, all 8 held-out worlds within NOAA's 1.84–3.33) and warming at year 300 rises to 5.5–6.9 °C (`docs/data/round11/co2/slowdecay/SUMMARY.md`). The hottest history (modern-2) lost a quarter of its population against round 9. Grid storage is still not modelled; demand reduction (efficiency) and carbon removal are untried levers.
4. **No physical-device verification (R13, R15).** WebKit now passes the e2e in emulation (round 9), including the CSP checks, but no real iPhone, iPad or Mac has been tested. Run the protocol in VALIDATION §8 on a device.
5. **Nuclear use was never observed** in the 20-world endings census (by design it is rare, and deterrence and the taboo work). This means the launch path is exercised only by tests, not by organic history.
6. **GitHub Pages header limits:** HSTS, frame-ancestors and similar headers need another host or a CDN (SECURITY.md §5).
7. **Some scenario goals are met only sometimes** (round 11 Part 1.3, 6 seeds per promise, `docs/data/round11/audits/mode-audit*`): fantasy, a monster slain 5/6; Space Race station 6/6 and two nations launching 5/6; Industrializing, Late Industrial within 120 years 5/6 and "coal-rich nations industrialise first" 3/6; Kingdoms temples 5/6; Islands sea trade 5/6. The coal promise is a within-world ranking; its causal test (removing coal lowers adoption in 6 of 6 worlds) is in VALIDATION §R10 second addendum. The Long Standoff organization was 6/6 in round 10 and 5/6 after the herd-movement change (`docs/data/round10/reports/task-8c-report.md`). The Space Race colony is a long-term goal and is not scored. The owner chose to keep the goals uncertain.
8. **Accessibility is verified by automated and scripted checks only:** no screen reader (VoiceOver, NVDA) and no physical device were used.
9. **Developed starts advance (fixed; the population fall was climate).** Round 10 found six Realistic era-11 starts still in era 11 after 300 years. After the round-10 Slow fix (`9c08792`), the round-11 advance audit shows 36 of 36 developed starts advancing (`docs/data/round11/advance/`; eras 4, 7 and 10, God mode and Realistic, 6 worlds each). The era-10 population fall was climate: CO₂ rose 7–12 ppm a year against an observed 1.5–2.4, and Part 1.2 recalibrated it. Research speed (read from the same audit's logs, 2026-12-10): the leader gains its next era in 65–123 years in God mode (era 4: 65–86, era 7: 101–123, era 10: 69–108) and 99–220 years at Realistic's Slow pace (era 4: 114–139, era 7: 157–213, era 10: 99–220). Era 10 to era 11 took about 30 years historically, so modern research is 2–7 times slower than history but does not stall. Owner 2026-12-14: Slow's research lever now fades across eras 7–10 (`c494360`). Re-measured at Slow pace: era 10 start 70–99 years (was 111–172; Standard 69–108), era 7 start 130–179 (was 155–194); all 12 worlds advance (`docs/data/round11/owner-1214/research-fade/`).
10. **Pandemics now occur in developed starts (confirmed; rate a little under target).** Round 10 logged none before the world-pandemic draw existed. Round 11 Part 1.3 (Realistic, era 10, 6 worlds × 300 years) logs 60 `pandemic` events in 1,800 world-years: 3.3 per world-century, against a design target of 4–5 scaled by connectivity. One event is logged per closed pandemic that killed at least 20, so 3.3 is a lower bound (`src/population/pandemic.ts:124-154`; VALIDATION §R11 Part 1.3). Round-10 disease audit: 4.6 pandemics drawn per century in modern worlds (`docs/data/round10/disease-audit-era10.txt`). Natural histories have many deadly epidemics (184–645 per 1,000-year run in round 5).
11. **Land predators persist when placed by hand, with limits.** At 100 years, out of 60 drops per species: wolves 56, great cats 42, crocodiles 50, seals 60 (`docs/data/round10/reports/task-8c-report.md`). The wild audit has 19 of 19 predator species persisting and 0 herbivore species lost to predation. Great cats are the weakest; the 1-herd-per-30-land-tiles cap was kept by the owner, and the cap A alternative gives more drops at +63% herds. The life audit is 149/153. Single drops are chaotic: one world moves with unrelated changes, so the 60-drop counts are the measure. Herd counts are population units, so predator-to-prey ratios are stylized (MODEL.md).
12. **Device labels are per browser profile:** clearing site data or using a second browser makes a new "device". There is no cross-device sync (by design: no server).
13. **Frame budget not met (round 11).** After the 2026-12-10 render fixes the overlay pass is 4–8 ms (was 64–88), but the emulated phone still presents p95 100–117 ms far, 150–200 mid and 150–183 close against 33; desktop GPU holds 16.7 at far and close and misses mid (33–50). A profile puts a quarter of the phone frame in the simulation step and 41 % in native raster. Owner 2026-12-14: build a WebGL renderer, hybrid and layer by layer (`docs/superpowers/specs/2026-12-14-webgl-renderer-design.md`). **Implemented on `r11-webgl-art` (2026-12-15), final-review fixes in fix rounds 1 to 3.** The default, Auto, picks WebGL2 unless the GPU is a software rasteriser (SwiftShader or llvmpipe), phones included; Settings → Renderer can force WebGL or Canvas. The desktop numbers are measured at **Low quality** (Auto's guard) with the **vsync cap** of 60 Hz: mid p95 is 16.7 ms with WebGL against 33.4 ms with Canvas (3 interleaved rounds each, `--gpu`; the target is met). 16.7 ms is one vsync interval, so far and close sit on the cap for both renderers, and the mid gain shows as headroom (work p95 12.8 against 21.8 ms). The emulated phone (the host GPU under the ×4 CPU throttle, not a phone GPU) showed no gain: far work p95 was 29.1 to 30.4 ms with WebGL against 18.1 to 25.9 ms with Canvas, and both renderers miss 33 ms. **Real phone: pending.** The owner can check it with Settings → Show frame rate on the live site, then Settings → Renderer → Canvas to compare. Measurements: PERFORMANCE and VALIDATION §R11 WebGL renderer.
14. **Colonies (owner 2026-12-14).** An over-cap colony shrinks by at most 10 % of its people a year (`BALANCE.colonyOvercapShrink`, fix I-1); the owner confirmed the bound. Fixed with it: colonies no longer freeze when their nation has no spaceport or when they are independent; a fallen nation's colonies pass to its conqueror or AI, or become nations of their own; pandemics and engineered pathogens reach colonies by supply traffic (`0ef506b`). `ENGINE_VERSION` 0.3.0.
15. **The world news strip is paced (owner 2026-12-14).** It was on screen 66–70 % of the time at 1× and always at 4×; routine news now stays in the Feed panel and the strip rests 40 s between stories (on 15–18 % at 1×, 31–39 % at 4×; `docs/data/round11/owner-1214/feed/strip-rate.txt`).
16. **Done and merged (2026-12-23, `c37c784`):** art sub-project 2 (hand-drawn buildings: housing, civic, industry, the seven new buildings), varied city blocks and the style pass. Design approved by the owner 2026-12-14 (`docs/superpowers/specs/2026-12-14-art-buildings-design.md`). Evidence: VALIDATION §R11 Art (Task 9), §R11 Style pass, and §R11 Art: slices, city blocks and the gate (Task 12).
17. **Flaky gate checks (WebGL work, round 11 Task 10; (a) not root-caused).** (a) The Chromium e2e check "close tier: the sprite layers issue ≤ 8 draw calls" failed once with 11 draws and passed with 5. The draw count is texture-page switches in draw order, so it depends on world state. The cap is now 16 (ruling; see VALIDATION §R11 WebGL renderer); a batching regression between 9 and 16 draws is not flagged. (b) The WebKit a11y check "phone: keyboard focus is visible on every stop" failed once on an off-screen focus stop, the Inspector select "Decree a mission", and passed on rerun (also seen once on 2026-12-14). **Cause found and fixed 2026-12-23** (item 23). Both are reported as first run and rerun in VALIDATION. (c) **Fixed 2026-12-23:** "the sick-town marker goes when the town recovers" failed twice in CI because the test looked at the town only once; it now looks every 50 ms (VALIDATION §R11 God hand, GitHub Actions audit). (d) **Fixed 2026-12-23:** "the frame stats keep publishing" failed once on WebKit in CI because it watched one value that can stay the same for seconds; it now watches all five and waits for a publish after the restore.
18. **Art owner review (closed, 2026-12-23).** The owner judged all 13 items and then asked for calmer, smaller nature. Built: dam foam and barn cross back, a dark third wooden house, redrawn police stations (approved: "Yes, use them"), plants in more shapes, soft city edges with greenery, one pixel size up close, a calm meadow green in place of the lime, and a 13 % nation tint in the close view. Evidence: VALIDATION §R11 Art review; answers in `docs/superpowers/plans/2026-12-23-art-review.md`. Still at the old, larger pixel size up close: volcanoes, building sites outside towns, camps, ruins and craters.
19. **Mid budget (owner 2026-12-18: "Accept on the average, re-measure later").** The 95 % upper bounds of three rows stay over 3 ms, so the budget is **not demonstrated** for them: nature 3.43 ms, era swaps 3.07 ms, dressing 5.81 ms (these are the 95 % upper bounds; the means are under 3 ms). Close-tier A/B runs are inconclusive. Re-measure mid on a quiet machine or a real device after the merge (VALIDATION §R11 Style pass, "Mid budget status").
20. **STOCK_EXCHANGE and MINT were 0 at every checkpoint y25 to y300 in grown world ind11; whether the other late types appear in play is not measured (open).** The committed run log of a 300-year grown world (save label `ind11`, `docs/data/round11/art/gate/grow-late-ind11.log`) records STOCK_EXCHANGE = 0 and MINT = 0 at every checkpoint from year 25 to year 300, and it tracks only the seven round-11 types, not the 11 late types (PLANTATION, GREENHOUSE, ROBOT_FACTORY, SOLAR, WIND, FUSION, NAVAL_BASE, SILO, SPACEPORT, DATA_CENTER, MEGASTRUCTURE). Whether those 11 are built in a grown world is **not measured in committed evidence**. The furthest era reached is not recorded. Their shots are dev-placed renders (`docs/images/art/industry/grown-types-fix1/shots-meta-placed.txt`). Open: check the gates and minimum populations so the late types appear in play.
21. **Not measured on a device.** The 16 MB painter cache budget (`CLOSE_PAINTER_CAP`, 4,096 tiles) is computed, not measured on a phone, and the real phone frame rate is still pending (Settings → Show frame rate on the live site). Emulation is not a phone test.
22. **Load-sensitive long sim tests (gate fix, 2026-12-18).** Seven long-test budgets were raised (VALIDATION §R11 Art). Task 12 changed no assertion; the branch as a whole changed the assertions listed in VALIDATION §R11 Style pass (final review I4, each with its reason). Two full runs then passed: 153 files, 1,921 passed, 1 expected fail. Residual: the `beforeAll` of `tests/population/explorers.test.ts` (900 s) timed out once under heavy load. Final fix wave (2026-12-18): the same hook timed out in the full run and when the file ran alone (a CPU load check after the runs read 92 %), so the gate is not green on that file (VALIDATION §R11 Style pass, final-review fix wave); the budget was not changed in that wave (`docs/data/round11/art/city-blocks/full-vitest-task2.txt`). Final-review residual (2026-12-18, god-hand Task 0): the `beforeAll` budget of the sea-trade block in `explorers.test.ts` was raised from 900 s to 1800 s, with the evidence in `final-fix/vitest-explorers-alone.txt` (HookTimeoutError at 900,000 ms) and `final-fix/vitest-explorers-alone-controller.txt` (706 s pass).
23. **WebKit a11y focus-stop failure (closed, 2026-12-23).** The focus check sometimes found the "Leader's biography" button off screen (first 2026-12-18, `docs/data/round11/art/gate/a11y-webkit.txt`; again 2026-12-23). Cause: WebKit scrolls to a focused control just after the key press, and the check looked before that; every such control was in view 150 ms later (`docs/data/round11/art/review/gate/a11y-focus-scroll-webkit.txt`). The check now waits up to 0.5 s; a control that stays off screen still fails.
24. **God hand: done and merged (2026-12-23, `c37c784`); fist and pointing finger redone after the owner's look.** Every tool shows an animated hand on a mouse; placing drops and selecting grabs. The owner chose "Fix both": the closed fist now shows four curled fingers and a thumb, and the idle pointing finger only bobs. Drawing only, state hash unchanged. Sheets: `docs/images/art/hand/fist2-*.png`. Evidence: VALIDATION §R11 God hand.
25. **Floor repair is weaker than its comment said (closed: the owner chose "Keep it as it is", 2026-12-23).** A hungry town that has started a farm this year may repair a building about to collapse, but the repair competes on score, so above a food deficit of about 6 % another farm still goes first (`src/civilizations/urban.ts`, `rankCandidates`). The 2026-12-15 audits ran on this behaviour. Making the repair always win would change histories and need those audits again.
26. **Town structure (in progress, owner 2026-12-23).** Towns are drawn as equal square blocks with the same lane on every side, and the simulation places factories near the centre (71 % of the inner ring of the largest era-10 test city, `docs/data/round11/art/town/ring-mix-before.txt`). The owner chose the full town plan ("Do what is recommended; verify each city has a random but realistic layout as well") and factories at the edge. The second changes histories, so its balance checks go to the owner before it is live. Spec `docs/superpowers/specs/2026-12-23-town-plan-design.md`, plan `docs/superpowers/plans/2026-12-23-town-plan.md`.

## History

The round-2 ledger is kept below for reference.

### Bug ledger, round 2

Each fix has a regression test, and "mutation" means the test was confirmed to fail without the fix.

| # | Severity | Root cause | Fix | Regression evidence |
|---|---|---|---|---|
| 1 | High | Population created or destroyed outside any flow: the founding profile summed to 1.007; settlers and migrants vanished; repression deaths were recorded but nobody was removed; colonies started from nothing; per-band rounding. | Cumulative population ledger and conservation fixes | 9 ledger tests (mutation); tick probe and fuzzer clean |
| 2 | High | Industrial and modern unemployment came from a fixed formula, because formal jobs covered only 2.5% of workers. | Demand-driven market services | Counterfactual test; 5-scenario comparison |
| 3 | High | Developed starts began with an 84–100% food shortfall. | Size the population to the land and lay out farmland | Fed-starts test |
| 4 | High | Public debt compounded to Infinity (8 of 20 seeds). | Interest capped at 25%; forced restructuring above 3× income | Test (red→green); 20-seed rerun |
| 5 | Medium | Spoilage was counted as negative investment, so future-era GDP went negative. | Spoilage excluded from ΔInventories | Test |
| 6 | Medium | Undo left the land flooded behind a ridge as grass, and left pit-filled elevation in place. | Undo re-derives hydrology; derived changes are captured in the stroke | Test (mutation, both halves) |
| 7 | Medium | Terrain powers cleared buildings without updating settlement counts. | `removeBuilding` | Covered by the powers test |
| 8–17 | Medium/Low | Security audit V1–V9 and S1 (gzip bomb, unvalidated decode, non-atomic save, hangs, URL beacon). | See SECURITY.md | 29 tests; 23 of 28 fail against the pre-fix decoder |
| 19 | High | Medieval stall in 2 of 4 natural worlds: foragers drove every domesticable species extinct, so domestication (and 146 techs behind it) became impossible. | Type-III hunting response (refuge populations) | `refugia.test.ts` (mutation) |
| 20 | High | Tech-tree dead end: 146 of 207 techs behind one geography-dependent tech. | Two historically wrong prerequisite edges removed | Structural test; `modern-3` now reaches Atomic & Space |
| 21 | Medium | New World screen applied the first preset in the list (now Realistic/observer) while highlighting Primitive Earth. | Apply the highlighted preset | E2E |
| 18 | Low | `foundSettlement`'s profile also inflated the starting population of developed civs by 0.7%. | Normalized | Ledger tests |

### Plan verification (round 2)

Tests the plan named, and where they stand:

| Status | Tests |
|---|---|
| Implemented this round | pathAvoidsWater, buildingTierFollowsEra, housingDrivesConstruction, undoRestoresTiles, seriesMatchState, decompositionSumsToChange (as the ledger tests), tradeBalanceSumsToZero, printingMoneyInflates, deficitBuildsDebt, warHasRecordedCauses, allianceObligationsJoinWar, automationDisplacesLabor, sanitationLowersDeaths, predatorsReducePrey, colonyRequiresSpaceTier, prereqsEnforced, speculativeGated, diffusionFromContact, tradeInterruptionHurtsDependentCity (#8), unavailableStorage, migrationFromV0, quota and interrupted-write handling, corrupted and truncated imports |
| Covered by equivalent tests | roadsReduceCost (#2), instability (#6), war (#4), religion (#9), drought (#1), pollution (#7) |
| Not implemented, with reasons | `terrainDefenseBonus` (the defense multiplier is a private function; battle outcomes are covered indirectly). `notAlwaysTotalConquest` (statistical: in the 20-seed sample, median annexations are far below median wars). `densityRaisesR` (sanitation was tested instead; the density term is a monotone formula). `foodConservation`, `historicLandmarksPersist`, `adoptionNeedsResources`, `industrialWorkersPushParticipation`, `nuclearDeterrenceLowersWarUtility`, `overhuntingCausesExtinction`, `secularizationWithDevelopment`, `cultureSurvivesConquest`, `knowledgeLossOnCollapse` (lower risk; next round). |
