/**
 * Round 11 WebGL phase 1 (Task 6): the WebGL2 backend for the ground, the close chunks and the overlay. It owns the context
 * of the canvas under the 2D one, the quad batcher, the baked-canvas textures and the packed sprite atlas. Everything drawn
 * above the overlay, and the trade routes, stay on the 2D canvas.
 */
import type { Atlas } from '../atlas';
import { GLSink } from './glSink';
import { QuadBatcher, type DeviceTransform } from './quads';
import { GLTextures } from './textures';
import { GLSpriteAtlas } from './spriteAtlas';
import { probeGL, type GLProbe } from './pick';

let probe: GLProbe | null = null;
/** The WebGL2 probe, made once per page (pick.ts probeGL makes a throwaway context). */
export function cachedProbe(): GLProbe {
  if (!probe) probe = probeGL();
  return probe;
}

/** Releases a canvas's WebGL context, for a backend that is gone for good (a switch or an unmount, not a sim swap). */
export function loseGL(canvas: HTMLCanvasElement | null): void {
  canvas?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
}

/** '#rrggbb' to 0..1 rgb (the clear colour). */
function rgbOf(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export class GLBackend {
  /** True between webglcontextlost and webglcontextrestored: the renderer paints on 2D meanwhile. */
  lost = false;
  /** Draw calls of the last frame. */
  drawCalls = 0;
  /** Draw calls issued so far this frame (the sprite-batch count is a delta of this). */
  get issuedDraws(): number {
    return this.batcher.drawCalls;
  }
  private gl: WebGL2RenderingContext;
  private batcher: QuadBatcher;
  private textures: GLTextures;
  private sprites: GLSpriteAtlas;
  private frame = 0;
  private disposed = false;

  private readonly onLost = (e: Event) => {
    e.preventDefault(); // without this the browser never restores the context
    this.lost = true;
  };
  private readonly onRestored = () => {
    // the old context's objects are gone: rebuild the program and buffers, and forget the textures
    try {
      this.batcher = new QuadBatcher(this.gl);
      this.textures.reset(this.gl);
      this.sprites.reset(this.gl);
      this.lost = false;
    } catch (err) {
      // stays lost: the renderer keeps the CanvasSink fallback
      console.error('WebGL context restored, but the backend could not be rebuilt; staying on Canvas:', err);
    }
  };

  private constructor(private readonly canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, atlas: Atlas) {
    this.gl = gl;
    this.batcher = new QuadBatcher(gl);
    this.textures = new GLTextures(gl);
    this.sprites = new GLSpriteAtlas(gl, atlas);
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
  }

  /** Null without WebGL2, or when the program cannot be built: the caller then draws on Canvas (logged, never silent). */
  static create(canvas: HTMLCanvasElement, atlas: Atlas): GLBackend | null {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false }) as WebGL2RenderingContext | null;
    if (!gl) return null;
    try {
      return new GLBackend(canvas, gl, atlas);
    } catch (err) {
      loseGL(canvas); // the context is ours and unused: release it rather than leave it to the GC
      console.error('WebGL backend unavailable, drawing on Canvas:', err);
      return null;
    }
  }

  /** Starts a frame: clears to `clear` (#rrggbb) and returns the sink the GL layers paint through. */
  beginFrame(deviceW: number, deviceH: number, clear: string, t: DeviceTransform): GLSink {
    const gl = this.gl;
    this.frame++;
    this.sprites.newFrame();
    const [r, g, b] = rgbOf(clear);
    gl.clearColor(r, g, b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.batcher.begin(deviceW, deviceH);
    return new GLSink(this, this.sprites, t);
  }

  /** Queues a textured quad (device px, already snapped). Used by GLSink. */
  quad(tex: WebGLTexture, dst: readonly number[], uv: readonly number[], tint: readonly number[]): void {
    this.batcher.push(tex, dst, uv, tint);
  }

  /** The texture of a baked canvas, brought up to date for this frame. Used by GLSink. */
  textureOf(c: HTMLCanvasElement): WebGLTexture {
    return this.textures.of(c, this.frame);
  }

  /** The sink for screen-space passes: device px = CSS px * dpr, no camera transform (the aurora). */
  screenSink(dpr: number): GLSink {
    return new GLSink(this, this.sprites, { z: dpr, tx: 0, ty: 0 });
  }

  /** Additive blend (ONE, ONE) for the quads that follow, or back to source-over. Flushes what is queued first. */
  setAdditive(on: boolean): void {
    this.batcher.blend(on);
  }

  /** Issues the queued quads now (the same draws in the same order; a split point for the sprite count). */
  flush(): void {
    this.batcher.flush();
  }

  /** Flushes the last batch, and deletes textures unused for EVICT_AFTER frames. */
  endFrame(): void {
    this.batcher.flush();
    this.textures.endFrame(this.frame);
    this.drawCalls = this.batcher.drawCalls;
  }

  /** Releases this backend's GL objects (the canvas may be reused by the next backend on the same context). Idempotent. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.batcher.dispose();
    this.textures.dispose();
    this.sprites.dispose();
  }
}
