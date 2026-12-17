# Style pass: bright, round, lively, era-themed (art sub-project 2, part 2) — design

## Why

The owner asked on 2026-12-16 for nature and buildings to "look further themed", with "WorldBox and Pokémon styled
theming for each era".

The style bible §11 rules out copying or referencing any specific game. The owner then picked the qualities they want
instead, all four of them:
1. **bright, cheerful colour**;
2. **round, chunky shapes**;
3. **lively nature detail**;
4. **strong era themes**.

They chose the **layered style pass** approach.

Today the close zoom looks muted and grey-purple. Land between towns is flat colour with sparse trees, and an era
changes buildings only through their tier art and a pair of accent colours on flags and signs (`ERA_ACCENTS`). The
goal is a world that feels sunny, toy-like and full of small life. Each era should be recognisable from the ground and
the trees as well as from the buildings.

## Goals

1. **Palette (layer 1).** Make the master palette and ramps (`src/rendering/art/palette.ts`: `PALETTE`, `RAMPS`) and
   the global tints (`TINTS`) brighter and warmer.
   - Grass is a fresher green and water a clearer blue.
   - Roofs and stone are warmer.
   - The night tint is less heavy, but night stays visibly night.
   - The outline key stays near-black, so shapes keep their dark edge.
   - One central change recolours all existing art: terrain, vegetation, every building just drawn, people, units and
     icons.
2. **Nature kit (layer 2).** Original, round, outlined vegetation and ground detail at close zoom (and mid zoom, where
   it reads):
   - round tree crowns in several sizes per biome (broadleaf, conifer, palm, jungle, dead or burnt, snow-capped);
   - bushes, rocks, flower patches, tall-grass tufts, reeds by water, small ponds, mushrooms in forests, cacti in
     desert.
   - Detail is scattered by a tile hash and biome, with density from fertility and moisture where the sim has them.
     Nothing touches `sim.rng`.
   - Nature also changes with era near settlements:
     - wild woods and meadows early on;
     - fields, orchards and hedgerows from agriculture onward;
     - tree-lined avenues and parks from the industrial and modern eras;
     - planted greenery or crystal later.
3. **Era themes (layer 3).** Each era group (below) gets its own look, made of three parts:
   - **material swaps:** per-era colour ramps applied when a sprite is drawn, so the same hand-drawn building shows
     its era's roof, wall and trim colours without being redrawn;
   - **street dressing** in city blocks: fences, lamps, signs, paving and planters by era;
   - **ground dressing** near cities: the era nature from goal 2.

   Where a building type still reads as a plain box after the colour change, it gets rounder roof or eave details.
   This is a targeted redraw, not a full one.
4. **Readable and accessible.**
   - The style bible readability rules (§7) and outline rules (§6) still hold.
   - The far-tier halo keeps its 3:1 edge contrast.
   - Nation colours stay distinguishable on the new ground.
   - UI contrast (WCAG 2.2 AA) is unaffected; UI colours are separate.

## Hand shading (layer 1b, owner decision 2026-12-16)

The owner asked for shading and shadows "with theming and attention to detail" at a higher level than today's. Of
three options (an automatic lighting pass, hand-shading every sprite, or shadows only), the owner chose to
**hand-shade every sprite**.

- **Scope:** every existing close-zoom building sprite (housing, civic and commerce, the new buildings, industry),
  every vegetation and terrain tile at close and mid zoom, and all art drawn later. The nature kit (layer 2) and
  people and animals (a later part) are drawn shaded from the start.
- **Light** still comes from the top left (style bible §2). Each sprite gets:
  - lit faces (facing up and left) one ramp step lighter;
  - shaded faces (down and right) one step darker;
  - a one-pixel highlight on the lit roof ridge and eave;
  - darker recesses under eaves, in doorways and in window reveals;
  - a contact band where the sprite meets the ground.
- **Cast shadows:**
  - they are see-through, so the ground shows through as a darker version of itself;
  - their length scales with the sprite's height: 2 px for a cottage, up to 6 px for a tower;
  - trees cast round shadows;
  - shadows are drawn by hand in the sprite grid with a shadow key, not blurred.
- **Terrain:**
  - hills and mountains get slope shading with lit north-west faces;
  - cliffs and shores get shade lines;
  - water gets a darker band under the shore.
- **Style bible amendment:** §2 changes from "hard 2-px shadow" to "see-through shadow, length by height".
  "No blur or gradients; ramp steps only" still holds.
