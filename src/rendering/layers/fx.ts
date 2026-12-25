/**
 * Round 11 Foundations, the renderer split: the simulation's effects (blasts, fires, weather bodies, the placing hand,
 * rings and the sickness pall). Moved from renderer.ts unchanged. The aurora, the tall-effect covers and the screen
 * flash are state the effects set for the screen layer to draw (screen.ts).
 */
import type { Sim, VisualFx, FxSpec } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { fxFrame, stillKind, pallShowsSymbol, LOOP_FPS } from '../fxMotion';
import { fxLayout, fxShadow, fillsRing, spreadOffset, type Rect } from '../fxLayout';
import { breathAt, DROP, dropPhase, grabPhase, GRAB_STILL, handAnchorX, handAnchorY } from '../handPose';
import { OPENING, handSpriteId } from '../art/hand';
import { FRAME } from '../art/people';
import { DISASTER_ART } from '../disasters/art';
import { DisasterStage, isPainted } from '../disasters/stage';
import type { DataSink, Layer, View } from './types';
import { handScaleOf, personScaleOf, sickScaleOf } from './util';

export class FxLayer implements Layer {
  /** The aurora playing this frame (its progress), set by draw. */
  aurora: { p: number } | null = null;
  /** Bodies of tall effects drawn this frame (world px): the name labels they cover fade (screen.ts). */
  covers: Rect[] = [];
  /** The screen tint: seconds left, and its colour name (white, red, green, sick). */
  flashT = 0;
  flashColor = '';
  private lastFlash = -99;
  private stage = new DisasterStage();

