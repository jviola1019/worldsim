# WebGL Renderer (hybrid, layer by layer) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw the ground, baked chunks, overlay and sprites with WebGL2 under the existing 2D canvas, with Canvas2D as
the fallback, and measure whether the frame budget is met.

**Architecture:** The layers stop calling `CanvasRenderingContext2D` directly for images and sprites and draw through a
`DrawSink`. `CanvasSink` reproduces today's calls exactly; `GLSink` turns the same calls into instanced, textured
quads on a WebGL2 canvas under the 2D canvas. Canvas2D still bakes every image (terrain, close chunks, overlay, atlas);
GL only composites them. Weather, fx, marks and screen labels stay on the 2D canvas on top.

**Tech Stack:** TypeScript, WebGL2 (no new dependency), Preact, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-14-webgl-renderer-design.md` (approved 2026-12-14).

## Global Constraints

- WebGL2 only; without it the game runs on Canvas2D exactly as now. No WebGPU, no PixiJS or other new dependency.
- Render only: `npx tsx scripts/state-hash.ts` must print the same three hashes before and after every task.
- Nearest-neighbour sampling, integer-aligned quads in device pixels, premultiplied alpha matching Canvas2D.
- The `data-*` hooks keep their meaning: `tier`, `tilePx`, `unpainted`, `cityChunks`, `passMs`, `frameP95`.
- Draw order is kept: ground, close chunks, overlay, animated, close details, walkers, traffic, agents, armies,
  monsters on GL; weather, fx, marks, screen on 2D.
- Settings → Graphics → Renderer: Auto (default), WebGL, Canvas. Auto = WebGL2 present and the GPU is not a software
  rasteriser (`WEBGL_debug_renderer_info` naming SwiftShader or llvmpipe), else Canvas.
- Pixel diff: at most 0.5 % of pixels differ by more than 8/255 in any channel, at far, mid and close.
- Context loss: after `WEBGL_lose_context`, the frame recovers within 1 s with `data-unpainted` 0.
- Docs honest: emulation is not a device; the real-phone number waits for the owner's phone.
- Vitest from an uppercase `C:\` cwd. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rulings made in this plan (not in the spec)

- **Texture eviction:** a GL texture not used for 300 frames is deleted (frame-age LRU), instead of hooking every
  cache's LRU. The canvases remain the source of truth, so an evicted texture re-uploads when needed.
- **Trade routes** (overlay mode Trade) stay 2D vector strokes, drawn first on the 2D canvas, so in Trade mode they sit
  above walkers instead of below. The pixel diff runs in the default terrain overlay.
- **Switching renderer remounts the map canvases** (so the Canvas path keeps today's opaque `alpha: false` context);
  the camera carries over.

## Review Focus

1. Resizing the window or rotating a phone while on WebGL: both canvases resize together and the frame stays painted.
   Test in Task 8 (e2e: change the viewport, GL canvas size equals the 2D canvas, `data-unpainted` 0).
2. Switching Renderer in Settings mid-game keeps the camera (same `data-tilePx`, same centre). Test in Task 6.
3. Many nations' tinted sprites overflowing one atlas page: a second page is made and no sprite goes missing. Test in
   Task 5 (`packShelf` multi-page; `GLSpriteAtlas` page count grows).
4. Save-slot thumbnails and the aerial photo still render when the map is on WebGL (they read 2D bakes). Test in
   Task 8 (e2e: a save on WebGL has a non-empty thumbnail).
5. Reduce motion and Graphics quality Low behave the same on WebGL (no walkers under reduce motion; Low budgets).
   Test in Task 7 (e2e: reduce motion on WebGL, `data-people` 0 at close zoom).

---

### Task 1: DrawSink, with the layers drawing through it (Canvas only, pixel-identical)

**Files:**
- Create: `src/rendering/layers/sink.ts`
- Modify: `src/rendering/layers/ground.ts`, `close.ts`, `overlay.ts`, `animated.ts`, `actors.ts`, `traffic.ts`,
  `util.ts` (`drawScaled`), `src/rendering/renderer.ts`
- Test: `tests/rendering/sink.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface DrawSink {
    /** atlas.draw semantics: anchor at (x, y) world px; scale is about the anchor. */
    sprite(id: string, x: number, y: number, frame?: number, team?: string, flip?: boolean, muted?: boolean, scale?: number): void;
    /** drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh) of a baked canvas. */
    image(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
    rect(x: number, y: number, w: number, h: number, color: string): void;
    /** Global alpha for the calls that follow (0..1). */
    alpha: number;
  }
  export class CanvasSink implements DrawSink { constructor(ctx: CanvasRenderingContext2D, atlas: Atlas) }
  ```
- Layer signatures become `draw(out: DrawSink, view: View)` for GroundLayer, CloseTierLayer (`draw`, `drawDetails`),
  AnimatedLayer, TrafficLayer.draw, ActorsLayer (`drawWalkers`, `drawAgents`, `drawArmies`, `drawMonsters`).
  `OverlayPass.draw(out: DrawSink, ctx: CanvasRenderingContext2D, view: View)` (ctx only for trade routes).
  `TrafficLayer.drawWeather`, FxLayer, MarksLayer, ScreenLayer keep `ctx`.

- [ ] **Step 1: Write the failing test** `tests/rendering/sink.test.ts`: with a recording fake ctx and a stub atlas,
  `CanvasSink.sprite('a', 3.4, 5.6, 1, '#f00', true, true, 2)` makes the same ctx calls (in order, same arguments) as
  `atlas.draw(ctx, 'a', 3.4, 5.6, 1, '#f00', true, true, 2)`; `image(...)` is one `drawImage` with the 9 arguments;
  `rect` sets `fillStyle` and calls `fillRect`; setting `alpha = 0.5` sets `ctx.globalAlpha` to 0.5.
- [ ] **Step 2:** Run `npx vitest run tests/rendering/sink.test.ts`; expect FAIL (module missing).
- [ ] **Step 3:** Implement `sink.ts`; change the listed layers to draw images, sprites and rects through `out`
  (ground's `drawImage` of chunks and overview, close chunks with `out.alpha = closeAlpha`, overlay canvas image,
  `drawScaled` → `out.sprite(..., scale)`, the army flag `flagCanvas(civ)` → `out.image`, the agent square and flag
  pole → `out.rect`). `Renderer.frame` builds one `CanvasSink` per renderer and passes it.
- [ ] **Step 4:** Run `npx vitest run tests/rendering` and `npx tsc --noEmit`; expect PASS. Run
  `npx tsx scripts/state-hash.ts`; expect the three hashes unchanged.
- [ ] **Step 5:** `npm run build`, preview on 4197, `URL=http://localhost:4197/ node tests/e2e/run-e2e.mjs`; expect
  157/157. Commit `refactor(render): layers draw images and sprites through a DrawSink (Canvas, unchanged output)`.

### Task 2: Renderer preference and the backend picker

**Files:**
- Create: `src/rendering/gl/pick.ts`
- Modify: `src/ui/screens/SettingsScreen.tsx` (Prefs, DEFAULT_PREFS, loader, a Renderer select under Graphics)
- Test: `tests/rendering/glPick.test.ts`; the existing settings/prefs test file for the loader

**Interfaces:**
- Produces:
  ```ts
  export type RendererPref = 'auto' | 'webgl' | 'canvas';
  export const RENDERER_PREFS: readonly RendererPref[];
  export interface GLProbe { webgl2: boolean; rendererName: string | null }
  export function isSoftwareRenderer(name: string | null): boolean;   // /swiftshader|llvmpipe/i
  export function pickBackend(pref: RendererPref, probe: GLProbe): 'webgl' | 'canvas';
  export function probeGL(): GLProbe;   // browser only: a throwaway WebGL2 context, unmasked renderer string
  ```
  `Prefs.renderer: RendererPref`, default `'auto'`; a stored value outside `RENDERER_PREFS` loads as `'auto'`.

- [ ] **Step 1: Write the failing tests:** `pickBackend('auto', {webgl2: true, rendererName: 'ANGLE (NVIDIA ...)'})`
  is `'webgl'`; `'auto'` with `'Google SwiftShader'` → `'canvas'`; `'auto'` with `'llvmpipe (LLVM 15)'` → `'canvas'`;
  `'auto'` with `webgl2: false` → `'canvas'`; `'webgl'` with `webgl2: false` → `'canvas'`; `'webgl'` with SwiftShader →
  `'webgl'`; `'canvas'` with hardware → `'canvas'`. Prefs loader: `{renderer: 'vulkan'}` loads `'auto'`.
- [ ] **Step 2:** Run them; expect FAIL.
- [ ] **Step 3:** Implement; add the select `id="graphics-renderer"`, label "Renderer", options Auto / WebGL / Canvas.
- [ ] **Step 4:** Run `npx vitest run tests/rendering/glPick.test.ts` and the prefs test; expect PASS. `npm run a11y`
  stays green on the Settings screen.
- [ ] **Step 5:** Commit `feat(settings): Renderer preference (Auto, WebGL, Canvas) and the backend picker`.

### Task 3: Canvas versions at every bake site

**Files:**
- Create: `src/rendering/gl/canvasVersion.ts`
- Modify: `src/rendering/terrainLayer.ts` (overview dirty rects, chunk bakes), `src/rendering/closeLayer.ts` (bake),
  `src/rendering/overlays.ts` (zone repaints)
- Test: `tests/rendering/canvasVersion.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface DirtyRect { x: number; y: number; w: number; h: number }
  export function markPainted(c: HTMLCanvasElement, rect?: DirtyRect): void;   // no rect = whole canvas
  export function versionOf(c: HTMLCanvasElement): number;                     // 0 for a never-marked canvas
  /** The union of rects marked since the last take, 'all' if any mark had no rect, null if none. */
  export function takeDirty(c: HTMLCanvasElement): DirtyRect | 'all' | null;
  ```
- [ ] **Step 1: Write the failing tests:** two rect marks union to their bounding box; a rect mark then a whole mark
  gives `'all'`; `takeDirty` clears; `versionOf` increases on each mark; using the canvas stub of
  `tests/rendering/closeLayer.test.ts`, baking one close chunk raises that chunk canvas's version, and an overview
  update marks a rect inside the overview.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement with a `WeakMap`; call `markPainted` right after each `putImageData` / bake.
- [ ] **Step 4:** Run `npx vitest run tests/rendering`; expect PASS; state hash unchanged.
- [ ] **Step 5:** Commit `feat(render): canvas versions and dirty rects at the bake sites (for GL uploads)`.

### Task 4: GL quad batcher (instanced textured quads)

**Files:**
- Create: `src/rendering/gl/quads.ts`, `src/rendering/gl/shaders.ts`
- Test: `tests/rendering/glQuads.test.ts` (pure helpers only; GL itself is exercised in Task 8)

**Interfaces:**
- Produces:
  ```ts
  /** World px to device px for one frame: device = world * z + (tx, ty). */
  export interface DeviceTransform { z: number; tx: number; ty: number }
  /** Integer device rect for a world rect (round each edge), so quads never straddle pixels. */
  export function snapRect(t: DeviceTransform, x: number, y: number, w: number, h: number): [number, number, number, number];
  export const INSTANCE_FLOATS = 12;  // dst x,y,w,h | uv u0,v0,u1,v1 | tint r,g,b,a (premultiplied)
  export function writeInstance(out: Float32Array, i: number, dst: readonly number[], uv: readonly number[], tint: readonly number[]): void;
  export class QuadBatcher {
    constructor(gl: WebGL2RenderingContext);
    begin(deviceW: number, deviceH: number): void;
    push(tex: WebGLTexture, dst: readonly number[], uv: readonly number[], tint: readonly number[]): void; // flushes on texture change
    flush(): void;
    drawCalls: number;   // since begin
    dispose(): void;
  }
  ```
  Shader: NEAREST sampling, blend `ONE, ONE_MINUS_SRC_ALPHA`, textures uploaded with
  `UNPACK_PREMULTIPLY_ALPHA_WEBGL` true; a flipped sprite swaps u0 and u1.
- [ ] **Step 1: Write the failing tests:** `snapRect({z: 2, tx: 0.3, ty: 0}, 1.2, 0, 3, 1)` returns
  `[3, 0, 6, 2]` (edges 2.7→3 and 8.7→9, so width 6); adjacent world rects snap to touching device rects (no gap, no
  overlap) for z in {1, 1.75, 2.5, 4}; `writeInstance` places 12 floats at `i * 12`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement `snapRect`, `writeInstance`, the shaders and `QuadBatcher`.
- [ ] **Step 4:** Run the test and `npx tsc --noEmit`; expect PASS.
- [ ] **Step 5:** Commit `feat(gl): instanced quad batcher with integer device snapping`.

### Task 5: GL textures and the sprite atlas

**Files:**
- Create: `src/rendering/gl/textures.ts`, `src/rendering/gl/spriteAtlas.ts`
- Test: `tests/rendering/glAtlas.test.ts` (packing is pure)

**Interfaces:**
- Consumes: `versionOf`, `takeDirty` (Task 3); `Atlas.get(id, team, muted)` returning `SpriteImg`.
- Produces:
  ```ts
  export class GLTextures {
    constructor(gl: WebGL2RenderingContext);
    /** The texture for a baked canvas; uploads the dirty rect (texSubImage2D) or all of it when its version changed. */
    of(c: HTMLCanvasElement, frame: number): WebGLTexture;
    /** Deletes textures not used for 300 frames. */
    endFrame(frame: number): void;
    /** After a context loss: forget every texture (the canvases re-upload on next use). */
    reset(gl: WebGL2RenderingContext): void;
  }
  export interface PackRect { w: number; h: number }
  /** Shelf packing into pages of `size`; returns page and x, y per rect, with 1 px padding. */
  export function packShelf(rects: readonly PackRect[], size: number): { page: number; x: number; y: number }[];
  export class GLSpriteAtlas {
    constructor(gl: WebGL2RenderingContext, atlas: Atlas, pageSize?: number);  // default 2048
    /** Texture and frame uv for a sprite frame; tinted variants are packed on first use. */
    frameOf(id: string, frame: number, team?: string, muted?: boolean): { tex: WebGLTexture; uv: [number, number, number, number]; w: number; h: number; ax: number; ay: number } | null;
    readonly white: { tex: WebGLTexture; uv: [number, number, number, number] };  // a 1×1 white texel for rect()
    pages: number;
    reset(gl: WebGL2RenderingContext): void;
  }
  ```
- [ ] **Step 1: Write the failing tests:** `packShelf` never overlaps rects on a page, keeps 1 px padding, and puts the
  overflow on page 1 when 2048×2048 is full (e.g. 600 rects of 100×100); a rect larger than the page throws.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement. `GLSpriteAtlas` re-uploads an entry when `Atlas.applyOverrides` swaps a canvas (check
  the SpriteImg's canvas identity).
- [ ] **Step 4:** Run; expect PASS.
- [ ] **Step 5:** Commit `feat(gl): texture cache with frame-age eviction and a packed sprite atlas`.

### Task 6: GL backend, phase 1 (ground, close chunks, overlay on GL)

**Files:**
- Create: `src/rendering/gl/glSink.ts`, `src/rendering/gl/backend.ts`
- Modify: `src/rendering/renderer.ts`, `src/ui/game/Game.tsx`, `src/ui/styles.css`
- Test: e2e check in `tests/e2e/run-e2e.mjs`

**Interfaces:**
- Consumes: Tasks 1–5.
- Produces:
  ```ts
  export class GLSink implements DrawSink { constructor(b: GLBackend, atlas: GLSpriteAtlas, t: DeviceTransform) }
  export class GLBackend {
    static create(canvas: HTMLCanvasElement, atlas: Atlas): GLBackend | null;  // null without WebGL2
    beginFrame(deviceW: number, deviceH: number, clear: string, t: DeviceTransform): GLSink;
    endFrame(): void;
    lost: boolean;          // between webglcontextlost and webglcontextrestored
    drawCalls: number;      // last frame
    dispose(): void;
  }
  ```
  `Renderer` constructor gains `opts?: { gl?: GLBackend | null }`; with a GL backend the 2D context is
  `alpha: true`, cleared with `clearRect`, and the GL canvas clears to `#0d1424`. New hooks: `data-renderer`
  (`webgl` or `canvas`) and `data-gl-draw-calls`. `Game.tsx` renders `<canvas class="canvas gl" aria-hidden="true">`
  before the 2D canvas when the picked backend is WebGL, sizes both in `resize`, keys the map canvases on the backend,
  and carries `cam.x`, `cam.y`, `cam.zoom` across a remount.
- [ ] **Step 1: Write the failing e2e checks** (Chromium): with the Renderer pref WebGL, `canvas.canvas.gl` exists,
  `data-renderer` is `webgl`, and at far, mid and close `data-unpainted` is 0; switching Renderer Canvas → WebGL in
  Settings keeps `data-tilePx` within 0.1.
- [ ] **Step 2:** Build, run on 4197; expect the new checks to FAIL.
- [ ] **Step 3:** Implement; the ground, close-chunk and overlay passes use the GL sink; trade routes draw on 2D.
  On `webglcontextlost` call `preventDefault()` and set `lost`; while lost, the 2D canvas draws the ground with a
  `CanvasSink` (so the map never goes blank); on restore, `reset` textures and atlas.
- [ ] **Step 4:** Run e2e on Chromium and WebKit; expect all PASS; state hash unchanged.
- [ ] **Step 5:** Commit `feat(gl): phase 1, baked ground, close chunks and overlay composited by WebGL2`.

### Task 7: Phase 2 (sprites on GL)

**Files:**
- Modify: `src/rendering/renderer.ts`
- Test: e2e checks in `tests/e2e/run-e2e.mjs`

- [ ] **Step 1: Write the failing e2e checks** (WebGL pref, close zoom): `data-people` > 0 and `data-gl-draw-calls`
  ≤ 40; with Reduce motion on, `data-people` is 0 (Review Focus 5); tapping `data-person-at` still opens a person.
- [ ] **Step 2:** Run; expect the draw-call check to FAIL (sprites still on 2D).
- [ ] **Step 3:** Pass the GL sink to animated, close details, walkers, traffic, agents, armies and monsters; weather,
  fx, marks and screen stay on the 2D ctx.
- [ ] **Step 4:** Run e2e (Chromium, WebKit); expect PASS; state hash unchanged.
- [ ] **Step 5:** Commit `feat(gl): phase 2, sprites as instanced quads (one batch per layer)`.

### Task 8: Pixel diff, context loss and resize

**Files:**
- Create: `benchmarks/gl-diff.mjs`
- Modify: `tests/e2e/run-e2e.mjs`

- [ ] **Step 1: Write `benchmarks/gl-diff.mjs`:** Chromium; `page.clock.install()` and pause; a fixed seed world, game
  paused, Reduce motion on; for each tier (far, mid, close at the e2e's measured zoom) screenshot with Renderer
  Canvas, switch to WebGL (same camera), advance the clock 100 ms, screenshot; count pixels whose max channel
  difference > 8; print per tier and exit 1 if any tier is above 0.5 % of pixels. Write the three diff images to
  `tools/output/gl-diff-<tier>.png`.
- [ ] **Step 2: Add e2e checks:** context loss (`WEBGL_lose_context.loseContext()`, then `restoreContext()`;
  within 1 s `data-unpainted` is 0 and `data-frame-p95` keeps updating); resize (Review Focus 1); a save on WebGL has a
  non-empty thumbnail (Review Focus 4).
- [ ] **Step 3:** Run `node benchmarks/gl-diff.mjs` against 4197; expect each tier ≤ 0.5 %. If a tier fails, fix the
  cause (snapping, premultiplication, draw order); do not raise the threshold.
- [ ] **Step 4:** Run the e2e (Chromium, WebKit); expect PASS.
- [ ] **Step 5:** Commit `test(gl): pixel diff at three tiers, context-loss and resize checks`; save the diff output to
  `docs/data/round11/webgl/gl-diff.txt`.

### Task 9: Frame readout shows p50, p95 and the renderer

**Files:**
- Modify: `src/rendering/frameStats.ts` (`formatFrameReadout`), `src/ui/game/FrameReadout.tsx`
- Test: `tests/rendering/frameStats.test.ts`

- [ ] **Step 1: Write the failing test** (replacing the 2-argument case at `frameStats.test.ts:51`):
  `formatFrameReadout(59.94, 12.34, 21.06, 'webgl')` equals `'59.9 fps · draw p50 12.3 ms, p95 21.1 ms · WebGL'`;
  with `'canvas'` it ends `· Canvas`.
- [ ] **Step 2:** Run; expect FAIL.
- [ ] **Step 3:** Implement; the readout passes `stats.p50()`, `stats.p95()` and the renderer's backend.
- [ ] **Step 4:** Run `npx vitest run tests/rendering/frameStats.test.ts` and the e2e readout check; expect PASS.
- [ ] **Step 5:** Commit `feat(readout): draw p50 and p95 and the renderer name (for real-phone measurement)`.

### Task 10: Measure, gate and document

**Files:**
- Modify: `benchmarks/tier-bench.mjs` (`BENCH_RENDERER=webgl|canvas`, written as the stored pref like `BENCH_QUALITY`),
  `docs/PERFORMANCE.md`, `docs/VALIDATION.md`, `docs/STATUS.md` (item 13), `docs/ARCHITECTURE.md`, `CLAUDE.md`
- Data: `docs/data/round11/webgl/`

- [ ] **Step 1:** Interleaved A/B, 3 rounds each, `node benchmarks/tier-bench.mjs desktop --gpu` with
  `BENCH_RENDERER=canvas` then `webgl`; the same for `phone` (emulated; report only, Auto keeps Canvas there). Save
  raw output in `docs/data/round11/webgl/`.
- [ ] **Step 2:** `npx tsx scripts/state-hash.ts`; expect the hashes recorded before Task 1.
- [ ] **Step 3:** Full gate: tsc, `npx vitest run`, build, e2e and a11y on Chromium and WebKit, `node tools/viewports.mjs`,
  `node benchmarks/gl-diff.mjs`; `node tools/guide-facts.mjs` for the new files.
- [ ] **Step 4:** Write the results with their numbers: desktop mid p95 against 16.7 ms, the emulated phone, and
  "real phone: pending, read with Settings → Show frame rate on the live site".
- [ ] **Step 5:** Commit, push the branch, CI green, then fast-forward `round11`, `main` and the claude branch, and
  check the Pages deploy and live assets.
