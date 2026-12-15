/**
 * Round 11 WebGL fix round 3: a GL frame that throws (a lost context's newTexture, a sprite rect over the page) must not
 * freeze the game. The frame is drawn again on Canvas, the backend is released, and the caller keeps null from then on.
 */

export interface Releasable {
  dispose(): void;
}

/**
 * Draws one frame with `gl`. If the draw throws, `gl` is disposed, one warning is logged, and the same frame is drawn with
 * null (Canvas). Returns the backend to keep: `gl`, or null after a fallback. A throw with no backend is a Canvas bug and
 * propagates.
 */
export function drawFrameGuarded<G extends Releasable>(
  gl: G | null,
  draw: (gl: G | null) => void,
  warn: (msg: string, err: unknown) => void = console.warn,
): G | null {
  if (!gl) {
    draw(null);
    return null;
  }
  try {
    draw(gl);
    return gl;
  } catch (err) {
    try {
      gl.dispose();
    } catch {
      // a dead context may refuse to delete its objects; the frame is drawn on Canvas either way
    }
    warn('WebGL frame failed; drawing on Canvas from now on:', err);
    draw(null);
    return null;
  }
}
