# Art sub-project 2, part 1: buildings at close zoom (hand-drawn): design

Status: **approved by the owner** (2026-12-14), including the calls and sim roles listed below.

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

## Correction found while planning (2026-12-14)

The "Why" above is only partly right. At close zoom a **city district tile is not one building**: it is a composed
block (`cityBlocks.ts` `composeBlock`, `cityLayer.ts` `drawPlan`) of streets and lots. Homes are lot sprites
(`lot.<kind>.<band>.<v>`, kinds hut, house, rowhouse, apartment, tower; generated by shape builders in `city_lots.ts`,
about 8–14 px wide), and a civic, commerce or industry district shows its own building on the block's main lot (about
56 % of the block's width, so 14–18 px, and the block's full height) at up to 2×. Only tiles outside districts (farms,
extraction, military, transport, special) are today's sprite ×4 (`closeLayer.ts` `stamp`), and the six 2-tile buildings
are 16-px sprites ×4 (`drawLandmark`). The city blocks stay (finished in Foundations). So, keeping every owner decision
(hand-drawn, per type, tier and facing, storeys of 10–12 px, no mirroring), the grids are sized by **where they are
drawn**:

| Where | Key | Size |
|---|---|---|
| Homes on lots | `lot.<kind>.<band>.<v>.<facing>` (the lot scheme plus a facing) | width ≤ the largest lot that kind gets; height ≤ that kind's largest lot height + 16. The sprite is centred on its lot and may overhang a narrower lot, as today's sprites already do |
| A district's own building (main lot) | `bld32.<TYPE>.<tier>.<facing>` | width ≤ 18; height ≤ the block's height + 16 |
| A building alone on its tile | `bld32.<TYPE>.<tier>.<facing>` | 32 × 32 + 16 |
| 2-tile buildings | `bld32.<TYPE>.<tier>.<facing>` | 64 × 64 + 16 |

Slice 1 (housing) is therefore the hand-drawn lot homes (5 kinds × 4 bands × their variants × 2 facings) plus the
arcology landmark. A lot's facing comes from the street nearest its edges in the block plan (`front` when it is south,
east or west; `back` when only north); a lone tile's facing comes from an adjacent road tile, `front` when none. This
correction is a planning call reported to the owner with the plan.

Decided during slice 1 (2026-12-15), at the owner's ruling on the review of the housing round:

- **Lot-width overhang is accepted.** The limit is each kind's largest lot; a sprite centred on a narrower lot may
  overhang it, as today's sprites do. No clipping.
- **Storeys.** Towers, apartments, houses and rowhouses have 10-row walls (the last row is the plinth) wherever the lot
  height allows. Exceptions, each with its reason: a **hut** keeps a 6-row wall, because its typical lot is about 12 × 14
  and a taller wall would read as a house; the arcology is drawn at its own 63-row height, not by storeys.
- **Faces read apart at contact-sheet scale.** Every front has a dark door under a lit transom; every back has no door,
  only two dark posts on the foot wall; the arcology's two faces differ the same way. `lintMirror` still applies.

## Left to the builder

Exact palette-key choices per sprite within the ramps, detail density per tier, and the fallback lookup code.
