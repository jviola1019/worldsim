# God hand: a bigger, hand-shaded hand for every tool, with animations (design)

Owner request 2026-12-18: "fix the hand to make it look more realistic/WorldBox like along with animations prior to
finishing full editing." The merge of `r11-webgl-art` waits for this work.

## Owner amendment (2026-12-18, after three art passes)

"Simplify the poses (Recommended)": the pinch pose is dropped. **Grab on select** = the open hand closing into a fist (the
`fx.hand.opening` frames played backward, ending on `fx.hand.carry`). **Inspect hover** (no tool) uses the open hand. The brush
**palm** is redrawn as a flat hand seen from above with the fingers fanned sideways, and the **point** as a fist with one long,
straight index finger. Where this document says pinch below, read: open for the hover, the closing fist for the grab.

## Intent

The hand is how the player touches the world. Today it is small and flat, and it appears only for the placing tools.
The owner wants a hand that reads as a real hand at every zoom and moves like one. It should appear for every god
tool, so the player always feels present in the world. The spirit is chunky, lively pixel art.

Style bible §11 applies. The hand is our own art (CC0). It may not copy or trace WorldBox, Pokémon or any other
game's hand, pose sheet or animation timing. The art is drawn here from the description in this document.

## Owner decisions (2026-12-18)

- **Scope:** every god tool, with a pose for each kind of tool.
- **Animations:** idle hover, place/drop, and a grab on select. There is no power-cast animation.
- **Look:** a bigger hand (about 20 × 20 px at close zoom), hand-shaded with the style-pass rules.
- **Grab:** the grab is a pose shown when the player selects something. It is rendering only. A real power to pick
  something up and move it is out of scope.

## What exists today

- **Sprite:** `fx.hand` (`src/rendering/art/effects.ts:536`) is 11 × 10 px in three frames: closed, open, and
  relaxing as it lifts. It uses the skin keys S/D and a pale sleeve.
- **Drop:** `FxLayer.drawHand` (`src/rendering/layers/fx.ts:140`) plays when people or animals are placed. The
  hand descends, opens, three copies of the sprite fall and land in dust, and the hand lifts and fades. Under
  reduced motion it shows one still. It returns a motion signature, which the tests read.
- **Hover:** `MarksLayer.drawHoverHand` (`src/rendering/layers/marks.ts:157`) draws a still, open hand at 0.8
  alpha. It is desktop only, appears only while a placing tool is active, and is hidden while a drop plays nearby.
  The founders label (`drawHandLabel`) is drawn beside it.
- **Game wiring:** `Game.tsx:205-207` sets `r.hand` from the pointer and `isPlacingPower`. Other tools show the
  brush ring (`MarksLayer.brush`) or nothing.
- **Tool kinds** (`src/powers/powers.ts`): `brush` tools (terrain, nature, religion, war, diplomacy) and `tap`
  tools (civ placing, disasters, religion, diplomacy, tech, future, war). Selecting and inspecting is a tap with no
  power.

## Approaches

1. **Pixel sprite poses in the atlas, drawn by the marks and fx layers (chosen).** New `fx.hand.*` sprites in the
   atlas, scaled with `unitScaleOf` like every other sprite, on the same canvas pass as today. They match the art,
   work with the WebGL hybrid (the marks are drawn on the 2D overlay, as now), and are covered by the existing
   test hooks.
2. **A CSS or DOM cursor image.** Rejected. It only works on desktop, cannot animate in sync with the world, and
   does not scale with zoom.
3. **A procedural vector hand drawn with canvas paths.** Rejected. Smooth curves clash with the pixel style, and
   the shading rules could not be applied.

## Design

### Poses: one sprite set, about 20 × 20 px

Each pose is drawn at the hand's own pixel scale. The hand is seen from above and the side, with the wrist and
sleeve at the top and the fingers toward the ground. The pose sets are:

| Pose | Id | Used by |
|------|----|---------|
| Open palm, fingers down | `fx.hand.open` | placing tools (civ tap that places people, animals or buildings) |
| Closed, carrying | `fx.hand.carry` | the first part of the drop |
| Pointing finger | `fx.hand.point` | all other tap tools (disasters, religion, diplomacy, tech, future, war) |
| Flat palm down | `fx.hand.palm` | all brush tools (terrain, nature, religion, war, diplomacy brushes) |
| Pinch | `fx.hand.pinch` | select or inspect (no tool, or the select tool) |

How each pose is drawn:

- **Shading (style pass, ruling (d)):**
  - The face is the skin key `S`, lit `S` on the knuckles and fingertips, dark `D` on the underside, and the
    deepest step `E` only where the fingers part.
  - The outline is step 0 (the dark outline colour). The outline is never used as a dark shade.
  - A pale sleeve cuff gives the hand a clear top.
  - Fingernails are 1 px lighter cells on the fingertips.
- **Contact shadow:** a soft see-through shadow on the ground below the hand, using the existing `castSoft` look.
  It shrinks as the hand lifts, which shows height.
- **Readability:** the hand reads as a hand against grass, sand, water, snow and city (3:1 edge contrast, as the
  far-tier halo rule).

### Which pose when

