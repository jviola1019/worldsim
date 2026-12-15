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

describe('GLBackend.create releases the context when the backend cannot be built', () => {
  it('calls WEBGL_lose_context and returns null (the canvas is then drawn on Canvas)', async () => {
    const { GLBackend } = await import('../../src/rendering/gl/backend');
    let lost = 0;
    // a WebGL2 context with no methods: the quad batcher throws while the backend is built
    const gl = { getExtension: (name: string) => (name === 'WEBGL_lose_context' ? { loseContext: () => { lost++; } } : null) };
    const canvas = {
      getContext: () => gl,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as HTMLCanvasElement;
    const origError = console.error;
    console.error = () => {};
    try {
      expect(GLBackend.create(canvas, {} as never)).toBeNull();
    } finally {
      console.error = origError;
    }
    expect(lost).toBe(1);
  });
});
