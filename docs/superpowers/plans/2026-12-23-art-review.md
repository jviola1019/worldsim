# Art review changes (owner, 2026-12-23)

**Goal:** apply the owner's answers to the 13-item art review, blend cities with nature, and show the result at several zooms.

**How:** drawing only. The state hash must stay `acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6`. Every colour comes
from the palette or its ramps. Each code change gets a failing test first. The style bible (`docs/design/STYLE-BIBLE.md`)
still applies, §11 included: nothing copied from another game.

## Owner answers

| Item | Answer |
|---|---|
| Dam, farm barn | Bring back the white foam and the white X on the barn door; keep the new shading |
| Later-era school | Keep the red brick |
| Wooden houses | Bring back the dark third type; keep the new shading |
| Police stations | Redraw: bigger blue sign, clear windows, blue lamp, same size |
| Fire stations, future tower, flats, offices, laboratory, hospital, arcology, quarry | Keep |
| Street details | Keep them subtle |
| Mountain foot | No change asked for |
| Lime green | Either is fine; nature must blend in with cities. Ruling: keep the bright lime, because the mock-up's shade is only 9.2 from a nation's green (the rule is 15) and the shades that pass look washed out. Forests get calmer through varied tree greens instead |
| City edges | "Soft edges plus greenery" |
| Plants | "Too much alike": more shapes and sizes |
| Pictures | Various views, graphic elements and zooms. The new pictures come before anything goes live |

## Tasks

- [x] **1. Buildings.** `close_industry.ts` (dam, barn), `close_housing.ts` (`TIMBER_D`), `close_civic.ts` (police 5 to 7).
      Tests: white foam cells on the dam, a white X on the barn door, the dark wall differs from the first type, a police sign
      wider than half the front.
- [x] **2. Lime.** Kept (see the ruling above).
- [x] **3. Plants.** More shapes and sizes for the trees and bushes that repeat the most, in two or three greens, chosen by tile hash. No density change.
- [x] **4. City edges.**
      (a) Close zoom: the outer pixels of a city block's ground fade by the coast's falling chances
      (`painters/edges.ts`, 90 / 70 / 50 / 30 / 15 %). Against nature the land underneath shows; against another city block with a
      different ground, that ground shows. Streets, yards and buildings are not touched. Water sides keep the quay.
      (b) Greenery: grass tufts, bushes and small trees from the nature kit on the outer band of blocks that face land, never on
      a street, a door or a lot.
      (c) The bake signature includes the neighbours that decide the edge, so an old picture never stays.
      (d) The aerial photo uses the same block painter, so check it.
      Added while building it, because the first pictures showed them: the hills' lime mounds take the trees' mid green in four
      shapes, rock ground is irregular stones instead of a bevelled grid, rock and ice dither into other land (the dark seam
      stays against water), and hedges and fences are broken pieces instead of a frame. Yards fade with the ground.
      Bake p95: 9.8 ms before, 11.2 ms after (medians of three runs, `docs/data/round11/art/review/task4-bake.txt`).
- [x] **5a. Forest rows.** Trees at close zoom stand up to 8 px off the middle of their tile (`0ec5348`).

### Second look (owner, 2026-12-23: "Should trees/grass be that lively and large, as well as sprites, Consider Worldbox. Review former aspects, validations, use natural planning.")

- **Purpose:** one calm world in which cities, people and nature belong together.
- **Principle:** a big land with small things on it. Only that proportion is taken from the genre; every sprite stays our own (style bible §11).
- **Result:** one pixel size up close, quiet ground, detail that shows as you zoom in, and no jump in tree size between mid and close.
- **What the review found** (at 25 px a tile): one house pixel is 0.78 px on screen, one animal or person pixel 3.0, one tree pixel 3.13.
  (Corrected while building: the first version of this line said 1.56 for animals and people, from a wrong tile size. The pictures were right.)
  An oak is 1.13 tiles wide at close zoom and 0.56 at mid. The lime exists because of the rule "15 from every nation colour", and 40 % of
  the grass blocks are a lighter or darker shade.

| Question | Owner's answer (pictures `docs/images/art/review/choice-*.png`) |
|---|---|
| Size | "C. House scale": trees about as tall as a house, animals and people half of today's size |
| Grass | "Calm meadow green" on every zoom level. One nation colour (`#6bb84f`) stands out less on it; its solid border stays |
| Nation tint | "Lighter up close": about 13 % in the close view, borders solid; far and mid stay at 33 % |

- [x] **6. House scale.** Up close, a wood is four to six small kit trees per tile in place of one sprite at 4 times its size. People,
      animals, armies and vehicles are half their old size at most, so 1.5 px per art pixel at 24 px a tile, and exactly one house
      pixel at the closest zoom. The god hand keeps its size, and a person stays as easy to tap as before.
      Added while building it, because the pictures showed the same fault: mountains and hills were 8-pixel art at 4 times its size,
      one slab per tile. They are now two small peaks per mountain and low olive knolls. Woods had round trees painted into the ground
      on a 16 px grid; the ground is undergrowth now. Mills, wind turbines and data centres had their old small sprite drawn over the
      hand-drawn building up close (a bug); they no longer turn up close.
- [x] **7. Calm grass.** The grass ramp and its two sprite keys, a `meadow` ramp for the ground, and one speckle in seven instead of
      two in five. The palette tests that asked for a brighter, more saturated grass and for a distance of 15 changed on purpose,
      because the owner chose this green. 1520 of 3072 ground tiles changed (`task7-painter-keys.txt`).
- [x] **8. Nation tint** in the close view: 13 %, a few zones per frame when the view changes.
      Tests: `task6-8-red.txt`, `task6-8-green.txt` (54 files, 930 tests). State hash unchanged. Bake p95 not slower (`task6-8-bake.txt`).
      Still at the old pixel size up close: volcanoes, building sites outside towns, camps, ruins and craters.

- [x] **9. Evidence.** (Results: VALIDATION §R11 Art review, Gate.) Unit tests in four shards, e2e on both browsers, accessibility, WebGL against Canvas, state hash, bake cost
      before and after. One showcase sheet: far, mid, close and closest, in several eras. Owner sees it before it goes live.

## Not in this plan

Street details, the mountain foot, and the mid budget re-measure (STATUS 19).

## Next: a real town plan (owner, 2026-12-23)

> "Why does it also look like from those images cities are still built with no realistic road, building/yardage structure, etc?
> Downtowns should be structured similarly to real life, etc."

Found: (1) every tile is drawn as its own square block with the same lane on its east side (and south side from tier 3); (2) a
block does not know its place in town, so centre and outskirts look alike; (3) the simulation places factories like homes, near
the centre: 71 % of the inner ring of the largest era-10 test city (`docs/data/round11/art/town/ring-mix-before.txt`).
(1) and (2) are drawing only. (3) changes histories and needs its own audits. Own spec and pictures first, then the owner's yes.
