/**
 * Packed sprite atlas on the GPU: each sprite sheet (the canvas Atlas.get returns, frames side by side) is packed on
 * first use into a page texture; tinted variants are separate canvases and pack on their own first use. A sheet is
 * keyed by its canvas identity, so an override that swaps the canvas packs the new one.
 */
import type { Atlas } from '../atlas';
import { ShelfPacker, frameUv, newTexture, setUploadFlags } from './textures';
import type { EraGroup } from '../art/eraTheme';

export { frameUv };

interface Slot { page: number; x: number; y: number }

export class GLSpriteAtlas {
  private gl: WebGL2RenderingContext;
  private readonly size: number;
  private packer!: ShelfPacker;
  private pageTex: WebGLTexture[] = [];
  private placed = new Map<HTMLCanvasElement, Slot>();
  private generation = 0;
  private whiteTex!: { tex: WebGLTexture; uv: [number, number, number, number] };

  constructor(gl: WebGL2RenderingContext, private readonly atlas: Atlas, pageSize = 2048) {
    this.gl = gl;
    this.size = pageSize;
    this.init();
  }

  /** A 1×1 opaque white texel for rect(); packed first so it sits on page 0. */
  get white(): { tex: WebGLTexture; uv: [number, number, number, number] } {
    return this.whiteTex;
  }

  get pages(): number {
    return this.pageTex.length;
  }

  /** Texture and frame uv for a sprite frame (frame % frames); tinted variants are packed on first use. Null when unknown. */
  frameOf(id: string, frame: number, team?: string, muted?: boolean, group?: EraGroup): { tex: WebGLTexture; uv: [number, number, number, number]; w: number; h: number; ax: number; ay: number } | null {
    const img = this.atlas.get(id, team, muted, group);
    if (!img) return null;
    let s = this.placed.get(img.canvas);
    if (!s) {
      // shortcut: a swapped canvas leaves its old slot unused until reset, fine for load-time overrides, upgrade if swaps become frequent
      s = this.place(img.canvas.width, img.canvas.height);
      const gl = this.gl;
      setUploadFlags(gl);
      gl.bindTexture(gl.TEXTURE_2D, this.pageTex[s.page]);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, gl.RGBA, gl.UNSIGNED_BYTE, img.canvas);
      this.placed.set(img.canvas, s);
    }
    return {
      tex: this.pageTex[s.page],
      uv: frameUv(s.x, s.y, img.w, img.h, frame % img.frames, this.size),
      w: img.w,
      h: img.h,
      ax: img.ax,
      ay: img.ay,
    };
  }

  /** Between frames: when the atlas has dropped its people (Atlas.trimPeople), the pages start again too. */
  newFrame(): void {
    if (this.atlas.generation === this.generation) return;
    this.dispose();
    this.init();
  }

  /** After a context loss: the old objects are forgotten (not deleted); sheets re-pack on next use. */
  reset(gl: WebGL2RenderingContext): void {
    this.gl = gl;
    this.init();
  }

  /** Deletes the page textures (the backend is being replaced on the same context). */
  dispose(): void {
    for (const t of this.pageTex) this.gl.deleteTexture(t);
    this.pageTex = [];
    this.placed = new Map();
  }

  private init(): void {
    this.generation = this.atlas.generation;
    this.packer = new ShelfPacker(this.size);
    this.pageTex = [];
    this.placed = new Map();
    const s = this.place(1, 1);
    const gl = this.gl;
    setUploadFlags(gl);
    gl.bindTexture(gl.TEXTURE_2D, this.pageTex[s.page]);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    this.whiteTex = { tex: this.pageTex[s.page], uv: frameUv(s.x, s.y, 1, 1, 0, this.size) };
  }

  /** Reserves a w×h slot, creating the page texture when the packer opens a new page. */
  private place(w: number, h: number): Slot {
    const s = this.packer.place(w, h);
    while (this.pageTex.length <= s.page) this.pageTex.push(this.newPage());
    return s;
  }

  private newPage(): WebGLTexture {
    const gl = this.gl;
    const tex = newTexture(gl);
    setUploadFlags(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.size, this.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return tex;
  }
}
