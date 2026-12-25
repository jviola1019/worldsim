/**
 * Frame renderer: the frame loop and the public API. The draw code lives in the layers (layers/): back to front, the
 * ground (cached world chunks, or the far-zoom overview), the close layer (32-px chunks) and details, the overlay and trade
 * routes, animated tiles, the walkers, herds and bands, the traffic, agents, armies, monsters and weather, the effects,
 * the sick-town marks, selection, brush and hover hand, then the screen-space aurora, labels and flash.
 *
 * Level of detail: individual sprites only at close zoom; at distance the overview texture and settlement markers
 * summarize the world. Ambient walkers and vehicles are VISUAL representations derived from real state (population,
 * roads, rails, trade routes, airports) — they are not simulated individuals and are documented as such.
 */
import type { Sim } from '../sim/context';
import { Atlas } from './atlas';
import { Camera, TILE } from './camera';
import type { HandPose } from './handPose';
import { TerrainLayer } from './terrainLayer';
import { CloseLayer } from './closeLayer';
import { OverlayLayer } from './overlays';
import { FrameStats, PassTimes } from './frameStats';
import { GroundLayer } from './layers/ground';
import { CloseTierLayer } from './layers/close';
import { BlockPlans } from './cityLayer';
import { OverlayPass } from './layers/overlay';
import { AnimatedLayer } from './layers/animated';
import { ActorsLayer } from './layers/actors';
import { TrafficLayer } from './layers/traffic';
import { FxLayer } from './layers/fx';
import { MarksLayer, type Brush } from './layers/marks';
import { ScreenLayer } from './layers/screen';
import type { View } from './layers/types';
import { CanvasSink } from './layers/sink';
import { unitScaleOf } from './layers/util';
import { nextTier, stepFade, type Tier } from './tiers';
import type { Quality } from './quality';
import type { HandColour } from './art/hand';
import type { GLBackend } from './gl/backend';
import { drawFrameGuarded } from './gl/fallback';
import type { DrawSink } from './layers/sink';

/** The background of both backends (Canvas fills it; WebGL clears the GL canvas to it). */
const BACKGROUND = '#0d1424';

export type { Brush };
export { SCALE as OV_SCALE } from './overlays';

export class Renderer {
  atlas: Atlas;
  cam = new Camera();
  layer!: TerrainLayer;
  /** The close layer's baked chunks (every tile at 32 px, closeLayer.ts). */
  close!: CloseLayer;
  overlay: OverlayLayer;
  ctx: CanvasRenderingContext2D;
  /** The draw surface the sink layers paint through (one per renderer). */
  private sink: CanvasSink;
  /** The WebGL backend for the ground, close chunks and overlay (null: Canvas only). */
  private gl: GLBackend | null;
  dpr = 1;
  time = 0;
  frameMs = 0;
  /** Close-up chunks drawn in the last frame (0 when the close-up is off); read by the e2e test. */
  cityChunksDrawn = 0;
  /** Reduce motion (player setting or OS): no walkers or street traffic; weather, ships, trains and sprites step at most once a second. */
  reduceMotion = false;
  /** The god hand's colour (Settings). */
  handColour: HandColour = 'gold';
  /** Graphics quality of the frame (quality.ts): Auto's guard or the forced High or Low; rendering only. */
  quality: Quality = 'high';
  /** Frame times of the last 600 frames; the readout and the data-frame-* hooks read it. */
  stats = new FrameStats();
  /** What draws the frame now: WebGL only while the GL context exists and is not lost (a lost context paints on 2D). */
  get backend(): 'webgl' | 'canvas' { return this.gl && !this.gl.lost ? 'webgl' : 'canvas'; }
  /** Work time per render pass (the data-pass-ms hook, tier-bench's breakdown). */
  private passes = new PassTimes();
  private statsPublishedAt = -Infinity;
  private dataShown: Record<string, string> = {};
  /** Test hooks on the canvas, written only when they change (no DOM churn each frame). */
  private setData(key: string, value: string): void {
    if (this.dataShown[key] === value) return;
    this.dataShown[key] = value;
    this.canvas.dataset[key] = value;
  }
  /** The renderer's test-hook writer, handed to the layers. */
  private set = (key: string, value: string) => this.setData(key, value);
  /** The composed street plans of the city tiles, shared by the walkers and the traffic. */
  private plans = new BlockPlans();
  /** The unit scale of the last frame (personAt reads it). */
  private unitScale = 1;
  /** The zoom tier (with hysteresis, tiers.ts) and the close-up cross-fade (timed, tiers.ts stepFade). */
  private tier: Tier = 'far';
  private closeAlpha = 0;
  private ground!: GroundLayer;
  private closeTier!: CloseTierLayer;
  private overlayPass: OverlayPass;
  private animated: AnimatedLayer;
  private actors: ActorsLayer;
  private traffic: TrafficLayer;
  private fx: FxLayer;
  private marks: MarksLayer;
  private screen: ScreenLayer;

