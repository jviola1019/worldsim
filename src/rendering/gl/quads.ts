/**
 * Round 11 WebGL: one instanced, textured-quad program for baked chunk images and sprites. Device px in (the caller
 * snaps world rects with snapRect), premultiplied blending, NEAREST sampling. QuadBatcher is used by GLBackend.
 */
import { QUAD_FRAG, QUAD_VERT, linkProgram } from './shaders';

/** World px to device px for one frame: device = world * z + (tx, ty). */
export interface DeviceTransform { z: number; tx: number; ty: number }

/** Integer device rect for a world rect (round each edge), so adjacent rects touch with no gap or overlap. */
export function snapRect(t: DeviceTransform, x: number, y: number, w: number, h: number): [number, number, number, number] {
  const px = (v: number): number => Math.round(v) + 0; // + 0 turns Math.round's -0 into 0
  const left = px(x * t.z + t.tx);
  const right = px((x + w) * t.z + t.tx);
  const top = px(y * t.z + t.ty);
  const bottom = px((y + h) * t.z + t.ty);
  return [left, top, right - left, bottom - top];
}

/**
 * The uv of a snapped rect (the same rect as snapRect). Canvas2D rounds the device edges for coverage, but maps each pixel
 * centre through the unrounded rect: a 10-texel ramp drawn to [3.6, 10.2) shows texels 1 2 4 5 7 8 on pixels 4 to 9 (a
 * probe in Chromium). The uv is linear across the rect, so each snapped edge takes the unrounded uv at its own position.
 */
export function snapUV(t: DeviceTransform, x: number, y: number, w: number, h: number, uv: readonly number[]): [number, number, number, number] {
  const X0 = x * t.z + t.tx, X1 = (x + w) * t.z + t.tx;
  const Y0 = y * t.z + t.ty, Y1 = (y + h) * t.z + t.ty;
  const at = (p: number, a: number, b: number, p0: number, p1: number): number => (p1 === p0 ? a : a + ((p - p0) / (p1 - p0)) * (b - a));
  const left = Math.round(X0), right = Math.round(X1), top = Math.round(Y0), bottom = Math.round(Y1);
  return [at(left, uv[0], uv[2], X0, X1), at(top, uv[1], uv[3], Y0, Y1), at(right, uv[0], uv[2], X0, X1), at(bottom, uv[1], uv[3], Y0, Y1)];
}

/** Floats per instance: dst x,y,w,h | uv u0,v0,u1,v1 | tint r,g,b,a (premultiplied). */
export const INSTANCE_FLOATS = 12;
const INITIAL_INSTANCES = 4096;

/** Pack one instance at index i. */
export function writeInstance(out: Float32Array, i: number, dst: readonly number[], uv: readonly number[], tint: readonly number[]): void {
  const o = i * INSTANCE_FLOATS;
  for (let k = 0; k < 4; k++) {
    out[o + k] = dst[k];
    out[o + 4 + k] = uv[k];
    out[o + 8 + k] = tint[k];
  }
}

export class QuadBatcher {
  /** Draw calls issued since the last begin(). */
  drawCalls = 0;

  private readonly gl: WebGL2RenderingContext;
  private readonly prog: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buf: WebGLBuffer;
  private readonly uViewport: WebGLUniformLocation | null;
  private data = new Float32Array(INITIAL_INSTANCES * INSTANCE_FLOATS);
  private uploadedInstances = 0; // capacity last given to bufferData; a larger data array needs a fresh allocation
  private count = 0;
  private tex: WebGLTexture | null = null;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.prog = linkProgram(gl, QUAD_VERT, QUAD_FRAG);
    this.uViewport = gl.getUniformLocation(this.prog, 'u_viewport');
    gl.useProgram(this.prog);
    gl.uniform1i(gl.getUniformLocation(this.prog, 'u_tex'), 0);
    this.vao = gl.createVertexArray() ?? fail('createVertexArray');
    this.buf = gl.createBuffer() ?? fail('createBuffer');
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    const stride = INSTANCE_FLOATS * 4;
    for (let loc = 0; loc < 3; loc++) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, stride, loc * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
    gl.bindVertexArray(null);
  }

  /** Start a frame. Quads pushed but not flushed before this call are discarded. */
  begin(deviceW: number, deviceH: number): void {
    const gl = this.gl;
    this.count = 0;
    this.tex = null;
    this.drawCalls = 0;
    gl.viewport(0, 0, deviceW, deviceH);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    gl.uniform2f(this.uViewport, deviceW, deviceH);
    gl.bindVertexArray(this.vao);
  }

  /** Queue one quad. Flushes first when the texture changes; grows the buffer (doubling) when full. */
  push(tex: WebGLTexture, dst: readonly number[], uv: readonly number[], tint: readonly number[]): void {
    if (this.tex !== tex) {
      this.flush();
      this.tex = tex;
    }
    if ((this.count + 1) * INSTANCE_FLOATS > this.data.length) {
      const bigger = new Float32Array(this.data.length * 2);
      bigger.set(this.data);
      this.data = bigger;
    }
    writeInstance(this.data, this.count, dst, uv, tint);
    this.count++;
  }

  /** Switches the blend for what follows: additive (ONE, ONE, the 'lighter' of the 2D canvas) or premultiplied source-over. */
  blend(additive: boolean): void {
    this.flush();
    this.gl.blendFunc(this.gl.ONE, additive ? this.gl.ONE : this.gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Draw everything queued with the current texture. */
  flush(): void {
    if (this.count === 0 || !this.tex) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    if (this.data.length > this.uploadedInstances * INSTANCE_FLOATS) {
      gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.DYNAMIC_DRAW);
      this.uploadedInstances = this.data.length / INSTANCE_FLOATS;
    } else {
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * INSTANCE_FLOATS);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    this.drawCalls++;
    this.count = 0;
  }

  dispose(): void {
    const gl = this.gl;
    gl.deleteProgram(this.prog);
    gl.deleteBuffer(this.buf);
    gl.deleteVertexArray(this.vao);
  }
}

function fail(what: string): never {
  throw new Error(`quad batcher: ${what} failed`);
}
