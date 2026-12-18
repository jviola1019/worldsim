/**
 * Round 11 WebGL step 1: the draw surface the layers paint through. CanvasSink is the Canvas2D implementation and must
 * keep the output of the direct calls it replaces; a GL sink can implement the same surface later.
 */
import type { Atlas } from '../atlas';
import type { EraGroup } from '../art/eraTheme';

export interface DrawSink {
  /** atlas.draw semantics: anchor at (x, y) world px; scale is about the anchor (scale 1 is the rounded direct path). */
  sprite(id: string, x: number, y: number, frame?: number, team?: string, flip?: boolean, muted?: boolean, scale?: number, group?: EraGroup): void;
  /** The old drawScaled: translate(x, y), scale(k, k), then the sprite at the origin. Exact for every k, including 1. */
  spriteScaled(id: string, x: number, y: number, frame: number, team: string | undefined, flip: boolean, k: number): void;
  /** drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh) of a baked canvas. */
  image(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  rect(x: number, y: number, w: number, h: number, color: string): void;
  /** Global alpha for the calls that follow (0..1). */
  alpha: number;
}

export class CanvasSink implements DrawSink {
  constructor(private ctx: CanvasRenderingContext2D, private atlas: Atlas) {}

  sprite(id: string, x: number, y: number, frame?: number, team?: string, flip?: boolean, muted?: boolean, scale?: number, group?: EraGroup): void {
    this.atlas.draw(this.ctx, id, x, y, frame, team, flip, muted, scale, group);
  }

  spriteScaled(id: string, x: number, y: number, frame: number, team: string | undefined, flip: boolean, k: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    this.atlas.draw(ctx, id, 0, 0, frame, team, flip);
    ctx.restore();
  }

  image(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void {
    this.ctx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, w, h);
  }

  get alpha(): number {
    return this.ctx.globalAlpha;
  }

  set alpha(v: number) {
    this.ctx.globalAlpha = v;
  }
}