  constructor(public canvas: HTMLCanvasElement, public sim: Sim, atlas?: Atlas, opts?: { gl?: GLBackend | null }) {
    this.atlas = atlas ?? new Atlas();
    // with WebGL the GL canvas sits under this one, so this one is transparent where nothing is drawn
    this.gl = opts?.gl ?? null;
    this.ctx = canvas.getContext('2d', { alpha: !!this.gl })!;
    // the hook names the selected backend (set once); `backend` is what draws the frame now (a lost context paints on 2D)
    this.setData('renderer', this.gl ? 'webgl' : 'canvas');
    this.sink = new CanvasSink(this.ctx, this.atlas);
    this.overlay = new OverlayLayer(sim);
    this.overlayPass = new OverlayPass(sim, this.overlay);
    this.animated = new AnimatedLayer(sim, this.atlas);
    this.actors = new ActorsLayer(sim, this.atlas, this.plans, this.set);
    this.traffic = new TrafficLayer(sim, this.atlas, this.plans);
    this.fx = new FxLayer(sim, this.atlas, this.set);
    this.marks = new MarksLayer(sim, this.atlas, this.set);
    this.screen = new ScreenLayer(sim, this.atlas, this.fx, this.set);
    this.bindTerrain(sim);
  }

  /** The map layers, rebuilt for each sim (their caches belong to the sim's map). */
  private bindTerrain(sim: Sim): void {
    this.layer = new TerrainLayer(sim, this.atlas);
    this.close = new CloseLayer(sim, this.atlas, (i) => this.layer.spriteIdFor(i));
    this.ground = new GroundLayer(sim, this.atlas, this.layer, this.close);
    this.closeTier = new CloseTierLayer(sim, this.atlas, this.close, this.set);
  }

  setSim(sim: Sim): void {
    this.sim = sim;
    this.bindTerrain(sim);
    const mode = this.overlay.mode;
    this.overlay = new OverlayLayer(sim);
    this.overlay.mode = mode;
    this.overlayPass.setSim(sim, this.overlay);
    this.animated.setSim(sim);
    this.actors.setSim(sim);
    this.traffic.setSim(sim);
    this.fx.setSim(sim);
    this.marks.setSim(sim);
    this.screen.setSim(sim);
  }

  resize(cssW: number, cssH: number, dpr: number): void {
    this.dpr = dpr;
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.cam.resize(cssW, cssH);
  }

  frame(dt: number): void {
    this.time += dt;
    // a GL frame that throws is drawn again on Canvas, and the backend is dropped (fallback.ts); a lost context paints on 2D
    if (this.gl && !this.gl.lost) this.gl = drawFrameGuarded(this.gl, (g) => this.drawFrame(dt, g));
    else this.drawFrame(dt, null);
  }