The pose for a tool is a pure function `handPoseFor(power | null): Pose`. It follows the rules in the pose table:
placing gives open; other taps give point; brushes give palm; no tool gives pinch. A unit test pins every power to
a pose.

### Animations (all rendering only, driven by the render clock, never by the sim RNG)

1. **Idle hover (desktop).**
   - The hand hovers over the tile under the pointer in its tool's pose.
   - It bobs gently by 1 px of its own pixels at about 2 Hz, and the fingers flex every few seconds (2 frames).
   - The contact shadow pulses slightly with the bob.
   - Brush tools keep their ring; the palm hand sits at the ring centre.
2. **Place / drop (placing tools, desktop and touch).** This is today's timeline, redone with the new sprites and
   more frames:
   - carry descends (ease-out);
   - the fingers open over 3 frames and the placed creatures fall (ease-in) and land in dust;
   - the open hand lifts and fades.
   - The motion signature stays, so the tests still read it.
3. **Grab on select (desktop and touch).** When the player taps a person, animal or building to inspect it, the
   pinch hand dips onto it, the fingers close (3 frames), and the selection outline "pops" (a short scale-up of the
   ring). Then the hand lifts away. The selection itself is unchanged: the sim state and the inspector are
   untouched.
4. **Tap tools.** The point pose shows while hovering. On a tap, the finger presses down 1 to 2 px and comes back.
   This is part of the hover pose, not a cast effect: the power's own effect plays as today.

Touch has no hover, so on touch the hand appears only for the drop and the grab, as now.

### Reduced motion

Every animation becomes one still frame:

- **Hover:** the pose with no bob.
- **Drop:** the open hand above the landed creatures, as today.
- **Grab:** the closed pinch above the selection, shown for the length of the animation.

### Rules that do not change

- **Determinism:** rendering only. The state hash stays `acd2924caba1e00a / 33112eb57fcb1004 / 46ab418b0085daf6`
  for the art and animation work. No sim, save or engine version change.
- **Accessibility:** WCAG 2.2 AA. The founders label stays text beside the hand. The hand never carries meaning by
  itself, so keyboard users lose nothing.
- **Performance:** one extra sprite (plus its shadow) per frame. No allocation in the per-frame path. The sprites
  go through the atlas cache like every other sprite.

## Controller calls (the owner may overrule)

- **The OS cursor:** it stays visible over the map. Hiding it would be closer to the requested feel, but it costs
  precision and it is a risk for low-vision users. The hand is drawn beside the pointer, with the fingertip at the
  pointer, so the two read as one. If the owner wants the OS cursor hidden while a tool is active, that is a one-line
  CSS change.
- **The old sprite:** `fx.hand` is kept as an alias of `fx.hand.open`, so old test ids and the reduced-motion still
  keep working.
- **The hand at far zoom:** the hand keeps a minimum on-screen size, so it is never smaller than today's hand. It
  has no maximum, because it scales like every other sprite.

- Builder-check answers (controller calls, 2026-12-18):
  - **Placing set:** the open pose uses the existing `isPlacingPower` predicate (`Game.tsx`); every other tap tool points.
  - **Inspect hover:** with no tool active, the pinch hand hovers on desktop too (the inspect state), so the hand is
    always present over the map; touch still shows it only during the drop and the grab.
  - **Anchors (the anti-goal holds for every pose):** the hand is drawn up and to the side of its target so the target
    tile's centre stays visible. Point: the fingertip touches the tile's top-left quarter. Palm (brushes): the heel of
    the palm rests on the ring's top edge, outside the ring; the ring and its centre stay visible. Pinch: the
    fingertips close on the target's top edge, never over its centre.
  - **When the grab plays:** only when a tap selects a person, animal or building (the inspect state, no tool active).
    A tap tool's tap plays the finger press instead.
  - **Reduced-motion grab:** the closed-pinch still is held for a fixed 0.5 s.

## Goals, non-goals, anti-goals

- **Goal:** a hand that reads as a hand and feels alive, for every tool.
- **Non-goal:** a pick-up-and-move power. It is not in scope.
- **Non-goal:** a power-cast flourish. The owner did not choose it.
- **Anti-goal:** anything that looks traced from another game.
- **Anti-goal:** a hand that hides what it touches. The fingertip must not cover the target tile's centre.
- **Anti-goal:** motion that ignores reduced motion.

## Left to the builder

- The exact pixel drawing of each pose, within the size and shading rules.
- The frame counts within the stated ranges.
- Where the pose function lives.
- How the bob and flex are timed. They come from the render clock, and reduced motion freezes them.

## Evidence the work must produce

- **Sprite lint:** every pose passes the close-art lint with the shading rules.
- **Contact sheet:** a 6× contact sheet of every pose and frame.
- **In-game shots:** the hover on grass, sand, water, snow and a city at close and mid zoom.
- **Drop and grab strips:** a frame strip of each.
- **Reduced-motion stills.**
- **Tests:**
  - the pose for every power;
  - a motion signature for each animation;
  - the reduced-motion stills;
  - hover only for the tools that should show it.
- **Gate:** the state hash is unchanged; gl-diff is within tolerance; the full gate passes.
