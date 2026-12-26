# Memory

## Project
| Name | What |
|------|------|
| **EPOCH** | "EPOCH: Civilizations Unbound": deterministic pixel-art civilization god sim (TypeScript, Vite, Preact, Canvas2D, Vitest, Playwright). Docs in `docs/` (STATUS, VALIDATION, ARCHITECTURE). |

- Work branch: `claude/epoch-civilizations-unbound-dap8pc`. Do not open a PR unless asked.
- Docs must be honest: no invented benchmarks or test runs, and emulation is not physical-device testing.

## Current plan
**Round 11 (2026-12-02 plan `docs/superpowers/plans/2026-12-02-round11-vscode.md`; start prompt `docs/handoff/VSCODE-PROMPT.md`).**
- **Part 1 (finish round 10) is done and merged** (2026-12-04): the round-10 review, CO₂ calibration, electricity, famine, follow-ups, founders, ACID saves, building condition, the audits, the docs pass, the play-through fixes and the package upgrades. Results: VALIDATION §R11 (Part 1.3, play-through).
- **Part 2.1 Foundations is done and merged** (`90a4d25`, 2026-12-10): renderer split, zoom tiers with hysteresis, 32 px close layer, painters, style bible, overrides, quality guard, colony-growth fix. Evidence: VALIDATION §R11 Part 2.1, PERFORMANCE §R11 Foundations.
- **Owner follow-ups (2026-12-10) are done** on `r11-followups2`: pace locked to Slow, ENGINE_VERSION 0.2.0, far-tier halo (3:1 edge), three render perf fixes, slow CO2 decay (1/394.4), founders band seek, docs. Evidence: VALIDATION §R11 owner follow-ups; data in `docs/data/round11/owner-1210/`.
- **Art plan, varied city blocks, style pass and the god hand are done and merged** (2026-12-23, `c37c784`; hand plan `docs/superpowers/plans/2026-12-18-god-hand.md`). Art part 1 (`docs/superpowers/plans/2026-12-14-art-buildings.md`): hand-drawn housing, civic, industry and the seven new buildings with their sim effects. Then the city blocks (`docs/superpowers/plans/2026-12-16-varied-city-blocks.md`) and the style pass (`docs/superpowers/plans/2026-12-16-style-pass.md`). Gate and docs: VALIDATION §R11 Art (Task 12) and §R11 God hand, STATUS items 16 to 25. Open owner items: STATUS 18 to 21.
- **Owner decisions 2026-12-14 are done and merged** (`r11-owner1214`): repair fix (worst affordable building; B5 PASS at eras 1 and 7), Slow research fade from era 7, CI split and per-job Pages concurrency, colony fates (bounded shrink kept; no freeze; handover; pandemics reach colonies), rush lean ethos-only, paced news strip, ENGINE_VERSION 0.3.0. Evidence: VALIDATION §R11 owner decisions of 2026-12-14; data `docs/data/round11/owner-1214/`.
- **WebGL renderer (hybrid) is done and merged** (2026-12-15, `ee6b31d`; spec `docs/superpowers/specs/2026-12-14-webgl-renderer-design.md`, plan `docs/superpowers/plans/2026-12-14-webgl-renderer.md`): Auto = WebGL2 unless a software GPU; desktop GPU mid p95 16.7 ms (Low, vsync cap) vs Canvas 33.4; real phone pending (Settings → Show frame rate on the live site). Evidence: VALIDATION §R11 WebGL renderer and its merge record.
- **Art part 1, hand-drawn buildings: approved by the owner 2026-12-14** (spec `docs/superpowers/specs/2026-12-14-art-buildings-design.md`, plan `docs/superpowers/plans/2026-12-14-art-buildings.md`, 12 tasks). Send the owner contact sheets per slice. Task 9 (audits, ENGINE_VERSION 0.4.0 with floor repair and the builder reserve) is recorded in VALIDATION §R11 Art; era-1 B1 is open.
- **Art review is done** (2026-12-23, `docs/superpowers/plans/2026-12-23-art-review.md`; VALIDATION §R11 Art review): one pixel size up close, calm meadow green, soft city edges, lighter nation tint, redrawn police stations. Live since 2026-12-24 (`7c1ad09`).
- **Town plan is done and merged** (2026-12-24; spec `docs/superpowers/specs/2026-12-23-town-plan-design.md`, plan `docs/superpowers/plans/2026-12-23-town-plan.md`, `0e4821c`, live since 2026-12-24): every town has its own street plan, farms and quarries drawn as fields and pits, vehicles and the last drawings at house scale; factories at the edge (ENGINE_VERSION 0.5.0, changes histories). Rivers redrawn on the owner's "Fix rivers first" (`rivers.ts`, `717f73b`), full gate passed again. Balance and gate: VALIDATION §R11 Town plan. What the owner asked for, point by point: `docs/handoff/OWNER-REQUESTS.md`. Thin nation borders up close (owner: "Thinner with dark edge", `borders.ts`) are live since 2026-12-24 (`59d02d1`). The standing to-dos of this round are done: GitHub Actions audit, vite 8.4.6 (live, `a828c99`).
- **Simple start is done and merged** (2026-12-25, `cac3f7f`, live since 2026-12-25; spec `docs/superpowers/specs/2026-12-25-simple-start-people-design.md`, plan `docs/superpowers/plans/2026-12-25-simple-start-people.md`): people drawn from parts who walk, rest and work (`rendering/looks.ts`, `stroll.ts`, `art/people.ts`), a simple chunky hand in five colours (`art/hand.ts`; never another game's drawing), one person or a tribe, the New World screen with the real map first (`config/options.ts`), every start reaches the whole future, and an audit in which every choice, law, land shape, start and scenario proves itself (`scripts/preset-audit.ts`). Coups can happen again and land shapes keep their sea open: ENGINE_VERSION 0.6.0, changes histories. VALIDATION §R11 Simple start.
- **Disasters, northern lights and late eras are built** (2026-12-26, branch `r11-disasters`, not live before the owner's yes; spec `docs/superpowers/specs/2026-12-25-disasters-late-eras-design.md`, plan `docs/superpowers/plans/2026-12-25-disasters-late-eras.md`): disasters painted on the land they strike (`rendering/disasters/`), floods along rivers, tornadoes, eruptions by nature (`world/floods.ts`, `tornado.ts`), harm and toll for each (`scripts/harm-audit.ts`), news at reading speed, five late-era styles (`art/future.ts`, `eraTheme.ts`), homes and vertical farms for late towns (`urban.ts`). ENGINE_VERSION 0.7.0, changes histories. The owner accepted rule 3 at start era 3 (STATUS 30) and said yes to going live once tests pass (2026-12-26). VALIDATION §R11 Disasters.
- **State:** `main`, `claude/epoch-civilizations-unbound-dap8pc`, `round11` and `r11-webgl-art` move together. Open: re-measure mid on a quiet machine or a real device (STATUS 19). The repository is about 240 MB: commit only a few contact sheets per slice.

Round 10 (2026-11-20 to 24) covers:
- **Honest nation count** (`sim/peoples.ts`): bands are tribes; a nation needs a settlement.
- **Realistic grounded sandbox:** power sets in `powers/powerSet.ts`; empty start; Slow pace in `sim/pace.ts`.
- **Observer preset:** the old hands-off mode.
- **Medium-themed feed:** `ui/mediumTheme.ts`, with era fonts and one scroll.
- **Swipeable nation tabs.**
- **Accessibility audit:** `npm run a11y`, axe-core, also in CI.
- **Game-mode audit:** `scripts/mode-audit.ts`. Its fixes: developed starts in the right era, monsters slayable, explorers, sea routes, a diplomatic past, Islands era 3 and Space Race era 13.

Round 10 addendum (2026-11-25; plan `docs/superpowers/plans/2026-11-25-realistic-life-hand.md`, ledger `.superpowers/sdd/2026-11-25-realistic-life-hand/progress.md`):
- **Realistic = real world only** (`powers/powerSet.ts`: `realWorld`, `normalizeReal`, `holdsFiction`/`reconcileRealWorld` on load); every science-based tech; you place only humans and 24 real animals; disasters god mode only.
- **Placing hand** (`fx.hand`, `renderer.drawHand`/`drawHoverHand`).
- **Ecology fixes** (predation cap, realm, seeding) and **fuel order** (`economy/production.ts`).
- **Audits:** `scripts/life-audit.ts`, `scripts/events-audit.ts`, `scripts/lib/checkpoint.ts` (`CHECKPOINT=<dir>` resumes long runs after a restart).
- **Open owner questions (round 10 addendum):** modern research stalls in developed starts (STATUS 9). The pandemic question is answered (STATUS 10).

Round 10 second addendum (2026-11-25; spec `docs/superpowers/specs/2026-11-25-starts-disease-predators-design.md`, ledger `.superpowers/sdd/2026-11-25-starts-disease-predators/progress.md`):
- **Three starts:** Realistic, God mode and Observer.
- **Start era:** a setting, Prehistoric to Atomic & Space (`MAX_START_ERA` 10). No start at Digital or later, scenarios included (Space Race is now era 10). Starting after Prehistoric asks "Are you sure?".
- **Folded presets:** Kingdoms, Industrializing and Modern become era stops; Collapse and Alien become toggles; Random becomes a button.
- **Disease (approach B):** medicine cuts deaths more than spread, plus a world pandemic draw calibrated to history (Marani et al. 2021).
- **Predators (approach A):** hunt in home habitat first; leave home only when no prey is found, then go back. Fixes the hunger reset.
- **Fixes:** the hover hand on keyboard tool switch; checkpoint names include the run length.
- **Tuning:** Fantasy slay, coal-first, the Realistic village, Space Race and Standoff, and whether developed starts advance.
- **Events audit:** grows Realistic worlds from nothing, plus a Realistic start at era 10.

Quant documentation (round 10): `docs/METHODS.md` (reproducibility, experiment designs, statistical limits) and `docs/PARAMETERS.md` (generated by `node tools/param-registry.mjs`; every BALANCE coefficient needs a `[E]/[S]/[C]/[T]` class, and a test enforces it, so rerun the tool after changing balance.ts).

Plan: `docs/superpowers/plans/2026-11-20-round10.md` (spec in `docs/superpowers/specs/`). Ledger: `.superpowers/sdd/2026-11-20-round10/progress.md` (git-ignored; read it first after a restart). Results: VALIDATION §R10 and DESIGN-REVIEW §R10.

Round 9 (done, 2026-11-19): device-labelled saves (`persistence/device.ts`), WorldBox-style close zoom (`rendering/closeup.ts`), follow camera and favourites, power urgency and clean-power bonus, elder-care jobs, and WebKit e2e (`BROWSER=webkit npm run e2e`; also in CI). Plan: `docs/superpowers/plans/2026-11-19-round9.md`. Results: `docs/VALIDATION.md` §R9; data in `docs/data/round9/`.

Round 8 (also done) covered:
- public-service jobs;
- city composition;
- the climate response and a finite feedback store;
- the round-6 leftovers;
- the code guide (`docs/GUIDE.md` and `/guide/`, facts from `tools/guide-facts.mjs`; run it after adding source files).

Plan: `docs/superpowers/plans/2026-11-19-round8.md`. Results: `docs/VALIDATION.md` §R8; compare balance runs with `tools/balance-compare.mjs`. Known issues are ranked in `docs/STATUS.md`. Earlier rounds: §R7 and §R6 in VALIDATION, and `docs/ROADMAP.md`.

## Standing to-dos
Do these **after all other work is finished**, as the last step of a round:

1. **Audit GitHub tests:** check the GitHub Actions runs (`ci.yml`, `long-run.yml`, `pages.yml`) for failures, flaky e2e, skipped jobs and stale workflow steps. Fix whatever is wrong and record the results in `docs/VALIDATION.md`.
2. **Audit for the newest packages:** run `npm outdated` and `npm audit`, then upgrade dependencies and dev-dependencies (including GitHub Actions versions, e.g. `actions/*@vN`) to their latest stable releases. One known item is the vitest 5 upgrade from SECURITY.md. Rerun the full gate after upgrading (`tsc`, `npm test`, build, e2e, viewports) and update SECURITY.md and STATUS.md.

## Preferences
- Ask questions where a decision is genuinely the user's to make.
- Use skills and plugins where they apply, and verify before claiming something is complete.