- **Order:** shading starts after the palette (layer 1), because shades come from the new ramps. The owner sees
  the palette and a shaded sample of each slice together at the layer-1 gate, then the slices proceed:
  1. housing;
  2. civic, commerce and the new buildings;
  3. industry;
  4. terrain and vegetation.

  Each slice sends before and after sheets and continues.
- **Cost:** this reworks all close art drawn so far and is the largest layer of the pass.

## Era groups (layer 3)

The 15 eras (`ERA_NAMES`) map to themes. Building tiers 0–7 already follow era; these themes sit on top.

| Group | Eras | Theme |
|---|---|---|
| Wild | Prehistoric | earth, hide and thatch; wild woods, flowers, rock outcrops |
| Farmland | Agricultural, Bronze | mud brick, straw and terracotta; fields, orchards, fences |
| Classical | Iron & Classical | white stone, red tile and bronze; cypress and olive, paved paths |
| Medieval | Medieval, Renaissance | timber frame, slate, banners and cobbles; hedgerows, castle greens |
| Industrial | Early and Late Industrial | brick, soot and iron; gas lamps, smoke, tidy parks |
| Modern | Early Modern, Atomic & Space | concrete, steel and bright signs; lawns, street trees, planters |
| Digital | Digital, Near Future | glass trim, neon accents, solar; green roofs, vertical gardens |
| Far future | Advanced Future, Spacefaring, Speculative | white and crystal, glow lines; bioluminescent and crystal flora |

## Non-goals and anti-goals

- **Nothing from WorldBox, Pokémon or any other game:** no sprites, palettes, layouts or names, and their art is not a
  reference (style bible §11). All art is own-work, CC0, and generated in code as today.
- **Not in this pass:** people, animals, vehicles (the next part), water animation, and new sim behaviour. The pass is
  render only: the state hash must not change.
- **Anti-goals:**
  - A brighter palette that makes nation colours, damage, fire or night unreadable.
  - Clutter that hides buildings or units. Detail must sit behind and around them, never on top.
  - A frame-time regression beyond bench noise. Detail is baked into the cached terrain and close chunks, not drawn
    per frame.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| Layered style pass (palette, then nature kit, then era themes) | Reuses the finished building art; each layer can be seen and corrected before the next | **Chosen by the owner** |
| Full redraw of terrain, trees and buildings | Most uniform result, but discards the just-finished building art and costs several times as long | Not chosen |
| Colour pass only | Fast, but no round shapes or nature detail; covers only one of the four qualities | Not chosen |

## Decided by the owner

- The four qualities and the layered approach (above).
- No copying of other games, which is already the style bible rule.
- **Era source (2026-12-16):** the **owning nation's era** sets the look of its buildings and of the nature around its
  settlements. So a lagging nation looks older than its neighbour, side by side. Unowned wild land keeps the Wild
  look.
- **Reviews (2026-12-16):**
  - **Wait for the owner's OK after layer 1 (palette) only.**
  - Layers 2 and 3 are sent as they land and work continues. Anything the owner dislikes is fixed forward in a
    follow-up, not reverted.

## Order and review

The pass runs after art Task 11 (industry art) and the varied city blocks plan
(`docs/superpowers/plans/2026-12-16-varied-city-blocks.md`), and before people and animals. The palette change affects
every later sprite, so it comes first. "Before" shots and the palette baseline are taken once those two are merged.

Each layer ends with before and after shots of the same grown save at close and mid zoom, across early, middle and
late eras, sent to the owner. Only layer 1 waits for the owner's OK.

## Calls made in this document (for the owner to check)

1. **Style bible amendment.**
   - Layer 1 amends STYLE-BIBLE §3: existing materials get new, brighter hex values. The mid-tier "no colour jump"
     rule still holds, because both tiers read the same palette and move together.
   - §6 (the outline is the darkest shade of its material ramp) stays. Goal 1's "near-black outline" means each
     ramp's darkest shade stays dark enough to read as an edge. Tested by contrast against the ramp's lightest
     shade: at least 3:1.
2. **Effects.** `fx.*` sprites get brighter with the world. Their pixel baselines are re-baselined once in layer 1,
   with a before/after sheet of every effect for review. They are not frozen.
3. **Era for caching.** The nation's era maps to one of the 8 era groups. Atlas variants are keyed by
   (sprite, owner colour, era group), so at most 8 variants per sprite and colour. Cached terrain and close chunks
   rebuild when a nation changes era group. This is a step change, not a gradual one.
