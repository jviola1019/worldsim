# Placing people one at a time, and the founders test: design

Round 11 · 2026-12-02 · status: **draft, awaiting owner approval**

## Intent (the owner's words)

> "When testing the difference between realistic and observer, also test how many humans are being dropped in the world when showcasing population and aspects. Each person should be able to be dropped in the world one at a time, and see how the amount of people dropped will affect world growth (2, 10, 50, etc.) along with how spread out they are."

Owner decisions:

- **Grouping:** "join nearby, meet later":
  - a person placed near a group joins it;
  - a person placed far away starts a new group;
  - small groups that wander into each other merge.
- **Who is placed:** "you choose each one", a woman or a man and an age.
- **Approach A:** the player tool, plus a test that places people through that same tool.

**Why:** to see, in play and in a measured test, how the number of founders and their spread decide whether a world grows, stalls or dies out. Also to compare that with the Observer start.

Items marked **(proposal)** are my calls and can be changed.

## How it works today

- **The Humans power** (`src/powers/powers.ts:192-207`) places a band of 18–28 people (`sim.rng.int(18, 28)`) with random ages and sexes, adults paired.
- **Each band founds its own nation** (`src/population/bands.ts:29-71`, `createCiv`).
- **Observer starts:** worlds begin with `startCivs` bands of 18–30 (`src/sim/bootstrap.ts:85`).
- **Bands never meet or merge.**
- **Couples form only inside a group and never between close kin** (`src/population/demography.ts:263-270`, `closeKin`). Children of a single founding couple cannot pair with each other.

## Goals

1. **One-person placing in God mode and Realistic.**
   - The player picks a woman or a man and an age band, and each tap places that one person.
   - The person joins a group within **3 tiles** **(proposal)**: the nearest human band or settlement.
   - Otherwise the person starts a new band of one and a new tribe.
2. **"Band of about 20" stays** as one choice in the same picker **(proposal)**, so the quick start remains.
3. **Small groups merge when they meet.**
   - When two human bands come within **2 tiles** and the smaller has **fewer than 10 people** **(proposal)**, the smaller joins the larger.
   - If the smaller group's tribe has no other band or settlement, the tribe ends with the cause "Merged into ⟨larger tribe⟩", and its people move to the larger tribe.
   - The under-10 rule keeps Observer starts (bands of 18–30) from merging unless they dwindle, so ordinary histories barely change.
4. **The founders test** (`scripts/founders-audit.ts`) places people by calling the same power `apply()` the tap uses, one person per call.
5. **Results go into the docs** with honest limits.

## Non-goals and anti-goals

- **No genetics or inbreeding model** beyond the existing close-kin rule. The report says so.
- **No claim that the numbers predict real human founder events.** Any real-world comparison is cited from a source fetched at the time, or left out.
- **No change to how Observer worlds are generated.** Any history change from the merge rule is measured and reported (hashes and populations), not hidden.
- **Anti-goal:** a test that measures a gap in the sim instead of founders. For example, lone people who can never meet. The merge rule is what prevents this.

## Constraints

- **Determinism:**
  - Placing draws only from the sim RNG, as `spawnBand` does today; the merge check is deterministic.
  - Rendering draws no sim RNG.
  - The same seed and the same taps give a byte-identical world (encode, `createdAt` zeroed).
- **Realistic mode allows only real people and animals** (`grounded`). One-person placing is `grounded`.
- **WCAG 2.2 AA:**
  - The picker is a labelled radio group (Woman / Man; Child / Young adult / Adult / Elder; plus Band of about 20).
  - It is reachable by keyboard.
  - The hand cursor's "next" label is text, not colour alone.
- **New coefficients are `[S]`,** registered in PARAMETERS.md: join radius 3, merge radius 2, merge size 10, and the age bands.

## Design

### Placing

- **`PowerCtx` gains `person?: { female: boolean; age: 'child' | 'young' | 'adult' | 'elder' } | 'band'`.**
  - Default: young adult; the first person is a woman.
  - **My call:** the sex alternates on every tap, per world. When the player picks a sex, the alternation restarts from that choice.
- **The age bands draw from the sim RNG** **(proposal)**:
  - child: 5–12;
  - young adult: 16–25;
  - adult: 26–45;
  - elder: 55–70.
