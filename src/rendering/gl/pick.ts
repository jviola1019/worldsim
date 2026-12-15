/** Round 11 WebGL: which backend draws the map. Auto prefers WebGL2 on real GPUs only. */

export type RendererPref = 'auto' | 'webgl' | 'canvas';
export const RENDERER_PREFS: readonly RendererPref[] = ['auto', 'webgl', 'canvas'];

export interface GLProbe {
  webgl2: boolean;
  rendererName: string | null;
}

/** Software rasterisers (CPU WebGL): slower than Canvas2D, so Auto never picks them. */
export function isSoftwareRenderer(name: string | null): boolean {
  return name !== null && /swiftshader|llvmpipe/i.test(name);
}

export function pickBackend(pref: RendererPref, probe: GLProbe): 'webgl' | 'canvas' {
  if (pref === 'canvas' || !probe.webgl2) return 'canvas';
  if (pref === 'webgl') return 'webgl';
  return isSoftwareRenderer(probe.rendererName) ? 'canvas' : 'webgl';
}

/**
 * Browser only. A throwaway WebGL2 context, released in finally; never throws. Callers cache the result (backend.ts).
 * A browser that masks gl.RENDERER cannot be detected as software, so Auto picks WebGL there.
 */
export function probeGL(): GLProbe {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return { webgl2: false, rendererName: null };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return { webgl2: true, rendererName: typeof name === 'string' ? name : null };
  } catch {
    return { webgl2: false, rendererName: null };
  } finally {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