4. **Frame time.** N = 3 ms. Each layer runs the tier-bench A/B (interleaved, n ≥ 3) on the default WebGL renderer
   and a gl-diff against Canvas, so both paths are checked. A measured cost above 3 ms is a regression to fix.
   Real-phone testing stays pending; emulation is not a phone test.
5. **Mid zoom.** Era material swaps apply at mid zoom too, as a recolour by key, so the far, mid and close tiers
   agree. The nature kit is close and mid only; the far tier stays flat colour.

## Validation

- **State hash** unchanged (render only).
- **Tests:**
  - palette tests (outline keys are the darkest ramp shade; look-alike ramp mid shades equal their terrain colour,
    updated together);
  - far-tier halo contrast of at least 3:1;
  - nation-colour distance from the new ground colours above a set minimum;
  - close-art lint stays green;
  - nature detail never overlaps a building lot or street in a block plan;
  - era material swap: every era group maps every material it swaps, and outline keys are never swapped.
- **Frame time:** tier-bench A/B per layer, interleaved, n ≥ 3, reported honestly as "no difference detected at ±N
  ms" or as a measured cost. gl-diff PASS.
- **Accessibility:** `npm run a11y` stays green.

## Left to the builder

- Exact hex values, within the goals and tests.
- The sprite list and sizes for the nature kit.
- Scatter densities.
- How era ramps hook into the atlas tint cache, keeping cache size bounded.
- Which building types need rounder roofs after layer 3's colour change.

## Addendum: terrain blending (owner request 2026-12-17)

The owner asked: "fix the oceans, grass and mountains to blend each other more gracefully, with shading". At the
same time they chose the approach and the order (AskUserQuestion, 2026-12-17).

**Today:**
- At close zoom, a land border dithers toward one generic target ramp, because the edge mask does not say what is
  across. So grass beside rock fades to soil (`painters/edges.ts`, `EDGE_TARGET`). Water edges get only foam.
- At mid zoom, tiles are flat 8 px squares. Coasts get a 1 px light rim and a 1 px foam line
  (`terrainLayer.ts`). Coasts are stair-stepped, and deep sea meets the shallows in a hard square edge.

**Approach (chosen: dithered and neighbour-aware):** each border blends toward the ramp that is actually across it,
by ordered or hash dithering between ramp shades of matching lightness. Smooth gradients are not used (style bible
§2). The look is baked into the cached terrain chunks, so there is no per-frame cost. Close and mid zoom both get it.

**Not chosen: hand-drawn transition tiles,** one corner and edge set per terrain pair. This gives the most control,
but it means many times more art, and every new terrain needs its own set.

**What the owner sees:**
1. **Neighbour-aware land edges.** The edge mask carries the neighbour's group or material per direction. Grass
   beside rock dithers toward rock, grass beside sand toward sand, and so on. A band of about 4 to 6 px at close zoom
   (about 2 px at mid zoom) has falling probability.
2. **Rounded coasts.** Corners blend on a radial distance instead of a square one. A convex or concave coast reads
   as a curve, not a staircase, at both zooms.
3. **Coast bands, from sea to land:**
   - deep sea dithers into shallows;
   - shallows (a lighter band hugging the coast);
   - a foam line;
   - wet sand, one step darker than the beach;
   - beach (where the land group is sand or open coast);
   - grass.
   Water just below a land edge gets the darker shade band that slice 1b-4 already specified.
4. **Mountain foothills.** Grass, then scree (a stone ramp dithered with grass), then rock. Hills and mountains get
   slope shading: lit north-west faces one step lighter, south-east faces one step darker, plus a contact skirt where
   the mountain sprites meet the ground.
5. **Mid zoom.** The flat rgba rim and foam overlays are replaced by the same idea at 8 px: a 2 px dithered border
   toward the neighbour ramp, rounded corners and the coast bands. The far tier stays flat colour.

**Constraints:**
- Render only (the state hash is unchanged).
- Colours come only from the ramps.
- Nation colours stay at ΔE ≥ 15 from the ground mids (unchanged).
- The far-tier halo stays at least 3:1.
- Frame cost: tier-bench A/B with n = 8, interval against the 3 ms budget. gl-diff PASS.

**Order:** the terrain part of slice 1b-4 (terrain shading), together with this blending, moves up to run right
after slice 1b-2 (civic). Industry (1b-3) follows. Vegetation shading stays in slice 1b-4's second half, or ships
with the nature kit (Task 2), whichever the plan finds cleaner.
