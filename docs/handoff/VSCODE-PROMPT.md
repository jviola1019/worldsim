# Handoff: start EPOCH round 11 in Claude Code (VS Code)

## 1. One-time setup on your machine
1. Install VS Code and the **Claude Code** extension, then sign in.
2. Get the code:
   ```bash
   git clone https://github.com/jviola1019/worldsim && cd worldsim
   git checkout claude/epoch-civilizations-unbound-dap8pc   # has round 10 part C + this plan
   git checkout -b round11
   npm ci
   npx playwright install chromium webkit   # needed once on a local machine
   ```
3. Plugins and skills: in the Claude Code panel, run `/plugin` and install what's available. The plan names these by skill:
   - **superpowers.** Adds brainstorming, writing-plans, subagent-driven-development, executing-plans, test-driven-development, systematic-debugging, verification-before-completion, requesting/receiving-code-review, using-git-worktrees and finishing-a-development-branch. Install it with `/plugin marketplace add obra/superpowers-marketplace`, then `/plugin install superpowers@superpowers-marketplace`.
   - **frontend-design**.
   - **design skills**: accessibility-audit, design-critique, design-elevation, design-systems, interaction-design, ux-writing, ux-strategy, ux-research.
   - **design plugin**: accessibility-review, design-critique, ux-copy, design-system, design-handoff.
   - **engineering**: architecture, system-design, code-review, debug, testing-strategy, tech-debt, documentation, deploy-checklist.
   - **data and visualisation**: dataviz, data-visualization, create-viz.
   - built-in **/code-review**, **/simplify** and **/security-review**.
   - Browse `/plugin` for anything else that improves output: design, testing, performance, accessibility. Install only what you can see in the marketplace. I could not find or verify a plugin named "ponytail", so nothing in this plan depends on it.
4. MCP servers (optional, recommended). Check each command against the project's README before running it.
   - **Playwright MCP** drives and screenshots the game: `claude mcp add playwright -- npx @playwright/mcp@latest`.
   - **Chrome DevTools MCP** gives performance traces for the frame-rate budget: `claude mcp add chrome-devtools -- npx chrome-devtools-mcp@latest`.
   - **Context7** gives current library docs (Vite, Preact, Vitest, Playwright, Tailwind): `claude mcp add context7 -- npx -y @upstash/context7-mcp`.
   - **Figma MCP**, if you keep designs in Figma.
5. Tools outside Claude: a pixel-art editor such as Aseprite, if you choose sprite sheets in decision 2.0-2.

## 2. Paste this prompt into Claude Code

````text
You are continuing EPOCH: Civilizations Unbound (a deterministic pixel-art civilization god sim; TypeScript, Vite, Preact, Canvas2D, Vitest, Playwright). The repo is open in VS Code on branch `round11` (from `claude/epoch-civilizations-unbound-dap8pc`).

Read first, in order:
1. CLAUDE.md (project memory and standing rules).
2. docs/superpowers/plans/2026-12-02-round11-vscode.md — THE PLAN. Part 1 finishes round 10 (review of Task 8 part C, climate/electricity/famine tuning, long audits, every flagged follow-up, docs). Part 2 is the visual, city, UX and economy overhaul. Part 3 is verify, docs, standing to-dos and merge.
3. docs/data/round10/reports/ (evidence and the round-10 ledger) and docs/design/references/postcards/ (owner's postcard references for eras 1–5: composition only, never ship them).

How to work:
- Use superpowers:using-superpowers, then follow the plan's process exactly.
  - For Part 1, use subagent-driven-development task by task: implementer, then task review (spec plus quality), then the fix loop, with a ledger in .superpowers/sdd/.
  - Part 2 starts with superpowers:brainstorming. Ask me the plan's 2.0 questions ONE AT A TIME, each with your recommendation, before writing the spec. Then write the spec, get my approval, write the implementation plan, and execute it.
- Use the skills the plan names at each step:
  - frontend-design, design-elevation and design-systems for the style bible and art;
  - interaction-design, ux-writing and ux-strategy for UI and settings;
  - accessibility-audit and accessibility-review for WCAG 2.2 AA;
  - engineering:architecture and system-design for the renderer split;
  - dataviz for charts;
  - code-review, simplify and security-review before merging.
  - Use the Playwright and Chrome DevTools MCP servers to see the game and measure frame times.
- Keep every global constraint in the plan:
  - determinism (rendering draws no simulation RNG; prove it with a byte-identical encode);
  - honest docs (measured numbers only, "emulated" ≠ real device);
  - original art (WorldBox and Pokémon-town are style cues only);
  - WCAG 2.2 AA;
  - the frame-rate and soak budget;
  - TDD;
  - systematic-debugging;
  - verification before every claim.
- Ask me whenever a decision is genuinely mine: art pipeline, currency names, scope cuts, the land herd cap in 1.1, the Realistic Pace lock.
- Commit in small steps on `round11` and push to origin `round11`. Merge to `main` only after Part 3's whole-branch review is clean, and tell me before you do.

Start now: summarise the plan back to me in ten lines, list the plugins, skills and MCP servers you can actually see, then begin Part 1.1.
````

## 3. What's already done (so it isn't redone)
- **`main` (`acb0d6b`):** round 10 tasks 1–7 and Task 8 parts A and B, all reviewed:
  - era cap at 10;
  - three starts with an era confirmation;
  - realistic disease and world pandemics;
  - home-first, territorial predators with mature ecosystems;
  - the hover-hand fix and checkpoint names;
  - realistic disaster and disease visuals with size, depth and spacing;
  - the Slow-pace birth fix (developed starts now advance in 36 of 36 test worlds);
  - mode-promise fixes.
- **Work branch only (`acb0d6b..e46c79c`):** Task 8 part C (predators, seals, herd caps, airbursts, auroras), built and measured but **not reviewed**. It is Part 1.1 of the plan.
