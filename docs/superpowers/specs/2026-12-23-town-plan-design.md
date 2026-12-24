# Town plan: design

Owner, 2026-12-23: "Why does it also look like from those images cities are still built with no realistic road,
building/yardage structure, etc? Downtowns should be structured similarly to real life, etc."

After trial pictures (AskUserQuestion, same day):
- Town plan: "Do what is recommended; verify each city has a random but realistic layout as well."
- Factories: "Yes, at the edge (Recommended)".

## Why towns look wrong today

1. Every map tile is drawn as its own square with the same lanes, so a town is a sheet of graph paper.
2. A tile does not know where in its town it lies. A workshop in the centre and one at the edge look the same.
3. Most tiles hold one small public building or workshop beside an empty strip, so no street front ever forms.
4. Every farm tile shows one barn on bare ground, so farmland is a lattice of barns.
5. The simulation places factories like homes. On three test worlds they are 26 to 33 % of the inner third of era-10
   towns (`docs/data/round11/art/town/spike-factories-moved.txt`).

## Goals

1. **Every town has its own street plan**, made from the town's place and id. Two towns never share a plan by design.
   One of four real-world patterns, chosen by hash:
   - **old town:** two winding main streets, irregular side streets, many T-junctions;
   - **street town:** one long main street (along the water where there is a coast), short cross streets;
   - **ring town:** two main streets and a ring street round the centre;
   - **grid town:** straight streets at even spacing.
2. **Three zones** round the main crossing: a dense paved centre, then houses with gardens, then loose houses on green
   ground. The zones are stretched along the main street, by a different amount in each town.
3. **Street fronts.** Homes and shops fill in round public buildings, workshops and greens: wall to wall in the centre,
   looser outside. Factories in the outer zone keep their yards.
4. **Farmland is fields.** Narrow strips before the machines (tiers 0 to 4), whole parcels after. One farmstead for about
   every four farm tiles.
5. **The same plan at both zoom levels.** The medium view draws the same main and side streets and the same fields.
6. **Factories at the edge** (simulation): industry prefers the outer part of the town and stands together; workshops and
   smithies stay nearer; fields keep out of the inner third.

## What must hold (each line is a test or a measured gate)

- **Different:** no two of 200 towns have the same streets; every pattern appears in at least 10 % of them; two towns
  share on average less than 60 % of their streets.
- **Connected:** every street of a town can be reached from its main crossing.
- **No dead ends inside the town.** A street ends only at another street or at the edge of the town.
- **The centre is the centre:** a main street touches the town hall's tile; the centre has more street per tile than the
  outskirts.
- **Stable:** a town that grows keeps every street it has. The pattern never changes.
- **Real-world street share:** the mean over a grown town stays within 5 points of `STREET_SHARE` for its era.
- **Every town in grown worlds** passes the same checks: `scripts/town-audit.ts` (eras 3, 6 and 10, three seeds), its
  output committed.
- **Drawing never changes history:** the drawing tasks leave the state hash as it is. The factory task changes it, so it
  comes last, alone, with ENGINE_VERSION 0.5.0 and balance audits before it goes live.
- **Bake time:** close-chunk p95 no worse than today beyond run-to-run noise (alternating runs).

## Non-goals and anti-goals

- No streets across tile interiors, no curves and no stored street graph. Streets stay on tile edges, so walkers and
  traffic keep working.
- No new building art. The hand-drawn buildings approved in the art review stay as they are.
- Nothing copied from another game (style bible §11).
- The inspector must not count the filled-in houses as homes: they are drawn, not simulated.

## Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| Full plan: streets, zones, filled-in fronts, fields | Biggest change; closest to real towns | **Owner: "Do what is recommended"** |
| Streets and fields only | More literal, but the centre stays empty | Not chosen |
| Keep factories in the centre | No new histories | Not chosen: "Yes, at the edge" |

## Left to the builder

Spacing, widths, chances and colours. My calls, marked here so the owner can change them:
- the four patterns and their shares;
- the plan is keyed on the town's place and id, so it survives save and load without a new save field;
- the old avenue lines and skipped-street rule of 2026-12-16 are replaced, not kept beside the new plan.
