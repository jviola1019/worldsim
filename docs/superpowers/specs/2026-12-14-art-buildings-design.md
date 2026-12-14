# Art sub-project 2, part 1: buildings at close zoom (hand-drawn): design

Status: **draft for owner approval** (2026-12-14). No art code until approved.

## Why

At close zoom (32 px per tile) every building is today's 8- or 16-px map sprite scaled ×4 (`closeLayer.ts`,
`SPRITE_SCALE`, "placeholder until sub-project 2"). It reads as blocky and blurs the city's detail next to the 32-px
terrain, water and city blocks finished in Foundations. The owner's order: buildings first, then people and animals,
then terrain and water.

## Owner decisions already made

- Approach **B: hand-drawn** (2026-12-14): every close-zoom building is a hand-authored pixel grid, per building type,
  era tier and facing. No parametric kit.
- New buildings: fire station, police station, lighthouse, guild hall, stock exchange, mint, plaza. Each needs a sim
  role, an era gate and a test.
- People about 12 px tall at close zoom (applies to the next part; buildings are sized to match: a storey is 10–12 px).
- Own-work art is CC0 (docs/ASSETS.md); outside art only CC0, logged, redrawn (style bible §11).

## Goals

- 32-px-per-tile building art (64 px for the six 2-tile buildings) that follows the style bible: light from the top
  left, lit and shaded faces from the material ramps, outlines and 2-px hard shadows, era accents, team-colour slots.
- A building reads as its type at a glance (a school is not a house) and as its era (timber, then stone and brick,
  then concrete and glass).
- The seven new buildings exist in the sim with roles that change measured outcomes, and are drawn at all three tiers.

## Non-goals

- People, animals, vehicles, terrain and water (later parts).
- New mid-tier (8 px) art beyond the seven new buildings (mid keeps today's sprites).
- Animation beyond what exists (chimney smoke, flags); no new building animations.

## Anti-goals

- Copying any specific game's sprites, palettes or layouts (style bible §11).
- A building that cannot be told apart from its neighbours at close zoom, or whose colours fail the 3:1 contrast the
  halo and markers rely on.
- Mirroring a sprite to get another facing: mirrored art is lit from the top right, against the light rule.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| A. Parametric kit | Consistent and cheap to extend; buildings look generic | Not chosen |
| B. Hand-drawn grids | Most character; most work; style drift risk handled by the style bible and review | **Chosen by the owner** |
| C. Kit + hand-drawn landmarks | Middle ground | Not chosen |

## Design

**Format.** The same as today's art: text pixel grids in `src/rendering/art/` using palette keys (`px` blocks), so the
art is diffable, reviewable and rasterised by the existing pipeline. New sheets `close_housing.ts`, `close_civic.ts`,
`close_industry.ts`, keyed `bld32.<TYPE>.<tier>.<facing>`. The PNG override path (`public/sprites/overrides/`) stays
available for later hand-edited PNGs.

**Facing.** Two hand-drawn variants per sprite: `front` (door on the south face, used when the street is south, east or
west of the lot) and `back` (a south face with a side gate, used when the street is to the north). The street comes
from the city-block plan (`cityBlocks.ts`). No mirroring.

**Size.** One tile = 32×32 lot; a building may rise up to 16 px above its lot (roofs and towers), anchored at the
bottom centre as now. Two-tile buildings are 64×64 plus rise.

**Era tiers.** Each type keeps its existing tier list (`tiers` in `buildings.ts`); each tier gets its own grid. A type
without a tier-specific grid falls back to the nearest lower tier, then to today's ×4 sprite, so the game never shows a
hole while the slices land.

**Slices** (each one shippable, reviewed and measured on its own):

1. Housing: HUT to ARCOLOGY, all tiers, both facings (the bulk of every city).
2. The seven new buildings, with their sim roles (below), at mid and close.
3. Civic and commerce: palace, temple, school, library, university, hospital, market, bank, office, harbour,
   warehouse, park, granary, arena, monument, lab.
4. Industry, energy, military and transport: the rest.

**New buildings: proposed sim roles and era gates** (my proposals; each gets a test showing the effect):

| Building | Era gate | Sim role |
|---|---|---|
| Fire station | era 7 (Early Industrial) | Fires in its city spread less and burn out sooner; fewer collapses from fire |
| Police station | era 7 | Unrest in its city decays faster |
| Lighthouse | era 4 (Iron & Classical), coastal | Fewer losses on its city's sea routes; fishery output up |
| Guild hall | tech `guilds`, era 5 | Workshop and smithy output up in its city |
| Stock exchange | era 6 | Raises the nation's investment and trade income; one per nation |
| Mint | tech `coinage` (era 4) | Lower money cost of trade for the nation; one per nation |
| Plaza | era 3 | Public space: counts toward the green-space rule, raises loyalty and visitors |

## Validation

- A contact sheet per slice (every sprite, every tier, both facings, on grass, sand and snow) checked against the style
  bible rules by a test where possible (palette keys only, outline present, shadow direction, size and anchor) and by
  the owner's eye.
- Screenshot check at close zoom on three seeds (Playwright), before and after.
- State hash unchanged for the art slices (render only). For slice 2 the hash changes by design; the condition, mode and
  events audits are re-run.
- Full gate and CI; frame time at close zoom does not regress (tier-bench A/B).

## Calls made in this document (for the owner to check)

- Two facings (front and back), no mirroring.
- Up to 16 px of rise above the lot.
- Slice order: housing, then the new buildings, then civic, then industry.
- The sim roles and era gates in the table.

## Left to the builder

Exact palette-key choices per sprite within the ramps, detail density per tier, and the fallback lookup code.
