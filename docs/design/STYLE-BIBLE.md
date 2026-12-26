# EPOCH style bible

Round 11, Foundations. This page is the rule set for every pixel-art sprite and tile. It follows spec §6 (`docs/superpowers/specs/2026-12-05-round11-foundations-design.md`). The code lives in `src/rendering/art/palette.ts`.

## 1. Look and feel

- The goal is 8-bit art with realistic shading. Each tile should read at a glance, like a town in a top-down game.
- Keep shapes simple. Use a few clear colours per material, not many noisy ones.
- Every material has a lit face and a shaded face.

## 2. Light and shadow

- **Light comes from the top left.** Lit faces face up and left. Shaded faces face down and right.
- **Cast shadows** fall down and to the right, and they are see-through (style pass layer 1b):
  - the ground shows through as a darker version of itself: `SHADOW_SOFT_KEY` is drawn at `KEY_ALPHA` (0 < alpha < 1), so
    it rasterises the same in Canvas2D and WebGL (premultiplied, source-over);
  - the length grows with the sprite's body height: `castShadowLen(heightPx)` gives 2 px at most 12 px tall, 6 px at least
    40 px tall, linear and rounded in between (for example 4 px at 26 px). A housing sprite's cast is that length, plus or
    minus 1 px, down and right;
  - trees cast round shadows, dithered ellipses (see Vegetation shading below). Nothing is blurred.
- **No hard shadow.** The 2 px hard shadow (`SHADOW_KEY`) was removed in style pass slice 4. Every close sprite (housing,
  civic, commerce, industry, terrain and vegetation) uses the soft cast only. A sprite that still uses the old key fails
  `lintCloseSprite` as an unknown palette key.
- **Hand shading** (style pass layer 1b): every sprite is shaded by hand, not by a lighting pass. A lit face is one
  ramp step lighter than its face mid shade, a shaded face one step darker. Each sprite has a one-pixel highlight on
  its lit ridge or eave (an outline row cannot carry a highlight, so the eave highlight is the lit roof-plane cell
  beside the eave), darker recesses under eaves, in doorways and in window reveals (a sill), and a contact band (the
  darkest two non-outline shades) on the row above its plinth. Lint and tests: `lintCloseSprite` (closeArt.ts) and
  `tests/rendering/sprites.test.ts` (housing, and civic: `CIVIC_SPECS`). Civic and commerce sprites (slice 2) use the soft
  cast. Their walls are lit on the left column and shaded on the right; the entrance stops one row above the foot (a
  sill), so the contact band is wall, not door.
  Industry sprites (slice 3) use the soft cast too. Their face keys are declared per material (`SHADED_MATS`: iron, steel
  and olive are their own ramps), and no key stands for two materials. Glazing is the industry glass key `ɠ`. A window
  reveal (the top row and left column of an opening) takes its host wall's recess key only if that key is darker than the
  pane; otherwise, and for hostless openings, it takes the industry glass recess `ă` (one step darker than `ɠ`, its own key).
  Barn, snow and thatch walls (slice 3, `SHADED_MATS` in `close_civic.ts`) each have their own ramp: barn walls `Ć` (step 2)
  with lit `ā`, shade `ć` and outline `Ā`; snow walls `Ŵ` with lit `7`, shade `5` and outline `Ă`; thatch walls `Ɵ` with lit `+`,
  shade `&` and outline `Φ`. Outline cells of the silhouette are outline keys (lint: `outlineKeys()`); a door's transom is the outline
  key of its material, so the silhouette stays closed. Tests: `tests/rendering/sprites.test.ts` (industry block) and
  `tests/rendering/closeArt.test.ts` (industry entrance and edge tests).
