/**
 * GL textures for the baked canvases (chunks, overview, overlays), and the shelf packer the sprite atlas uses.
 * Every texture: premultiplied upload, no flip (v = 0 at the canvas's top row), NEAREST, clamped, no mipmaps.
 * GLTextures is the only consumer of takeDirty (single-consumer: taking clears the marks).
 */
import { takeDirty, versionOf, type DirtyRect } from './canvasVersion';

/** A texture unused for more than this many frames is deleted (the canvas stays the source of truth). */
export const EVICT_AFTER = 300;
/** Packing pads every rect by this many px on its right and bottom, so neighbours never touch. */
const PAD = 1;

export interface PackRect { w: number; h: number }

/**
 * Shelf packer: rects go left to right on a shelf; a rect that does not fit the row opens a new shelf below it, and a
 * rect that does not fit the page opens a new page. Pure; GLSpriteAtlas uses it incrementally.
 */
export class ShelfPacker {
  /** Pages opened so far (page 0 exists from the start). */
  page = 0;
  private x = 0;
  private y = 0;
  private rowH = 0;

  constructor(readonly size: number) {}

  place(w: number, h: number): { page: number; x: number; y: number } {
    const pw = w + PAD, ph = h + PAD;
    if (pw > this.size || ph > this.size) throw new Error(`rect ${w}x${h} is larger than the ${this.size} px page`);
    if (this.x + pw > this.size) {
      this.x = 0;
      this.y += this.rowH;
      this.rowH = 0;
    }
    if (this.y + ph > this.size) {
      this.page++;
      this.x = 0;
      this.y = 0;
      this.rowH = 0;
    }
    const at = { page: this.page, x: this.x, y: this.y };
    this.x += pw;
    this.rowH = Math.max(this.rowH, ph);
    return at;
  }
}

/** Shelf packing into pages of `size`; one result per rect, in input order. Throws on a rect larger than the page. */
export function packShelf(rects: readonly PackRect[], size: number): { page: number; x: number; y: number }[] {
  const packer = new ShelfPacker(size);
  return rects.map((r) => packer.place(r.w, r.h));
}

/** Frame `f` of a sheet packed at (x, y) with frame size w×h, as normalised uv on a size×size page: [u0, v0, u1, v1]. */
export function frameUv(x: number, y: number, w: number, h: number, f: number, size: number): [number, number, number, number] {
  return [(x + f * w) / size, y / size, (x + (f + 1) * w) / size, (y + h) / size];
}

/** Whether a texture last used at `last` is stale at `frame`. */
export function isStale(last: number, frame: number): boolean {
  return frame - last > EVICT_AFTER;
}

export type UploadPlan = 'alloc' | 'full' | 'rect' | 'none';

/**
 * What a canvas needs: nothing (same version), a new texture (never uploaded, or resized), a full re-upload (no rect:
 * 'all' or null), or only the dirty rect.
 */
export function planUpload(
  prev: { version: number; w: number; h: number } | undefined,
  cur: { version: number; w: number; h: number },
  dirty: DirtyRect | 'all' | null,
): UploadPlan {
  if (!prev) return 'alloc';
  if (prev.w !== cur.w || prev.h !== cur.h) return 'alloc';
  if (prev.version === cur.version) return 'none';
  if (dirty === 'all' || dirty === null) return 'full';
  return 'rect';
}

/**
 * A dirty rect clipped to a w×h canvas, rounded outward to whole pixels. Null when nothing is left (zero-size, or fully
 * outside): texSubImage2D cannot take it, and getImageData would throw or read nothing.
 */
export function clampRect(r: DirtyRect, w: number, h: number): DirtyRect | null {
  const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y));
  const x1 = Math.min(w, Math.ceil(r.x + r.w)), y1 = Math.min(h, Math.ceil(r.y + r.h));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** The upload flags every texture here relies on (pixelStorei is context state, so set them before each upload). */
export function setUploadFlags(gl: WebGL2RenderingContext): void {
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
}

/** A new texture with the NEAREST, clamped, no-mipmap parameters; bound on return. */
export function newTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('createTexture failed');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}

interface Entry { tex: WebGLTexture; version: number; w: number; h: number; last: number }

export class GLTextures {
  private gl: WebGL2RenderingContext;
  private entries = new Map<HTMLCanvasElement, Entry>();

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
  }

  /** The texture for a baked canvas, brought up to date: the dirty rect, or the whole canvas when it changed otherwise. */
  of(c: HTMLCanvasElement, frame: number): WebGLTexture {
    const gl = this.gl;
    const prev = this.entries.get(c);
    const cur = { version: versionOf(c), w: c.width, h: c.height };
    // takeDirty clears the marks, so it runs whenever the canvas changed (or is new), even if the plan ignores the rect
    const dirty = prev?.version === cur.version ? null : takeDirty(c);
    const plan = planUpload(prev, cur, dirty);
    if (plan === 'none') {
      prev!.last = frame;
      return prev!.tex;
    }
    let tex: WebGLTexture;
    setUploadFlags(gl);
    if (plan === 'rect') {
      tex = prev!.tex;
      // an empty clamp has nothing to upload, but the version is still recorded below
      const r = clampRect(dirty as DirtyRect, c.width, c.height);
      if (r) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, r.y, gl.RGBA, gl.UNSIGNED_BYTE, c.getContext('2d')!.getImageData(r.x, r.y, r.w, r.h));
      }
    } else {
      if (plan === 'alloc' && prev) gl.deleteTexture(prev.tex);
      tex = plan === 'alloc' ? newTexture(gl) : prev!.tex;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    }
    this.entries.set(c, { tex, version: cur.version, w: cur.w, h: cur.h, last: frame });
    return tex;
  }

  /** Deletes the textures not used for more than EVICT_AFTER frames. */
  endFrame(frame: number): void {
    for (const [c, e] of this.entries)
      if (isStale(e.last, frame)) {
        this.gl.deleteTexture(e.tex);
        this.entries.delete(c);
      }
  }

  /** After a context loss: forget every texture (the old context's objects are gone; canvases re-upload on next use). */
  reset(gl: WebGL2RenderingContext): void {
    this.gl = gl;
    this.entries.clear();
  }

  /** Deletes every texture (the backend is being replaced on the same context, e.g. a new sim). */
  dispose(): void {
    for (const e of this.entries.values()) this.gl.deleteTexture(e.tex);
    this.entries.clear();
  }
}
