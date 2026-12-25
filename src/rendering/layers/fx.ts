/**
 * Round 11 Foundations, the renderer split: the simulation's effects (blasts, fires, weather bodies, the placing hand,
 * rings and the sickness pall). Moved from renderer.ts unchanged. The aurora, the tall-effect covers and the screen
 * flash are state the effects set for the screen layer to draw (screen.ts).
 */
import type { Sim, VisualFx, FxSpec } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { fxFrame, stillKind, pallShowsSymbol, LOOP_FPS } from '../fxMotion';
import { fxLayout, fxShadow, fillsRing, spreadOffset, TALL_FX, type Rect } from '../fxLayout';
import { grabPhase, GRAB_STILL, handAnchorX, handAnchorY } from '../handPose';
import type { DataSink, Layer, View } from './types';
import { handScaleOf, sickScaleOf, unitScaleOf } from './util';

export class FxLayer implements Layer {
  /** The aurora playing this frame (its progress), set by draw. */
  aurora: { p: number } | null = null;
  /** Bodies of tall effects drawn this frame (world px): the name labels they cover fade (screen.ts). */
  covers: Rect[] = [];
  /** The screen tint: seconds left, and its colour name (white, red, green, sick). */
  flashT = 0;
  flashColor = '';
  private lastFlash = -99;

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
    const drawn = new Map<string, number[]>(); // anchors already drawn this frame, per kind (duplicates spread apart)
    for (let k = fx.length - 1; k >= 0; k--) {
      const f = fx[k];
      if (reduce && f.then) collapseSequence(f); // Reduce motion: the sequence shows one still (its characteristic step)
      if (reduce && f.kind === 'fx.grab' && f.t > GRAB_STILL) f.t = f.dur = GRAB_STILL; // a grab under Reduce motion is held still for 0.5 s
      const fresh = f.t >= f.dur;
      f.t -= view.dt;
      if (f.t <= 0) {
        fx.splice(k, 1);
        if (f.then) fx.push(followUp(f, f.then)); // meteor, then explosion, then smoke
        continue;
      }
      // a brief screen tint for the biggest concepts: never under Reduce motion, at most every 2 s
      if (f.flash && fresh && !reduce && view.t - this.lastFlash >= 2) {
        this.lastFlash = view.t;
        this.flashT = 0.4;
        this.flashColor = f.flash;
      }
      const progress = 1 - f.t / f.dur;
      if (f.kind === 'fx.aurora') {
        // drawn across the top of the view after the map (screen.drawAurora); one band however many storms
        if (!this.aurora || progress < this.aurora.p) this.aurora = { p: progress };
        kinds.add(f.kind);
        continue;
      }
      if (f.x < 0) continue; // placeless: flash only
      const spr = atlas.get(f.kind);
      if (f.kind === 'fx.hand') {
        motion += this.drawHand(ctx, view, f.x, f.y, progress, f.sprite) + ';';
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
        const rgb = f.kind === 'fx.nuke' ? '255,255,255' : f.kind === 'fx.pall' ? '196,208,150' : '248,232,137'; // sickness: a pale green-grey ring, not gold
        const faint = fillsRing(f.kind) ? 0.4 : 1; // the body fills the area: the ring only marks its edge
        ctx.strokeStyle = `rgba(${rgb},${faint * (reduce ? 0.6 : (f.kind === 'fx.nuke' ? 0.85 : 0.8) * (1 - progress))})`;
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
      const sh = fxShadow(f.kind, p.scale, spr.w, spr.h);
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
      if (TALL_FX.has(f.kind)) this.covers.push({ x0: x - spr.ax * k, y0: y - spr.ay * k, x1: x + (spr.w - spr.ax) * k, y1: y + (spr.h - spr.ay) * k });
    }
    ctx.restore();
    if (pall && pallShowsSymbol(this.sim.w.settlements.values(), f.x, f.y)) atlas.draw(ctx, 'fx.sick', f.x * TILE + 4, f.y * TILE - 1, 0, undefined, false, false, sickScaleOf(view));
  }