- **A new `placePerson(sim, x, y, species, female, age)` in `population/bands.ts`:**
  - It joins the nearest human band or settlement within 3 tiles, with civ, culture and religion taken from the group.
    - A band, or a settlement in individual mode, gets the person in `members`; `bandId` is the band's id, or 0 for a settlement (`settlementId` is set).
    - **My call:** for a settlement in cohort mode, no person record is made; the cohort count for the person's age band goes up by one, as `absorbPerson` does today.
  - Otherwise it calls a one-person `spawnBand`, which founds a new tribe. That path takes a fixed sex and age.
  - It returns the group joined or created.
- **A feed post on every tap would flood the feed** **(proposal)**:
  - The first person of a new group logs "Divine hands placed a person on the land".
  - Joining a group logs nothing.
  - The Statistics "divine" count still records every person.

### Meeting and merging

- **The check runs in the yearly band pass** **(proposal)**, over bands sorted by id: for each pair of human bands within 2 tiles where the smaller has fewer than 10 people, merge.
- **Merging:**
  - The members move to the larger band, and its food stock is added.
  - The persons' `civId` changes via the existing ledger `transfer`.
  - The empty band is deleted.
  - If the smaller group's tribe has no bands or settlements left, `killCiv(sim, civ, 'Merged into …')` is called, with an ending of type `dispersal`.
- **Couples can now form across the former groups** at the next pairing pass. The existing close-kin rule still applies.
- **Large groups:** these already split at `BALANCE.bandSplitSize` (90), an existing rule that is unchanged. 100 founders placed together therefore become one band that soon splits; the report says so.

### Founders test

- **Matrix:**
  - N ∈ {2, 10, 50, 100};
  - spread ∈ {clustered, regional, scattered};
  - 20 seeds per cell;
  - 300 years;
  - 128² maps;
  - Realistic settings (empty start, real-world rules).
- **The control (my call):** the default Observer start on the same 20 seeds: era 1, the default `startCivs` bands of 18–30 (`src/sim/bootstrap.ts:85`), and no placed people. Its starting headcount is reported next to N.
- **Spread:**
  - **clustered:** within 2 tiles of a start site;
  - **regional:** random dry land within 15 tiles;
  - **scattered:** random dry land anywhere on the start site's landmass.
- **Sexes alternate,** starting with a woman. Everyone is a young adult, so every N is an even split. The game picker lets players do otherwise; the test fixes it for comparability.
- **Per run, at years 50, 100 and 300:**
  - alive or extinct (the year of extinction if extinct);
  - population;
  - bands, tribes, settlements and nations;
  - merges so far;
  - the year of the first settlement and of the first nation;
  - tiles settled (owned territory);
  - eras reached.
- **Outcome classes,** fixed before the run (my call):
  - **dies out:** population 0 at any point;
  - **stalls:** alive at year 300 with population below 2 × N, or average growth below 0.1 %/yr over years 200–300;
  - **grows:** everything else.

  The report gives the share in each class per cell.
- **Report:** a table per cell (survival share, median and quartiles of population), a short "what this shows" section, and the limits (no genetics, one map size, Realistic settings).
- **Data:** `docs/data/round11/founders/`. Checkpointed with `scripts/lib/checkpoint.ts`.
- **Run time is measured on one cell first.** If 260 runs × 300 years doesn't fit, cut the seeds per cell and record why. Never cut quietly.

## Verification

- **Unit tests (TDD), written first:**
  - a person placed within 3 tiles joins that group;
  - a person placed at 4 tiles founds a new band and tribe;
  - the chosen sex and age band are respected;
  - two placed people make one woman and one man by default;
  - two bands of 1 and 3 within 2 tiles merge, and the empty tribe ends as "Merged into…";
  - two bands of 20 within 2 tiles do not merge;
  - the merged people can pair at the next pass, except close kin;
  - the same seed and taps give identical encoded worlds.
- **Observer regression:**
  - natural-start hashes at year 0 are unchanged;
  - 50-year populations on the 3 hash seeds are compared with base, and any change is reported.
- **UI:**
  - a Playwright run places 2 people by keyboard and by tap;
  - axe passes;
  - a screenshot of the picker.
- **The full gate:** tsc, vitest, build, e2e, a11y.

## Left to the builder

- Exact picker layout inside the Dock, using the existing radio and segmented styles.
- How the hand cursor shows the next person: a sprite variant or a text label.
- The yearly band-pass hook point.