  private drawFrame(dt: number, gl: GLBackend | null): void {
    const t0 = performance.now();
    const { ctx, cam, sink } = this;
    const m = this.sim.w.map;
    cam.clamp(m.w, m.h);
    this.atlas.trimPeople();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    // WebGL draws the background itself; a lost context leaves the GL canvas blank, so the 2D canvas paints it instead
    if (gl) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    else {
      ctx.fillStyle = BACKGROUND;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    const z = cam.zoom * this.dpr;
    // world transform: world px -> device px
    const tx = -cam.x * z + (cam.viewW * this.dpr) / 2, ty = -cam.y * z + (cam.viewH * this.dpr) / 2;
    ctx.setTransform(z, 0, 0, z, tx, ty);
    // the GL layers (ground, close chunks, overlay, sprites) paint through this sink: GLSink with WebGL, the 2D CanvasSink
    // otherwise (Canvas, or a lost context, so nothing disappears). Weather, fx, marks and screen stay on the 2D ctx.
    const main: DrawSink = gl ? gl.beginFrame(this.canvas.width, this.canvas.height, BACKGROUND, { z, tx, ty }) : sink;
    this.layer.syncDirty((k) => {
      // a player or disaster change (chunkUrgent) skips Low's rebake wait; the flag is consumed here, as chunkDirty is
      const urgent = this.sim.chunkUrgent[k] === 1;
      this.sim.chunkUrgent[k] = 0;
      this.close.markMapChunk(k, urgent);
      this.overlay.markZone(k);
    });
    const tilePx = cam.zoom * TILE;
    this.tier = nextTier(this.tier, tilePx);
    this.closeAlpha = stepFade(this.closeAlpha, this.tier === 'close' ? 1 : 0, dt * 1000, this.reduceMotion);
    const view: View = { cam, tilePx, tier: this.tier, closeAlpha: this.closeAlpha, vis: cam.visibleTiles(m.w, m.h), dt, t: this.time, reduceMotion: this.reduceMotion, quality: this.quality, dpr: this.dpr, handColour: this.handColour };
    this.close.budget = this.quality === 'low' ? 1 : 2; // Low bakes one close chunk a frame
    this.setData('quality', this.quality);
    const far = view.tier === 'far';
    const closeUp = view.tier === 'close';
    this.unitScale = unitScaleOf(view);
    this.actors.peopleHits = []; // only what this frame draws can be tapped
    this.setData('unpainted', String(this.pass('ground', () => this.ground.draw(main, view))));
    this.pass('closeTier.draw', () => this.closeTier.draw(main, view));
    this.cityChunksDrawn = this.closeTier.drawn;
    this.setData('cityChunks', String(this.cityChunksDrawn));
    // the zoom the frame was drawn at (screen px per tile): the e2e test zooms to a measured threshold, not a guess
    this.setData('tilePx', tilePx.toFixed(1));
    // the camera centre (world px): the e2e centring waits until it stops moving (tests/e2e/run-e2e.mjs untilCameraSettles)
    this.setData('camera', `${cam.x.toFixed(1)},${cam.y.toFixed(1)}`);
    this.setData('tier', view.tier);
    this.setData('overviewRepaints', String(this.layer.overviewRepaints));
    this.setData('overlayRepaints', String(this.overlay.repaints));
    this.pass('overlay', () => this.overlayPass.draw(main, ctx, view));
    // the sprite layers' draw calls are counted from an empty batch (the overlay's quads are issued first)
    if (gl) gl.flush();
    const spriteBase = gl ? gl.issuedDraws : 0;
    if (!far) {
      this.pass('animated', () => this.animated.draw(main, view));
      if (closeUp) this.pass('closeTier.drawDetails', () => this.closeTier.drawDetails(main, view));
      this.pass('walkers', () => this.actors.drawWalkers(main, view));
      this.pass('traffic', () => this.traffic.draw(main, view));
      this.pass('agents', () => this.actors.drawAgents(main, view));
      this.pass('armies', () => this.actors.drawArmies(main, view));
      this.pass('monsters', () => this.actors.drawMonsters(main, view));
    } else {
      this.pass('armies', () => this.actors.drawArmies(main, view));
    }
    if (gl) {
      // draw calls issued by the sprite layers this frame (animated, details, walkers, traffic, agents, armies, monsters)
      const spriteDraws = gl.issuedDraws - spriteBase;
      // the aurora is the last GL pass: its sky wash and additive curtains (screen layer), drawn in screen px
      this.screen.drawAuroraGL(gl.screenSink(this.dpr), gl, view);
      gl.endFrame();
      this.setData('glDrawCalls', String(gl.drawCalls));
      this.setData('glSpriteDraws', String(spriteDraws));
    }
    if (!far) this.pass('weather', () => this.traffic.drawWeather(ctx, view));
    this.pass('fx', () => this.fx.draw(ctx, view));
    this.pass('marks', () => this.marks.draw(ctx, view));
    // labels and the flash are in screen space
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.screen.glAurora = !!gl;
    this.pass('screen', () => this.screen.draw(ctx, view));
    this.frameMs = performance.now() - t0;
    this.stats.push(this.frameMs);
    this.passes.commitFrame(this.frameMs);
    if (t0 - this.statsPublishedAt >= 1000) {
      this.statsPublishedAt = t0;
      this.setData('frameP50', this.stats.p50().toFixed(1));
      this.setData('frameP95', this.stats.p95().toFixed(1));
      this.setData('frameMax', this.stats.max().toFixed(1));
      this.setData('fps', this.stats.fps().toFixed(1));
      this.setData('passMs', JSON.stringify(this.passMs()));
    }
  }

  /** Work time of each render pass (PassTimes), p95 in ms to one decimal: the data-pass-ms hook. */
  private passMs(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [name, ms] of Object.entries(this.passes.p95s())) out[name] = Number(ms.toFixed(1));
    return out;
  }