- **Terrain shading** (style pass 1b-T): mountain and hill sprites use the same rule. A face cell with no opaque cell
  above or to its left takes the lit step (one ramp step above the face); a face cell with no opaque cell below or to
  its right takes the dark step (one below). The face is the declared key: stone for peaks, grass for hills. The
  contact row is the sprite's lowest row, which carries a dark step. Volcano and alien slopes follow the same rule with
  their own keys: volcano face 4, lit 5, dark 3; alien face Q, lit Ж (`#c9aee6`), dark P. The dark step is never the
  outline shade. Every mountain and hill sprite (`mtn.*`) also has a contact skirt: one row under its base of dithered
  `SHADOW_SOFT_KEY` (see-through, no blur), on every other column of the sprite's right two thirds, each pixel directly
  under an opaque base cell. The sprite grows one row and keeps its anchor. Code: `slope()` and `skirt()` in
  `art/terrain.ts`; tests:
  `tests/rendering/terrainSlope.test.ts`.
- **Vegetation shading** (style pass layer 1b, slice 4): every `veg.*` sprite has a lit step on its top-left edge (one ramp
  step above its face), a dark step on its bottom-right edge (one step below), a contact row on the ground line, and a round
  see-through cast: a dithered `SHADOW_SOFT_KEY` ellipse that reaches `castShadowLen(bodyHeight)` px down and right of the body.
  The sprite grows by that length and keeps its anchor. The faces are declared in `VEG_FACES` (`art/vegetation.ts`), and the
  tests are in `tests/rendering/vegetation.test.ts`. Every declared face sits at ramp step 2 or 3, so its dark step is step 1 or more;
  the outline is never a dark step (ruling d, fix round 1: no exception).
