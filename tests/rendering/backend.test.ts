import { describe, expect, it } from 'vitest';
import { Renderer } from '../../src/rendering/renderer';

/** The backend getter reads only `gl`, so a bare instance with a stub GL backend exercises it without a canvas. */
function withGl(gl: { lost: boolean } | null): Renderer {
  const r: unknown = Object.create(Renderer.prototype);
  (r as { gl: unknown }).gl = gl;
  return r as Renderer;
}

describe('Renderer.backend', () => {
  it('is webgl while the GL context exists and is not lost', () => {
    expect(withGl({ lost: false }).backend).toBe('webgl');
  });
  it('is canvas while the GL context is lost (the frame paints on 2D)', () => {
    expect(withGl({ lost: true }).backend).toBe('canvas');
  });
  it('is canvas with no GL backend (Canvas mode)', () => {
    expect(withGl(null).backend).toBe('canvas');
  });
});
