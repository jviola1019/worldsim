/**
 * Round 11 WebGL phase 1 (Task 6): the DrawSink the GL layers paint through (the ground, the close chunks, the overlay).
 * It mirrors CanvasSink's two rounding rules: sprite() rounds the anchor to whole px at scale 1 (atlas.draw), and
 * spriteScaled() does not (the old drawScaled). Every quad is snapped to whole device px (snapRect), so neighbouring
 * chunks meet with no seam.
 */
import type { DrawSink } from '../layers/sink';
import type { EraGroup } from '../art/eraTheme';
import type { GLBackend } from './backend';
import type { GLSpriteAtlas } from './spriteAtlas';
import { snapRect, snapUV, type DeviceTransform } from './quads';

/** Premultiplied-ready rgba (0..1, not premultiplied) of a CSS colour, resolved once per string by a 1x1 canvas. */
const colours = new Map<string, [number, number, number, number]>();
let probe: CanvasRenderingContext2D | null = null;
function colourOf(css: string): [number, number, number, number] {
  let c = colours.get(css);
  if (!c) {
    probe ??= document.createElement('canvas').getContext('2d')!;
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = css;
    probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    c = [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
    colours.set(css, c);
  }
  return c;
}

export class GLSink implements DrawSink {
  private a = 1;

  constructor(private b: GLBackend, private atlas: GLSpriteAtlas, private t: DeviceTransform) {}

  sprite(id: string, x: number, y: number, frame = 0, team?: string, flip = false, muted = false, scale = 1, group?: EraGroup): void {
    // atlas.draw rounds the anchor at scale 1; a scaled sprite keeps its exact anchor (its translate is not rounded)
    if (scale === 1) this.drawSprite(id, Math.round(x), Math.round(y), frame, team, flip, muted, 1, group);
    else this.drawSprite(id, x, y, frame, team, flip, muted, scale, group);
  }

  spriteScaled(id: string, x: number, y: number, frame: number, team: string | undefined, flip: boolean, k: number): void {
    this.drawSprite(id, x, y, frame, team, flip, false, k);
  }

  image(src: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void {
    const tex = this.b.textureOf(src);
    const uv = [sx / src.width, sy / src.height, (sx + sw) / src.width, (sy + sh) / src.height];
    this.b.quad(tex, snapRect(this.t, dx, dy, dw, dh), snapUV(this.t, dx, dy, dw, dh, uv), this.tint());
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    const [r, g, b, al] = colourOf(color);
    const a = this.a * al;
    this.b.quad(this.atlas.white.tex, snapRect(this.t, x, y, w, h), this.atlas.white.uv, [r * a, g * a, b * a, a]);
  }

  get alpha(): number {
    return this.a;
  }

  set alpha(v: number) {
    this.a = v;
  }

  /** The premultiplied tint for the current global alpha (textures are premultiplied, so every channel scales). */
  private tint(): number[] {
    const a = this.a;
    return [a, a, a, a];
  }

  /** One sprite frame at its anchor (x, y), k times its size; a flipped sprite reads its source right to left. */
  private drawSprite(id: string, x: number, y: number, frame: number, team: string | undefined, flip: boolean, muted: boolean, k: number, group?: EraGroup): void {
    const s = this.atlas.frameOf(id, frame, team, muted, group);
    if (!s) return;
    const left = flip ? x + k * (s.ax - s.w) : x - k * s.ax;
    const top = y - k * s.ay;
    const [u0, v0, u1, v1] = s.uv;
    // quads.ts: u0 > u1 is a horizontal flip
    const uv = flip ? [u1, v0, u0, v1] : [u0, v0, u1, v1];
    this.b.quad(s.tex, snapRect(this.t, left, top, s.w * k, s.h * k), snapUV(this.t, left, top, s.w * k, s.h * k, uv), this.tint());
  }
}
