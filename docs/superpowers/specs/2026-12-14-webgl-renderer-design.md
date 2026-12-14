# WebGL renderer (hybrid, layer by layer): design

Status: **approved by the owner** (2026-12-14), including the calls listed below.

## Why

The frame budget is still missed (PERFORMANCE §R11 owner follow-ups): emulated phone p95 100–200 ms against a 33 ms
target, desktop mid zoom 33–50 ms against 16.7 ms. After the cheap fixes, the phone profile is sim 25 %, render 31 %,
native raster and compositing 41 %. The owner chose a WebGL renderer as the lever (2026-12-14), built **hybrid, layer
by layer**: WebGL2 draws the ground and the batched sprites; Canvas2D stays on top for text, overlays and effects.

## Goals

- Move the costly raster work (ground chunks, sprites: buildings in close chunks, people, animals, vehicles) to the GPU
  in one WebGL2 canvas, with few draw calls per frame.
- Keep every painter, the style bible, the overrides manifest and the atlas as they are: Canvas2D still *bakes* art;
  WebGL only *composites* it.
- Keep a working Canvas2D path as the fallback (no WebGL2, context lost, or the owner's setting).
- Measure honestly: desktop GPU, the emulated phone, and a real phone.

## Non-goals

- No WebGPU, no new dependency (no PixiJS or similar), no art changes (art is sub-project 2).
- No change to the simulation or the state hash: render only.
- No Web Worker sim (not chosen).

## Anti-goals (a failure even if it works)

- Blurry or shimmering pixel art (any linear filtering or sub-pixel sprite placement).
- A frame that differs from Canvas2D in layout or colour beyond the pixel-diff threshold.
- Losing accessibility: the 2D canvas, labels, hit-testing and data hooks keep working as today.

## Constraints

- WebGL2 only (Safari 15+, all current Chrome and Firefox). Without it the game runs on Canvas2D, exactly as now.
- Nearest-neighbour sampling, integer-aligned quads at each zoom tier, premultiplied alpha matching Canvas2D.
- The `data-*` test hooks (`tier`, `tilePx`, `unpainted`, `cityChunks`, `passMs`, `frameP95`) keep their meaning.
- Context loss is handled: textures re-upload from the Canvas2D bakes, which stay the source of truth.

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| Hybrid, layer by layer | WebGL2 composites ground and sprites; Canvas2D keeps text, overlays, fx. Incremental, testable per layer, keeps the art pipeline. Gains limited to what is ported. | **Chosen by the owner** |
| Full WebGL2 rewrite | Largest gain; text via glyph atlas; every painter rewritten as shaders. Highest risk to the look. | Not chosen |
| PixiJS | Fast start on batching; a large dependency to fit around painters, overrides and hooks. | Not chosen |

## Design

**Canvases.** A WebGL2 canvas under the existing 2D canvas, same size and DPR. The 2D canvas becomes transparent
(`alpha: true`) and stops clearing to the background colour; the GL canvas clears instead.

**Draw order is kept.** Today a frame draws ground, close chunks, overlay zones, animated water, close details, walkers,
traffic, agents, armies, monsters, weather, fx, marks, then screen labels. The GL canvas sits under the 2D canvas, so
everything up to monsters moves to GL (in that order) and weather, fx, marks and labels stay 2D on top. A layer is
never moved alone if a 2D layer must draw under it.

**Phase 1: baked images.** The far overview, the mid terrain chunks, the close chunks and the overlay zones are still
baked by Canvas2D (`TerrainLayer`, `CloseLayer`, `OverlayLayer`). Each baked canvas is uploaded once to a texture (`texImage2D`), re-uploaded only when
its chunk is rebaked, and evicted with the existing LRU (`touch`). The GL pass draws one textured quad per visible chunk
with the camera transform in the vertex shader. The `unpainted` count is computed as today.

**Phase 2: sprites.** The atlas canvas becomes one texture. Animated water, close-tier details, walkers, traffic, agents,
armies and monsters emit instanced quads (position, atlas rect, tint, flip) into a per-frame buffer: one draw call per
layer. Tap targets (`peopleHits`) are collected while the quads are emitted, as they are while drawing today. The close
cross-fade (`closeAlpha`) is a uniform.

**Stays Canvas2D:** weather, fx, marks (including the nation halo), screen labels, the hand and brush.

**Switch.** Settings → Graphics → Renderer: Auto (default), WebGL, Canvas. Auto picks WebGL2 when available and the
GPU is not a software rasteriser (`WEBGL_debug_renderer_info` naming SwiftShader or llvmpipe), else Canvas.

**Measurement.** A frame-time readout (p50/p95 from the existing `frameStats`) can be shown in Settings, so the owner
can read real-phone numbers on the live site.

## Validation (before the word "done")

1. Pixel diff: the same seed, camera and time drawn by Canvas2D and by WebGL at far, mid and close (Playwright,
   Chromium): at most 0.5 % of pixels differ by more than 8/255 per channel.
2. State hash unchanged on the three probe seeds (`scripts/state-hash.ts`).
3. Full gate: tsc, vitest, build, e2e (Chromium and WebKit), a11y, viewports; CI green.
4. Perf, interleaved A/B with `benchmarks/tier-bench.mjs`: desktop `--gpu` (target mid p95 ≤ 16.7 ms), the emulated
   phone (reported, not a target: SwiftShader rasterises on the CPU, so Auto keeps Canvas there), and a real phone
   read from the frame-time readout (target p95 ≤ 33 ms). The real-phone number needs the owner's device.
5. Context-loss test: force `WEBGL_lose_context`, the frame recovers within one second with no unpainted chunks.

## Calls made in this document (for the owner to check)

- The overlay zones move to WebGL in phase 1, because they draw under the sprites.
- Auto keeps Canvas2D on software GPUs (SwiftShader, llvmpipe), so the emulated phone will not use WebGL.
- A frame-time readout in Settings, so a real phone can be measured on the live site.
- The pixel-diff threshold (0.5 % of pixels beyond 8/255).

## Left to the builder

Buffer layout, shader code, and texture packing of baked canvases (one texture per chunk or an array texture).
