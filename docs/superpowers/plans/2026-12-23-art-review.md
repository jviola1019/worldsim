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
- [ ] **5. Evidence.** Unit tests in four shards, e2e on both browsers, accessibility, WebGL against Canvas, state hash, bake cost
      before and after. One showcase sheet: far, mid, close and closest, in several eras. Owner sees it before it goes live.

## Not in this plan

Street details, the mountain foot, and the mid budget re-measure (STATUS 19).
