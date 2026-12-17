# Varied city blocks (close zoom) — design

Owner request 2026-12-16: "fix the spacing and adjust road concepts, should not all be square and exactly the same
size/spacing for each building." Owner chose **Varied blocks by era** (over a full organic street network, or only
varying lot sizes).

## Why

At close zoom every city tile is the same 32 × 32 block. The tile owns straight streets on its east and south edges,
and its lots are equal cells on a fixed grid (`composeBlock`, `src/rendering/cityBlocks.ts`). Organic plots move by
at most 1 px. A grown city therefore reads as graph paper. Real towns have:
- winding lanes before industry;
- blocks of mixed size, with avenues wider than side streets;
- plots of different widths and setbacks.

## Goals

1. **Pre-industrial tiers (0–4): winding lanes.**
   - Edge streets jog by 1–2 px along their length instead of running dead straight.
   - Where a lane crosses a tile edge, its offset comes from a hash of that shared corner point, so the lane meets
     its neighbour's lane exactly.
2. **Industrial and later (5–7): blocks of mixed size.**
   - Some east and south streets between two built tiles are skipped, which joins tiles into superblocks of two (or
     more). The choice is a hash per edge line, and street share per tier must stay within the existing real-world
     band (`STREET_SHARE`, tolerance ±0.05 as tested today).
   - Avenue lines are chosen per map column or row line by hash. Every tile on that line draws a wider street, so
     avenues run straight across the city, and the other streets are narrower side streets.
3. **Lots of different sizes (all tiers).**
   - Plots come from a hash-driven split of the usable area into lots of different widths and depths, not equal
     cells.
   - Setbacks differ from lot to lot.
   - There are occasional 1-px alleys between lots and courtyards inside them.
   - Gaps between lots vary.
   - The dwelling mix, amenities, pocket parks, worn and scaffold overlays keep working.
4. **Unchanged:**
   - Main-lot blocks (civic, industry, the `groundsBlock` path) keep at least their current main-lot size, so every
     hand-drawn sprite still fits its lint limit.
   - Walkers and traffic still find street points (`streetPoint`).
   - Frame time is unchanged within bench noise; plans stay cached per tile.

## Non-goals and anti-goals

- No curved streets that cross tile interiors, and no city-wide street graph (the "full organic network" option,
  not chosen).
- No sim change. Everything stays a pure function of tile data plus the tile and edge hashes, with no `sim.rng`. The
  state hash must stay acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6.
- A street that ends at a tile edge with no partner on the other side is a failure.

## Approaches considered

| Approach | What it trades off | Outcome |
|---|---|---|
| Varied blocks by era (tile-stitched) | A medium change with low risk to traffic code. Streets still meet at tile edges. | **Chosen by the owner** |
| Full organic street network | Most natural look, but a rewrite of streets, traffic and walkers, with a frame-rate risk | Not chosen |
| Only vary lot sizes | Smallest change, but the street grid stays square | Not chosen |

## Decided by the owner

The approach (above). Everything else is left to the builder within these goals.

## Acceptance

All of these are render-only and tested:
- **Continuity:** for every pair of adjacent built tiles in a grown save, a street on the shared edge or line has
  the same offset and width at the shared corner on both sides. No street ends unmatched.
- **Street share:** per tier, within ±0.05 of `STREET_SHARE`, averaged over many tile hashes.
- **Variety:** in multi-lot blocks, at least 70 % have two or more distinct lot sizes, against 0 % today on the grid
  tiers. Lots never overlap, every lot is at least 4 × 4, and lots stay inside the usable area.
- **Avenues:** they line up across a whole map line.
- **Fit:** main-lot sizes are never smaller than today's; the closeArt lint stays green.
- **Evidence:**
  - before and after close-zoom screenshots of the same grown save, sent to the owner;
  - a tier-bench A/B (interleaved, n ≥ 3) reported as "no difference detected at ±N ms" or as a measured cost;
  - gl-diff PASS;
  - full gate.