  /**
   * Round 10 addendum: the placing hand. Feedback only: the people or animals already exist on the tap. Timeline
   * (progress p): the closed hand descends with an ease-out (0-0.35); it opens and three copies of the placed sprite
   * fall with an ease-in (0.35-0.6) and land in a puff of dust (0.6-0.85); the hand lifts and fades (0.65-1). Under
   * Reduce motion: one still, the open hand above the landed sprites. Returns a motion signature for tests.
   */
  private drawHand(ctx: CanvasRenderingContext2D, view: View, tx: number, ty: number, p: number, sprite?: string): string {
    const { atlas } = this;
    const k = handScaleOf(view), u = unitScaleOf(view); // the hand's scale, and that of what it drops
    const gx = tx * TILE + 4;
    const gy = ty * TILE + 6;
    const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
    const id = sprite && atlas.has(sprite) ? sprite : undefined;
    const copies = (dy: number, alpha: number) => {
      if (!id || alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const dx of [-4, 0, 4]) atlas.draw(ctx, id, gx + dx * u, gy + dy * k + (dx === 0 ? 1 : 0) * u, 0, undefined, dx < 0, false, u);
      ctx.restore();
    };
    if (view.reduceMotion) {
      copies(0, 1);
      atlas.draw(ctx, 'fx.hand', gx, gy - 10 * k, 1, undefined, false, false, k);
      return 'hand-still';
    }
    const handY = p < 0.35 ? lerp(-28, -10, 1 - (1 - p / 0.35) ** 2) : p < 0.65 ? -10 : lerp(-10, -30, ((p - 0.65) / 0.35) ** 2);
    // closed while it descends, the three opening frames as it opens, then the open hand as it lifts
    const [pose, frame]: [string, number] = p < 0.35 ? ['fx.hand.carry', 0] : p < 0.65 ? ['fx.hand.opening', Math.min(2, Math.floor(((p - 0.35) / 0.3) * 3))] : ['fx.hand.open', 0];
    if (p >= 0.35) copies(lerp(-9, 0, ((p - 0.35) / 0.25) ** 2), p > 0.85 ? 1 - (p - 0.85) / 0.15 : 1);
    if (p >= 0.6 && p < 0.85) {
      const dust = atlas.get('fx.dust');
      const df = dust ? Math.min(dust.frames - 1, Math.floor(((p - 0.6) / 0.25) * dust.frames)) : 0;
      atlas.draw(ctx, 'fx.dust', gx, gy + 1, df, undefined, false, false, u);
    }
    ctx.save();
    ctx.globalAlpha = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;
    atlas.draw(ctx, pose, gx, gy + handY * k, frame, undefined, false, false, k);
    ctx.restore();
    const stage = p < 0.35 ? 0 : p < 0.65 ? 1 + frame : 4; // carry, the three opening frames, then open
    return `hand${stage}y${Math.round(handY)}`;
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
    atlas.draw(ctx, g.sprite, handAnchorX(tx), handAnchorY('open', ty, k, 0.6) + g.dy * k, g.frame, undefined, false, false, k);
    ctx.restore();
    return view.reduceMotion ? 'grab-still' : `grab${g.stage}y${Math.round(g.dy)}`;
  }
}

/** The follow-up effect of a sequence, at the same place. */
function followUp(f: VisualFx, spec: FxSpec): VisualFx {
  const ring = spec.area ? Math.max(1, spec.radius ?? f.data ?? f.ring ?? 0) : undefined;
  return { kind: spec.kind, x: f.x, y: f.y, t: spec.dur, dur: spec.dur, data: f.data, ring, then: spec.then, flash: spec.flash };
}

/**
 * Reduce motion: a sequence becomes one still, shown for the whole sequence's duration: its characteristic step
 * (the eruption, the airburst) when it names one, else its last effect (stillKind).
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