- **Nature kit** (style pass layer 2, `art/nature.ts`, `nat.*`): round crowns, bushes, rocks, flowers, reeds, a pond, mushrooms,
  a cactus, orchards, hedgerows, fields, avenue trees, planters and a crystal. Each is shaded like the vegetation (lit and dark
  steps, outline never dark, a contact band). Its cast is the body shifted down and right by `castShadowLen`, half-alpha
  `SHADOW_SOFT_KEY`, not dithered: the close lint needs about 75 % of that shifted cast, so a dithered round shadow would fail it.
  Shadows stay round because the shifted crown is round. The body base is the decor point; the sprite's cast reaches
  `lift` px below it and the whole footprint stays inside the 32 px tile (`NAT_DIMS`, `natureScatter`'s clamp).
  Crystal uses the glass ramp (the palette has no crystal ramp keys). The pond uses one new key, `ŉ`. At mid zoom only trees, ponds and the orchard, field and hedgerow rows show (`isMidDecor`); rocks and the speckle kinds are close-only, because at mid zoom a rock reads as speckle.
- **Air objects** (birds, flags, lamps raised high, kites) get a soft ground shadow. It is a flat, dark ellipse below the object. It is not a hard offset.
- Do not use blur or gradients. Shade with ramp steps only.

## 3. Materials and ramps

Each material has a ramp of 4 to 6 shades. Index 0 is the darkest and the outline shade. Luminance rises strictly along each ramp. The code is `RAMPS` in `src/rendering/art/palette.ts`. Painters index it directly, for example `RAMPS.grass[2]`.

Materials that already exist in the master palette keep their palette hex values. The mid tier therefore does not jump colour when it is redrawn.

Round 11 style pass, layer 1 (2026-12-16): the table above is the brighter palette. The retune moved grass, sand, stone, terracotta, waterShallow and their palette keys together, so the mid tier still reads the same palette. Its rule is unchanged: a look-alike terrain takes its own ramp, and its overview colour is the mid shade (index floor(length / 2)). Also changed: the darkest shade of `snow`, `foam`, `ice`, `corrupt` and `beach` (so each ramp keeps 3:1 between its darkest and lightest shade, section 6), `waterDeep` and `ocean` (the ocean mid `#143864` keeps 18.97 CIEDE2000 from its nearest nation colour; the ocean options and their measured limits are in `docs/data/round11/art/style/palette/README.md`, section "Ocean colour: results and owner options"), and `beach`, `ocean` and `lake` are look-alike ramps that are not in the table. The full ramps are in `RAMPS`.

| Material | Shade 1 (darkest) | Shade 2 | Shade 3 | Shade 4 | Shade 5 | Shade 6 |
|---|---|---|---|---|---|---|
| `grass` | `#23592f` | `#4a9a2c` | `#9ccf5f` | `#b3dc7c` | `#d6efab` |
| `meadow` | `#23592f` | `#83b750` | `#9ccf5f` | `#b3dc7c` | `#d6efab` |
| `dryGrass` | `#3e5234` | `#5c7a46` | `#8a9a5a` | `#b5b272` | `#d6cf8c` |
| `sand` | `#8a7140` | `#c4aa6a` | `#ecdfc0` | `#f6eedb` | `#fcf8ec` |
| `stone` | `#4f4538` | `#7d6f5d` | `#ab9d88` | `#d2c6b0` | `#ebe3d4` |
| `rock` | `#2b2534` | `#4b4455` | `#716a7a` | `#9d96a3` |
| `snow` | `#8f899a` | `#c8c2c9` | `#edeaec` | `#ffffff` |
| `timber` | `#2f1c13` | `#51301e` | `#794a2b` | `#a16a3b` | `#c99159` |
| `thatch` | `#5e4319` | `#8f6b2b` | `#bd9440` | `#dcb866` |
| `terracotta` | `#7a3420` | `#a9492b` | `#d0683f` | `#ea9466` | `#f7c29c` |
| `slate` | `#1f2a36` | `#34445a` | `#4f637a` | `#6f8298` | `#93a4b6` |
| `brick` | `#4a1d17` | `#7a2f24` | `#a8432f` | `#c96a4e` |
| `concrete` | `#4c4f52` | `#6d7074` | `#8f9296` | `#b3b6b9` | `#d4d6d8` |
| `glass` | `#1d4f63` | `#2f7890` | `#4fa3c0` | `#8fd0e6` | `#c9f0fa` |
| `waterDeep` | `#040c1c` | `#081a38` | `#0a2040` | `#2b6cb0` |
| `waterShallow` | `#2b6cb0` | `#5ab8ea` | `#8fd6f2` | `#c4ecfa` |
| `foam` | `#3f8fc0` | `#9fdcf0` | `#c9ecf7` | `#f2fbfd` |
| `ice` | `#3f86a8` | `#7fbcd6` | `#9fdcf0` | `#cdeff9` | `#eefaff` |
| `soil` | `#2e2218` | `#4a3626` | `#6b4f38` | `#8f6f52` |
| `ash` | `#4b4455` | `#716a7a` | `#9d96a3` | `#c8c2c9` |
| `alien` | `#3a2550` | `#6b3f8f` | `#a77fcf` | `#c9aee6` |
| `crystal` | `#2a4a6e` | `#4f7fb0` | `#9fb8e0` | `#d6e6ff` |
| `corrupt` | `#2a0f1e` | `#5e1620` | `#9b2730` | `#b98ad6` |
| `darkTimber` | `#24150e` | `#412616` | `#5a3521` | `#764a2e` | `#9a6a45` |
| `leaf` | `#23592f` | `#3f8a35` | `#74bf45` | `#a5dd68` | `#cdf09a` |
| `porcelain` | `#56657a` | `#a7b6c9` | `#dde6ef` | `#ffffff` |
| `silver` | `#2b3240` | `#65707f` | `#9aa6b5` | `#cfd8e1` | `#f4f7fa` |
| `amethyst` | `#2e1b57` | `#5a3a9e` | `#8d69d4` | `#bfa2f3` | `#ecdfff` |
| `solar` | `#14203c` | `#24407a` | `#3a63b0` | `#7fa6e0` |

Use the ramps as follows:

- `meadow` and `dryGrass` are for ground tiles, `grass` for plants and yards. Effects must never use these shades (see section 8).
- **Calm meadow green** (owner 2026-12-23; it replaces the lime `#b4f05c`): the open ground is quiet. Its speckle covers one
  block in seven and uses only the two shades next to the mid, each less than 10 CIEDE2000 from it. One nation colour,
  `#6bb84f`, is closer to this green than the rule of 15 allows (at least 8; every other nation at least 13.5). The owner
  chose the green knowing this; that nation keeps its solid border.
- `waterDeep`, `waterShallow` and `foam` cover water. `ice` covers frozen ground.
- `timber`, `thatch`, `terracotta`, `slate` and `brick` cover roofs and walls.
- `concrete` and `glass` cover the modern city.
- `alien`, `crystal` and `corrupt` cover the speculative eras and magic terrain.
- `porcelain`, `silver`, `amethyst` and `solar` are for the late eras' buildings only (section 4).
- Trees and bushes come in three greens (art review 2026-12-23): `grass`, `leaf` (the mid green, also the hill mounds) and
  `forest` (dark). `darkTimber` is the third early wooden house.

**House scale** (owner 2026-12-23, "C. House scale"): up close everything is drawn at about one pixel size, 1/32 of a tile,
the size of a house pixel.

- A wood is four trees a tile, six in thick growth and two beside a road, each about as tall as a house (`treeStand` in
  `natureScatter.ts`). They stand on random free spots, never in rows. The ground under them is undergrowth, not painted trees.
- A mountain is two small peaks a tile, and every third hill carries one low olive knoll.
- At medium zoom a range has peaks of three sizes (`midPeak` in `midDecor.ts`, 2026-12-26): low where it ends, middling and tall
  inside, a third of the inner tiles bare rock, off the grid, and no two neighbours alike. A road keeps its pass open.
- Animals share the people's pixel size at every zoom (`animalScaleOf`, owner 2026-12-25): a cow is about half as tall as a house.
  Nobody stands in the sea: whoever circles a town or a herd stops at the shore (`nearShore` in `stroll.ts`).
- Armies and vehicles are at most half their old size (`HOUSE_SCALE`), and exactly one house pixel at the
  closest zoom. The god hand keeps its size: it is a pointer, not a thing in the world.
- Up close, every person is drawn from parts (`art/people.ts`, 2026-12-25): one small skeleton, a skin tone, hair, an outfit and a tool.
  Women and men, children and old people wear every outfit. Clothes follow the building age and the tool follows the work
  (`looks.ts`). A new outfit or tool is one line in a table, never a new drawing. The nation's colour is on every outfit.
- People move by frames, not by sliding: a stride of four, standing, blinking, resting, two of work, falling and landing
  (`stroll.ts` picks). Under Reduce motion they stand.
- The god hand is simple and chunky: three fat fingers, a thumb and a rolled cuff, flat shades and one dark outline. It comes in five
  colours (gold, white, sky, violet, mint) and the player picks (owner, 2026-12-24). It is our own drawing.
- Still at the old, larger pixel size: volcanoes, building sites outside towns, camps, ruins and craters.
- The nation tint is 13 % in the close view and 33 % at mid and far; borders stay solid at every zoom, and up close they are thin (see Nation borders).

**Blending between terrains** (style pass 1b-T, owner request 2026-12-17). A border dithers toward the ramp of the
terrain across it, and never toward a generic target:

- Land toward land: the tile's own ramp fades into the target ramp, with the falling chance of `CLOSE_PROB`
  (close, 5 px band) or `MID_PROB` (mid, 2 px). Rock and mountain edges use the `stone` ramp (scree); every other
  terrain uses its own material (`beach`, `sand`, `forest`, `snow`, and so on).
- Land beside water: sand and open ground take a wet-sand band, the `beach` ramp one step below its mid.
- Water beside land: foam (`foam` ramp). Close foam is painted by `paintWater`; the mid tier draws one row.
- Shore bands (style pass 1b-T): a 2 px band of water colour lies past the foam (close: distances 3 and 4; mid: distances 1
  and 2, where it wins over the fade between two waters). The band takes ramp 0 (dark) where the land lies to the north
  (N, NE or NW, the shadow under the top-left light), and ramp 2 (light) otherwise.
- Corner-only land (land that touches the water only at a diagonal, with no N, E, S or W side) gets no shore band at
  either tier. At close the corner reach (2.5 px) never reaches the band distances; at mid `midBorder` requires a side
  bit. Only the foam corner dither applies.
- Grounds of one family (2026-12-25, `fadeToKin`; for waters since 2026-12-24): two waters, or two living grounds such as dry grass and
  meadow, fade into each other over 12 of 32 px (3 of 8 at mid zoom), thinning out with distance. Only one of the two tiles is
  painted with the fade, so it is never drawn twice. The outer half takes the neighbour's step that lies between the two. Land fades in
  small tufts, so the border has no straight line longer than 12 px (`tests/rendering/edges.test.ts`).
- Corners are radial: inside a masked corner's 4 px square the pixel distance is Euclidean, and a pixel beyond 2.5 px
  (close) or 1.5 px (mid) is not blended. A convex coast reads as a curve, not a stair.
- Rock ground is irregular stones about 8 px wide, lit on the top-left rim and shaded on the bottom-right rim. Rock and ice
  dither into other land; they keep a dark 1 px seam only against water.
- **City against land** (owner 2026-12-23, "Soft edges plus greenery"; `cityEdge.ts`): a block's ground and yards are left out
  pixel by pixel within 5 px of land, with the chances of `CLOSE_PROB`, so the land under the block shows. Streets, sports
  fields, car parks, quays and buildings are never left out. Two blocks with different grounds and no street between them
  swap colours within 4 px (50, 35, 20 and 10 %). Hedges and fences are broken pieces, not a frame. Bushes, grass and
  saplings grow on both sides of the border: behind the buildings, never on a street.
- **Rivers** (owner 2026-12-24, "Fix rivers first"; `rivers.ts`): one winding line from the spring to the sea, never a bar per tile.
  It uses the `lake` water, with a shaded north bank and a dark line of earth beside it up close. It starts as a thread, widens with
  the water it carries, and opens into the sea or a lake without a seam. The same course is drawn at medium zoom. Nothing stands in
  the water except a town's main building; streets cross on bridges (timber on dirt streets, stone otherwise).
- **Nation borders** are solid lines between nations and against free land, never along the open sea: the coast is the border.
  Up close (owner 2026-12-24, "Thinner with dark edge"; `borders.ts`) a line is three house pixels in the nation's colour with one pixel
  of the outline colour on each side, on the nation's own land, unbroken round every bend. At mid and far zoom it is a quarter of a tile wide.
- Every blended colour comes from a ramp. The dither is `hash3`, so the bake is deterministic. Blending is baked into
  the cached chunks, so it costs nothing per frame.

Code: `painters/edges.ts` (`neighbourMask`, `nearestEdge`, `applyEdges`, `midBorder`, `shoreTone`), `painters/water.ts`
(`paintWater`). Tests: `tests/rendering/edges.test.ts`, `tests/rendering/waterBands.test.ts`,
`tests/rendering/terrainSlope.test.ts`.

### Towns (owner 2026-12-23 and 2026-12-24; `townPlan.ts`, `cityBlocks.ts`, `fields.ts`)

- **Every town has its own street plan**, a pure function of its place: old town, street town, ring town or grid town. No two
  of 200 test towns are alike. Drawing only: the plan never touches the simulation.
- **Never a chessboard.** The main streets cut a town into four quarters with side streets of their own. In a quarter the lanes
  run one way, so blocks are long: fewer than 5 % of the test towns' blocks may have a street on all four sides.
- **Streets** are main (with trees), side or lane; widths grow with the era. Up to tier 4 every street winds; from tier 5 on
  they are straight. A street ends only at another street or at the edge of the town. Country roads join the streets.
- **Zones:** a paved centre with houses wall to wall, then houses with gardens, then loose houses on green ground.
- **Fields** are narrow strips before the machines (tiers 0 to 4) and whole parcels after, with one farmstead for about four tiles.
- **Quarries** side by side are one open pit: an uneven rim, dark walls to the north and west, lit ones to the south and east, one building for about four tiles and none on a road (`fields.ts`).
- **Works in the open** (farmhouse, pasture, lumber camp, mine, oil well) each stand on their own spot of the tile, in a corner beside a road or street.
- **Works** stand together at the edge of the town (simulation, 0.5.0); workshops and smithies nearer the centre.
- **Vehicles** are drawn at the houses' scale up close (`vehicleScaleOf`: one vehicle pixel is one house pixel, 1/32 tile), so a car fits its street.
  Tanks stand in two files of at most four on the army's own tile.

## 4. Era accents

`ERA_ACCENTS` gives one or two accent colours for each era. It has 16 sets, one per era index from 0 to 15, in the same order as `ERA_NAMES` in `src/technology/techData.ts`. Index 0 is the "no era" value. Accents go on flags, signs and the few era-specific parts of a building. They are never used on the ground.

### Era groups (style pass layer 2 and 3)

The 16 eras fall into 8 groups (`eraGroupOf` in `src/rendering/art/eraTheme.ts`). A tile's group is its owning nation's group; unowned land is wild. The group themes the nature around the settlement, the material swaps on building sprites (`ERA_RAMP_TARGETS`, layer 3a) and the street dressing (`DRESS_BY_GROUP`, layer 3b).

| Group | Eras (index) | Materials swapped (`ERA_RAMP_TARGETS`, steps 1 to 3 or 4) | Nature kinds near towns (`ERA_NEAR`) | Street dressing (`DRESS_BY_GROUP`) |
|---|---|---|---|---|
| wild | 0-1 (Prehistoric) | none (earth, hide, thatch as drawn) | none (ground kinds only) | none |
| farmland | 2-3 (Agricultural, Bronze) | stone, thatch, terracotta (mud brick, straw, tile) | orchard, hedgerow, field | fence (p 0.8) |
| classical | 4 (Iron & Classical) | stone, terracotta, timber (white stone, red tile, bronze) | orchard, hedgerow, field | paving (p 0.8) |
| medieval | 5-6 (Medieval, Renaissance) | thatch (slate roofs) | orchard, hedgerow, field | banner (p 0.7), paving (p 0.6) |
| industrial | 7-8 (Early and Late Industrial) | brick, concrete (brick and soot) | avenue_tree | lamp (p 0.8) |
| modern | 9-10 (Modern, Atomic & Space) | concrete (concrete and steel) | avenue_tree, planter | lamp (p 0.9), sign (p 0.8), planter (p 0.8) |
| digital | 11-12 (Digital, Near Future) | glass, thatch (glass trim, green roofs) | planter | sign (p 0.8), planter (p 0.8), solar (p 0.8) |
| future | 13-15 (Advanced Future, Spacefaring, Speculative) | stone, glass, thatch, timber (white and crystal, glow) | crystal | planter (p 0.7) |

Swapped keys are the building keys of each material's steps 1 to n (`MATERIAL_STEP_KEYS`); the outline (step 0), the team keys and the doors (the entrance aliases) never swap. Iron is not swapped (its steps 2 and 3 are neutral keys). Nature and dressing sprites are not building sprites, so they take no material swap: their colours are their own.

### The five late eras (owner 2026-12-25: "New colours and buildings")

The groups `digital` and `future` still choose the land, the plants and the street dressing. The **buildings** take one look per
era (`Look`, `tileLook` in `eraTheme.ts`), so no two late eras look alike:

| Era | Homes, shops and offices (`art/future.ts`) | Colours of every other building (`LATE_RAMP_TARGETS`, `LATE_GREYS`) | Homes that keep their old look |
|---|---|---|---|
| 11 Digital | pale slabs, ribbon windows, solar roofs | blue glass, blue-grey walls | 35 % |
| 12 Near Future | white terraces grown over with plants | white and green | 25 % |
| 13 Advanced Future | white domes with lines of light | white and cyan | 15 % |
| 14 Spacefaring | silver capsules on struts, amber lamps | grey hulls, amber glass | 5 % |
| 15 Speculative | clusters of violet crystal | violet and lavender | none |

- One painter per style draws both sizes, so the house on the map is the house up close.
- The older map drawings are built from the plain greys `0` to `7`. A late era tints that whole ramp, outline included, so the
  shading keeps its order and the lightest step stays at least 7:1 against the outline.
- An old home keeps its old drawing and the `modern` colours. Which homes are old depends on the tile only; the simulation knows nothing of it.
- `tests/rendering/lateEras.test.ts` compares the eras pair by pair, for the new buildings and for factories, schools, hospitals, arenas, works and temples.


## 5. Tints

`TINTS` holds the overlays for the time of day and the season (layer 1: `night` alpha 0.45 to 0.40, still at least a 35 % luminance drop on grass mid): `night`, `dawn`, `dusk`, `winter` and `autumn`. Each entry is `[r, g, b, a]`. Here r, g and b run from 0 to 255 and a runs from 0 to 1, so the value can go straight into an `rgba()` fill.

## 6. Outlines

- Characters and buildings get a dark outline at the close tier only.
- The outline colour is the darkest ramp shade of the material. Never use pure black.
- Outline test (layer 1, 2026-12-16): for every ramp, the darkest shade has at least 3:1 contrast against the lightest shade (WCAG relative luminance). `tests/rendering/palette.test.ts` checks it for all ramps.
- Silhouette edges: an edge pixel takes an outline key (`outlineKeys()`), not a light shade. A light shade with nothing above it is an edge, so it takes the outline key.
- The far tier has no outlines.
- The mid tier has no outlines. Edges come from shade steps.

## 7. Readability rules

- At close zoom, a building's door faces its road.
- Roofs are drawn ¾ top-down, so the roof and one wall both show.
- Every material shows a lit face and a shaded face.
- A person or cart must stand out from the ground under it. Use the outline and a darker shade for the shadow.

## 8. Effects

- Effects (`fx.*`) must not use a terrain material key. The aurora lesson: a glow that shares the grass shades disappears on grass.
- The terrain material keys are `TERRAIN_MATERIAL_KEYS` in `src/rendering/art/palette.ts`. These are the palette letters that `ter.*`, `mtn.*` and `veg.*` sprites use, minus the neutral greys and whites `0` to `7`.
- Smoke over working chimneys is `fx.wisp`: a few light cells that rise and part, lighter than the roof under them, never a dark lump.
- Effects use their own keys: `I J R W Z v 9` and the Greek letters `α` to `Λ`. Each has the hex of the letter it replaces, so the pixels did not change.
- A test checks that no `fx.*` sprite uses a key in that list, and that the list matches the sprites.
- Every `fx.*` sprite is hashed (sha256 of its rasterized pixels) against the base commit. A key change must not move a pixel.

### Painted disasters (owner 2026-12-25)

Disasters that cover land are not sprites. A painter colours each art pixel from its place, the time and the land under it
(`src/rendering/disasters/`), so a flood ends at the hillside and an eruption is as wide as the harm it does.

- **One look:** every cloud of smoke, fire, ash or dust is made of the same round puffs (`puffs.ts`): a dark outline and four flat tones,
  lit from the upper left, as on the trees and houses. A great cloud is many puffs, so it has as much detail as a small one. Fire cools
  through the same five steps everywhere: white heat, flame, ember, soot, ash. Puffs come and go by growing and shrinking.
- **One rhythm:** 8 pictures a second for all of them. A disaster plays for 4 to 12 s, a bomb or an electric pulse for 2 to 3.
- **One pixel size:** a cell is a house pixel up close and a map pixel at medium zoom; from afar it doubles until it is at least one screen pixel.
- **Colours** come from the palette's ramps (`tests/rendering/disasterStage.test.ts` checks every colour a painter has used).
- **Name:** a dark plate over the disaster for four seconds, or at the foot of a tall one; text on plate at least 4.5:1.
- **Reduce motion:** one still picture, no flash. A flash comes at the moment of the strike, at most every 2 s.

## 9. Per-tier content

| Tier | Zoom | What is drawn |
|---|---|---|
| Far | 1 px per tile | Colour per tile, taken from each terrain's mid-ramp shade. Each settlement gets a city silhouette, sized by population band and tinted by the nation colour. No outlines. |
| Mid | 8 px per tile | Terrain tiles redrawn in the style bible. Roofs, roads and walls at 8 px. Buildings keep the old sprites until the next sub-project, recoloured where a key changes. No outlines. |
| Close | 32 px per tile | Everything: terrain, water, nature, cities. Windows, doors, people, carts, signs, animated chimneys and water. Outlines and soft shadows. One pixel size (§3, House scale). |

### Street dressing (layer 3b, close zoom only)

- **What:** small sprites `dress.<kind>.<group>` on a city block's own streets, one id per kind and group (table in §4). Wild land has none.
- **Where:** the draw point of each piece is on the centre line of a street (1 px across, `along` px long: fence and paving 3, lamp and banner 2, sign and planter 3, solar 2). The sprite is drawn at its explicit anchor: `ay` is the sprite's bottom row, and `ax` is `floor(w / 2)` of the sprite's drawn extent, with the soft cast counted (`dressing.ts` lines 49 to 50). So the anchor is not the centre of the body alone; the soft cast falls past it.
- **Body fits the street (fix round 2, tested):** the body (every opaque cell that is not the soft cast) is at most 3 px wide, so it fits the 3 px streets of tiers 1 to 4; 4 px streets use the same sprites. A placed body lies inside its street across its full width, and its bottom two rows lie on the street. The soft cast may fall past the street edge onto the yard (it is see-through, and buildings draw after it). No body may rise above its own block's top edge (fix round 3, final review I2; this reverses the earlier "upward overhang allowed" ruling): the block to the north draws first, so an overhang would paint over its lots. A body may cover cells of this block's own lots (`dressing-lot-overlap.txt`), since those lots draw after it. A kind whose body does not fit a street is skipped there (`dressFits` in `cityBlocks.ts`; test `cityBlocks.test.ts`).
- **Never on a lot, quay or unit tile:** the footprint never touches a lot (1 px clear) and never sits on a quay; the bottom two rows of a body never touch a lot. Units are drawn after the decor, so a unit is never covered.
- **Strips:** fence and paving are narrow strips (body at most 3 px across); one sprite per kind serves both street orientations.
- **How much:** at most 30 % of a street's length per street. Each kind appears at most once per block; a kind that finds no room on its hashed street tries the next one, and is dropped if none has room.
- **Doors:** buildings are drawn after the dressing, so every building door is drawn over it (draw order in `cityLayer.ts` `drawPlan`; no separate test).
- **Aerial photo (ruling, accepted):** the aerial photo renders the same block at close scale through `drawTileBlock`, so dressing appears there too. "Close only" means not on the mid and far map tiers.
- **Posts (ruling, accepted):** the concrete posts of the signs and lamps are not declared as faces, so they take no lit or shade step. A 1 px post has no room for one.
- **Contact band (tested):** the lowest row of each sprite's first face has at least half its face cells on the dark step, so the foot sits in shade (`dressing.test.ts`).
- **Source of choice:** the tile hash and the era group only. Nothing draws on `sim.rng`.
- **Shading:** the same rules as the rest of the close art (§2, §6): a face is lit one step up, shaded one down, the outline is the material's darkest step, and every sprite has a see-through cast.

## 10. Known gaps and the recolour rule

- **Task 8 rule:** the terrain recolour may change only the keys in `TERRAIN_MATERIAL_KEYS`. It must not change the neutral keys `0` to `7`, which are shared by design, or any effect key.
- The effect keys are done: no `fx.*` sprite uses a terrain material key now (test-checked).

## 11. Licence and originality

- Outside art must be **CC0** only. CC0 is free for any use. It is used as reference and as starting shapes, then redrawn in our palette, outlines and 32-px scale.
- Every imported file must be logged in `docs/ASSETS.md` with its source URL and licence. This is a rule now. The enforcing test is `tests/assets/manifest.test.ts`: it rejects any image under `public/` or `src/` that is not generated, an app icon, or logged in `docs/ASSETS.md` with a CC0 licence.
- Code art stays the main source.
- Nothing from WorldBox, Pokémon or any other specific game. Do not copy their sprites, palettes, layouts or names, and do not use their art as a reference.