  /** Runs one render pass and times it (work time, not the rAF interval). */
  private pass<T>(name: string, fn: () => T): T {
    this.passes.begin(name);
    const r = fn();
    this.passes.end(name);
    return r;
  }

  /** The real person drawn under a screen point (CSS px), if any: tapping a person opens them. */
  personAt(sx: number, sy: number): number | null {
    return this.actors.personAt(this.cam, this.unitScale, sx, sy);
  }

  /** Thumbnail data URL of the world overview (for save slots). */
  thumbnail(size = 96): string {
    this.layer.updateOverview();
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.layer.overview, 0, 0, size, size);
    this.overlay.update(true);
    ctx.globalAlpha = 0.6;
    ctx.drawImage(this.overlay.canvas, 0, 0, size, size);
    return c.toDataURL('image/png');
  }

  // The game's marks and settings live in the layers; these accessors keep the public fields the game writes.
  get showLabels(): boolean { return this.screen.showLabels; }
  set showLabels(v: boolean) { this.screen.showLabels = v; }
  /** CSS px of the view hidden under the top HUD (set by the game); the aurora hangs just below it. */
  get topInset(): number { return this.screen.topInset; }
  set topInset(v: number) { this.screen.topInset = v; }
  /** A ring the game flashes on a place: the ring fades over its time. */
  get highlight() { return this.marks.highlight; }
  set highlight(v: { x: number; y: number; t: number } | null) { this.marks.highlight = v; }
  get selection() { return this.marks.selection; }
  set selection(v: { kind: string; id: number } | null) { this.marks.selection = v; }
  get brush(): Brush { return this.marks.brush; }
  set brush(v: Brush) { this.marks.brush = v; }
  get hand() { return this.marks.hand; }
  set hand(v: { x: number; y: number; visible: boolean; label: string; pose: HandPose; ring: number }) { this.marks.hand = v; }
  /** Starts the hover hand's finger press (seconds): a tap with a tap tool. */
  set handPress(v: number) { this.marks.press = v; }
}
