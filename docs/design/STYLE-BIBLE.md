# EPOCH style bible

Round 11, Foundations. This page is the rule set for every pixel-art sprite and tile. It follows spec §6 (`docs/superpowers/specs/2026-12-05-round11-foundations-design.md`). The code lives in `src/rendering/art/palette.ts`.

## 1. Look and feel

- The goal is 8-bit art with realistic shading. Each tile should read at a glance, like a town in a top-down game.
- Keep shapes simple. Use a few clear colours per material, not many noisy ones.
- Every material has a lit face and a shaded face.

## 2. Light and shadow

- **Light comes from the top left.** Lit faces face up and left. Shaded faces face down and right.
- **Hard pixel shadows** fall down and to the right:
  - 1 px at the mid tier;
  - 2 px at the close tier.
- **Air objects** (birds, flags, lamps raised high, kites) get a soft ground shadow. It is a flat, dark ellipse below the object. It is not a hard offset.
- Do not use blur or gradients. Shade with ramp steps only.

## 3. Materials and ramps

Each material has a ramp of 4 to 6 shades. Index 0 is the darkest and the outline shade. Luminance rises strictly along each ramp. The code is `RAMPS` in `src/rendering/art/palette.ts`. Painters index it directly, for example `RAMPS.grass[2]`.

Materials that already exist in the master palette keep their palette hex values. The mid tier therefore does not jump colour when it is redrawn.

| Material | Shade 1 (darkest) | Shade 2 | Shade 3 | Shade 4 | Shade 5 | Shade 6 |
|---|---|---|---|---|---|---|
| `grass` | `#23592f` | `#3a8238` | `#6aac47` | `#a6d264` | `#d9ec96` |
| `dryGrass` | `#3e5234` | `#5c7a46` | `#8a9a5a` | `#b5b272` | `#d6cf8c` |
| `sand` | `#7d6536` | `#a88a4b` | `#d7bd78` | `#efdfa8` | `#faf3d6` |
| `stone` | `#4a443c` | `#6e655a` | `#978c7c` | `#c3b8a3` | `#dcd3c2` |
| `rock` | `#2b2534` | `#4b4455` | `#716a7a` | `#9d96a3` |
| `snow` | `#9d96a3` | `#c8c2c9` | `#edeaec` | `#ffffff` |
| `timber` | `#2f1c13` | `#51301e` | `#794a2b` | `#a16a3b` | `#c99159` |
| `thatch` | `#5e4319` | `#8f6b2b` | `#bd9440` | `#dcb866` |
| `terracotta` | `#5a2a1a` | `#8a3f25` | `#b8593a` | `#d98055` | `#eaa77e` |
| `slate` | `#1f2a36` | `#34445a` | `#4f637a` | `#6f8298` | `#93a4b6` |
| `brick` | `#4a1d17` | `#7a2f24` | `#a8432f` | `#c96a4e` |
| `concrete` | `#4c4f52` | `#6d7074` | `#8f9296` | `#b3b6b9` | `#d4d6d8` |
| `glass` | `#1d4f63` | `#2f7890` | `#4fa3c0` | `#8fd0e6` | `#c9f0fa` |
| `waterDeep` | `#081a38` | `#0e2449` | `#173f78` | `#2b6cb0` |
| `waterShallow` | `#2b6cb0` | `#4fa3dc` | `#7cc3ea` | `#9fdcf0` |
| `foam` | `#7cc3ea` | `#9fdcf0` | `#c9ecf7` | `#f2fbfd` |
| `ice` | `#5a9ab8` | `#7fbcd6` | `#9fdcf0` | `#cdeff9` | `#eefaff` |
| `soil` | `#2e2218` | `#4a3626` | `#6b4f38` | `#8f6f52` |
| `ash` | `#4b4455` | `#716a7a` | `#9d96a3` | `#c8c2c9` |
| `alien` | `#3a2550` | `#6b3f8f` | `#a77fcf` | `#c9aee6` |
| `crystal` | `#2a4a6e` | `#4f7fb0` | `#9fb8e0` | `#d6e6ff` |
| `corrupt` | `#2a0f1e` | `#5e1620` | `#9b2730` | `#6b3f8f` |

Use the ramps as follows:

- `grass` and `dryGrass` are for ground tiles only. Effects must never use these shades (see section 8).
- `waterDeep`, `waterShallow` and `foam` cover water. `ice` covers frozen ground.
- `timber`, `thatch`, `terracotta`, `slate` and `brick` cover roofs and walls.
- `concrete` and `glass` cover the modern city.
- `alien`, `crystal` and `corrupt` cover the speculative eras and magic terrain.

## 4. Era accents

`ERA_ACCENTS` gives one or two accent colours for each era. It has 16 sets, one per era index from 0 to 15, in the same order as `ERA_NAMES` in `src/technology/techData.ts`. Index 0 is the "no era" value. Accents go on flags, signs and the few era-specific parts of a building. They are never used on the ground.

## 5. Tints

`TINTS` holds the overlays for the time of day and the season: `night`, `dawn`, `dusk`, `winter` and `autumn`. Each entry is `[r, g, b, a]`. Here r, g and b run from 0 to 255 and a runs from 0 to 1, so the value can go straight into an `rgba()` fill.

## 6. Outlines

- Characters and buildings get a dark outline at the close tier only.
- The outline colour is the darkest ramp shade of the material. Never use pure black.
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
- Effects use their own keys: `I J R W Z v 9` and the Greek letters `α` to `Λ`. Each has the hex of the letter it replaces, so the pixels did not change.
- A test checks that no `fx.*` sprite uses a key in that list, and that the list matches the sprites.
- Every `fx.*` sprite is hashed (sha256 of its rasterized pixels) against the base commit. A key change must not move a pixel.

## 9. Per-tier content

| Tier | Zoom | What is drawn |
|---|---|---|
| Far | 1 px per tile | Colour per tile, taken from each terrain's mid-ramp shade. Each settlement gets a city silhouette, sized by population band and tinted by the nation colour. No outlines. |
| Mid | 8 px per tile | Terrain tiles redrawn in the style bible. Roofs, roads and walls at 8 px. Buildings keep the old sprites until the next sub-project, recoloured where a key changes. No outlines. |
| Close | 32 px per tile | Everything: terrain, water, nature, cities. Windows, doors, people, carts, signs, animated chimneys and water. Outlines and hard shadows. |

## 10. Known gaps and the recolour rule

- **Task 8 rule:** the terrain recolour may change only the keys in `TERRAIN_MATERIAL_KEYS`. It must not change the neutral keys `0` to `7`, which are shared by design, or any effect key.
- The effect keys are done: no `fx.*` sprite uses a terrain material key now (test-checked).

## 11. Licence and originality

- Outside art must be **CC0** only. CC0 is free for any use. It is used as reference and as starting shapes, then redrawn in our palette, outlines and 32-px scale.
- Every imported file must be logged in `docs/ASSETS.md` with its source URL and licence. This is a rule now. The enforcing test is `tests/assets/manifest.test.ts`: it rejects any image under `public/` or `src/` that is not generated, an app icon, or logged in `docs/ASSETS.md` with a CC0 licence.
- Code art stays the main source.
- Nothing from WorldBox, Pokémon or any other specific game. Do not copy their sprites, palettes, layouts or names, and do not use their art as a reference.
