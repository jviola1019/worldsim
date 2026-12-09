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
- **Part 2.1 Foundations is done** on `r11-foundations` (not merged; the owner merges): renderer split, zoom tiers with hysteresis, 32 px close layer, painters, style bible, overrides, quality guard, colony-growth fix. Evidence: VALIDATION §R11 Part 2.1, PERFORMANCE §R11 Foundations.
- **Sub-project 2 (art) is next**, then the rest of the Part 2 overhaul (validated city layouts, weather, currencies, postcards, simpler world creation, WCAG 2.2 AA). Start it with brainstorming and the owner's questions.
- **Open owner questions for 2.0:** should founder groups seek each other out; should Realistic's Pace be locked to Slow; does modern research stall in developed starts (STATUS 9); should rush propensity be ethos-only (condition ledger R-C7); bump ENGINE_VERSION (F15); the 0.004 CO₂ decay term double-counts the sink.
- **Foundations hand-off questions (one line each):**
  - Frame budget: missed on the emulated phone at every tier and on desktop mid; which perf lever next (STATUS 13).
  - Soak gate: confirm the leak gate (paused heap) plus the per-person gate (heap per million people) in place of the 10 % raw rule.
  - Zoom-out floor is now 2 px per tile (far tier reachable on any screen).
  - Nation colour: 1.7:1 against grass, below the WCAG 3:1 for graphics; fix in sub-project 2?
  - Own-work art: confirm the dedicated CC0 wording in `docs/ASSETS.md`.
  - Team-coloured sprites cannot be overridden until sub-project 2.
  - ENGINE_VERSION: colony behaviour changed with no bump; decide the bump and whether old over-cap colonies need a bounded shrink (STATUS 14).
- **State:** `main`, `claude/epoch-civilizations-unbound-dap8pc` and `round11` = `9961743` (round 11 Part 1, reviewed, CI green). Foundations is on `r11-foundations` (not merged to `round11` or `main`). Round-10 evidence: `docs/data/round10/reports/`; round-11 data: `docs/data/round11/`.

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
