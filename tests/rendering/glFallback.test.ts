// Round 11 WebGL fix round 3: a throw in a GL frame drops the backend and draws the frame on Canvas (no freeze).
import { describe, expect, it, vi } from 'vitest';
import { drawFrameGuarded } from '../../src/rendering/gl/fallback';
import { Renderer } from '../../src/rendering/renderer';

/** A GL backend stub whose frame throws, like a newTexture on a lost context or a ShelfPacker overflow. */
function throwingGL() {
  return {
    lost: false,
    disposed: 0,
    dispose() { this.disposed++; },
  };
}

/** A bare Renderer with only the `gl` field set: the backend getter reads nothing else. */
function rendererWith(gl: unknown): Renderer {
  const r: unknown = Object.create(Renderer.prototype);
  (r as { gl: unknown }).gl = gl;
  return r as Renderer;
}

describe('drawFrameGuarded', () => {
  it('draws with the GL backend and keeps it when the frame does not throw', () => {
    const gl = throwingGL();
    const draw = vi.fn();
    const warn = vi.fn();
    expect(drawFrameGuarded(gl, draw, warn)).toBe(gl);
    expect(draw).toHaveBeenCalledWith(gl);
    expect(gl.disposed).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it('on a throw: disposes the backend, warns once, draws the same frame on Canvas (null), and reports the backend gone', () => {
    const gl = throwingGL();
    const warn = vi.fn();
    const draw = vi.fn((g: unknown) => {
      if (g) throw new Error('createTexture failed');
    });
    const kept = drawFrameGuarded(gl, draw, warn);
    expect(kept).toBeNull();
    expect(gl.disposed).toBe(1);
    expect(draw.mock.calls).toEqual([[gl], [null]]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a Canvas frame (no GL backend) that throws is not swallowed', () => {
    const boom = new Error('bug in a canvas layer');
    expect(() => drawFrameGuarded(null, () => { throw boom; }, vi.fn())).toThrow(boom);
  });

  it('after the fallback the renderer reports backend canvas, and the next frames draw on Canvas without a second warning', () => {
    const gl = throwingGL();
    const warn = vi.fn();
    const throws = (g: unknown) => { if (g) throw new Error('lost'); };
    const kept = drawFrameGuarded(gl, throws, warn);
    expect(rendererWith(kept).backend).toBe('canvas');
    // the renderer's next frames pass null (no backend): they draw on Canvas and never reach the guard's warning
    const later = vi.fn();
    drawFrameGuarded(kept, later, warn); // kept is null: a plain Canvas draw
    expect(later).toHaveBeenCalledWith(null);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