  constructor(public sim: Sim, public atlas: Atlas, private set: DataSink) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    const { atlas } = this;
    const fx = this.sim.fx;
    const kinds = new Set<string>();
    let motion = ''; // what each effect looks like this frame (ring size, sprite frame): a test hook for movement
    const reduce = view.reduceMotion;
    this.aurora = null;
    this.covers = [];
    this.stage.prepare(this.sim.w.map, fx, view); // the painted disasters: a few pictures a frame
    const drawn = new Map<string, number[]>(); // anchors already drawn this frame, per kind (duplicates spread apart)
    for (let k = fx.length - 1; k >= 0; k--) {
      const f = fx[k];
      if (reduce && f.then) collapseSequence(f); // Reduce motion: the sequence shows one still (its characteristic step)
      if (reduce && f.kind === 'fx.grab' && f.t > GRAB_STILL) f.t = f.dur = GRAB_STILL; // a grab under Reduce motion is held still for 0.5 s
      const before = 1 - f.t / f.dur;
      f.t -= view.dt;
      if (f.t <= 0) {
        fx.splice(k, 1);
        if (f.then) fx.push(followUp(f, f.then)); // an explosion, then smoke
        continue;
      }
      // a brief screen tint for the biggest concepts: never under Reduce motion, at most every 2 s
      const progress = 1 - f.t / f.dur, hit = DISASTER_ART[f.kind]?.hit ?? 0;
      if (f.flash && before <= hit && progress > hit && !reduce && view.t - this.lastFlash >= 2) {
        this.lastFlash = view.t;
        this.flashT = 0.4;
        this.flashColor = f.flash;
      }
      if (f.kind === 'fx.aurora') {
        // drawn across the top of the view after the map (screen.drawAurora); one band however many storms
        if (!this.aurora || progress < this.aurora.p) this.aurora = { p: progress };
        kinds.add(f.kind);
        continue;
      }
      if (f.x < 0) continue; // placeless: flash only
      if (isPainted(f.kind)) {
        const over = this.stage.draw(ctx, f);
        if (over) this.covers.push(over);
        motion += `p${this.stage.pictureOf(f)};`;
        kinds.add(f.kind);
        continue;
      }
      const spr = atlas.get(f.kind);
      if (f.kind === 'fx.hand') {
        motion += this.drawHand(ctx, view, f, progress) + ';';
        kinds.add(f.kind);
        continue;
      }
      if (f.kind === 'fx.grab') {
        motion += this.drawGrab(ctx, view, f.x, f.y, progress) + ';';
        kinds.add(f.kind);
        continue;
      }
      if (f.ring) {
        // area ring: grows to the concept's radius and fades; a still ring under Reduce motion
        const grow = reduce ? 1 : 0.35 + 0.65 * progress;
        const rgb = f.kind === 'fx.pall' ? '196,208,150' : '248,232,137'; // sickness: a pale green-grey ring, not gold
        const faint = fillsRing(f.kind) ? 0.4 : 1; // the body fills the area: the ring only marks its edge
        ctx.strokeStyle = `rgba(${rgb},${faint * (reduce ? 0.6 : 0.8 * (1 - progress))})`;
        ctx.lineWidth = 2 / view.cam.zoom;
        ctx.beginPath();
        ctx.arc(f.x * TILE + 4, f.y * TILE + 4, f.ring * TILE * grow, 0, Math.PI * 2);
        ctx.stroke();
        motion += `r${Math.round(f.ring * TILE * grow * 4)}`;
      }
      // weather and sickness loop, blasts play once; one still frame under Reduce motion (fxMotion.ts)
      const frame = spr ? fxFrame(f.kind, spr.frames, progress, view.t, reduce) : 0;
      // several of one effect in one place spread apart instead of stacking into a blob
      const seen = drawn.get(f.kind) ?? [];
      let n = 0;
      for (let j = 0; j < seen.length; j += 2) if ((seen[j] - f.x) ** 2 + (seen[j + 1] - f.y) ** 2 <= 2.25) n++;
      seen.push(f.x, f.y);
      drawn.set(f.kind, seen);
      const [ox, oy] = spreadOffset(n);
      this.drawBody(ctx, view, f, frame, ox, oy);
      kinds.add(f.kind);
      motion += `f${frame};`;
    }
    this.set('fx', [...kinds].sort().join(' '));
    this.set('fxMotion', motion);
  }

  /**
   * Fix round 1 (owner: full size, depth): an effect's body. It fills its ring with a whole-number scale or tiled
   * copies (fxLayout); things in the air first cast a soft shadow down-right on the ground (fxShadow). The sickness
   * pall is a see-through haze, topped by the sickbed only where the town does not already carry the sick-town
   * marker. Copies of a looping effect are out of step; under Reduce motion every copy shows the still frame.
   */
  private drawBody(ctx: CanvasRenderingContext2D, view: View, f: VisualFx, frame: number, ox: number, oy: number): void {
    const { atlas } = this;
    const spr = atlas.get(f.kind);
    if (!spr) return;
    const places = fxLayout(f.kind, fillsRing(f.kind) ? f.ring ?? f.data ?? 0 : 0, spr.w, spr.h);
    const x0 = f.x * TILE + 4 + ox, y0 = f.y * TILE + 6 + oy;
    for (const p of places) {
      const sh = fxShadow(f.kind, p.scale, spr.w);
      if (!sh) break;
      ctx.save();
      ctx.globalAlpha = sh.alpha;
      ctx.fillStyle = '#120d17';
      ctx.beginPath();
      ctx.ellipse(x0 + p.dx + sh.dx, y0 + p.dy + sh.dy, sh.rx, sh.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const offset = !view.reduceMotion && !!LOOP_FPS[f.kind];
    const pall = f.kind === 'fx.pall';
    ctx.save();
    if (pall) ctx.globalAlpha = 0.55;
    for (const p of places) {
      const x = x0 + p.dx, y = y0 + p.dy, k = p.scale;
      atlas.draw(ctx, f.kind, x, y, frame + (offset ? p.frame : 0), undefined, !!p.flip, false, k);
    }
    ctx.restore();
    if (pall && pallShowsSymbol(this.sim.w.settlements.values(), f.x, f.y)) atlas.draw(ctx, 'fx.sick', f.x * TILE + 4, f.y * TILE - 1, 0, undefined, false, false, sickScaleOf(view));
  }

  /**
   * The placing hand. Feedback only: the people or animals already exist on the tap, and the actors layer draws them falling
   * (dropPhase). The closed hand comes down, opens finger by finger, waits with moving fingers and lifts off. Somebody who
   * joined a big city (a number there, not a figure) falls here as the carried sprite. Reduce motion: one still, the open hand.
   * Returns a motion signature for tests.
   */
  private drawHand(ctx: CanvasRenderingContext2D, view: View, f: VisualFx, p: number): string {
    const { atlas } = this;
    const k = handScaleOf(view), x = handAnchorX(f.x), y = handAnchorY('open', f.y, k, 0.6);
    const put = (pose: string, frame: number, dy = 0) => atlas.draw(ctx, handSpriteId(pose, view.handColour), x, y + dy * k, frame, undefined, false, false, k);
    if (view.reduceMotion) {
      put('open', 0);
      return 'hand-still';
    }
    const lone = f.sprite?.startsWith('p.') && f.placed && f.placed.person[1] < f.placed.person[0] ? dropPhase(p, 0, 1) : null;
    if (lone && lone.fall >= 0) atlas.draw(ctx, f.sprite!, x, y + (f.y * TILE + 6 - y) * Math.min(1, lone.fall) ** 2, lone.fall < 1 ? FRAME.fall : FRAME.land, undefined, false, false, personScaleOf(view));
    const opened = Math.floor(((p - DROP.down) / (DROP.open - DROP.down)) * OPENING);
    const dy = p < DROP.down ? -26 * (1 - p / DROP.down) ** 2 : p < DROP.lift ? 0 : -30 * ((p - DROP.lift) / (1 - DROP.lift)) ** 2;
    ctx.save();
    ctx.globalAlpha = p < DROP.lift ? 1 : Math.max(0, 1 - (p - DROP.lift) / (1 - DROP.lift));
    if (opened < 0) put('carry', 0, dy);
    else if (opened < OPENING) put('opening', opened, dy);
    else put('open', breathAt(view.t, false), dy);
    ctx.restore();
    return `hand${opened < 0 ? 0 : 1 + Math.min(opened, OPENING)}y${Math.round(dy)}`; // closed, the opening frames, then open
  }

  /**
   * God hand task 3: the grab on select. The fist closes onto the selected entity's top edge (grabPhase), then lifts and
   * fades. Anchored with the hover's own rule (handAnchorX/Y, open pose), so no drawn cell covers the tile centre.
   * Returns a motion signature for tests.
   */
  private drawGrab(ctx: CanvasRenderingContext2D, view: View, tx: number, ty: number, p: number): string {
    const { atlas } = this;
    const k = handScaleOf(view);
    const g = grabPhase(p, view.reduceMotion);
    ctx.save();
    ctx.globalAlpha = g.alpha;
    atlas.draw(ctx, handSpriteId(g.pose, view.handColour), handAnchorX(tx), handAnchorY('open', ty, k, 0.6) + g.dy * k, g.frame, undefined, false, false, k);
    ctx.restore();
    return view.reduceMotion ? 'grab-still' : `grab${g.stage}y${Math.round(g.dy)}`;
  }
}

/** The follow-up effect of a sequence, at the same place. */
function followUp(f: VisualFx, spec: FxSpec): VisualFx {
  const ring = spec.area ? Math.max(1, spec.radius ?? f.data ?? f.ring ?? 0) : undefined;
  return { kind: spec.kind, x: f.x, y: f.y, t: spec.dur, dur: spec.dur, data: f.data, ring, then: spec.then, flash: spec.flash, label: spec.label };
}

/**
 * Reduce motion: a sequence becomes one still, shown for the whole sequence's duration: its characteristic step
 * when it names one, else its last effect (stillKind).
 */
function collapseSequence(f: VisualFx): void {
  const kind = stillKind(f);
  let spec = f.then!;
  let total = f.t;
  let ring = f.ring ?? 0;
  for (;;) {
    total += spec.dur;
    if (spec.area) ring = Math.max(ring, spec.radius ?? f.data ?? 1);
    if (!spec.then) break;
    spec = spec.then;
  }
  f.kind = kind;
  f.t = f.dur = total;
  f.ring = ring || undefined;
  f.then = undefined;
}
