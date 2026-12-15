/** Round 11 WebGL: the pure quad helpers (snapping and instance packing). GL itself is not run in node. */
import { describe, it, expect } from 'vitest';
import { snapRect, writeInstance, INSTANCE_FLOATS } from '../../src/rendering/gl/quads';
import { QUAD_FRAG } from '../../src/rendering/gl/shaders';

describe('snapRect', () => {
  it('rounds each edge to integer device pixels', () => {
    expect(snapRect({ z: 2, tx: 0.3, ty: 0 }, 1.2, 0, 3, 1)).toEqual([3, 0, 6, 2]);
  });

  it('makes adjacent world rects touch with no gap or overlap', () => {
    for (const z of [1, 1.75, 2.5, 4]) {
      const t = { z, tx: 0.37, ty: -0.61 };
      // Three neighbours along x and y: each one starts where the previous ends.
      const xs = [0, 1.2, 4.2, 9.7];
      const ys = [0, 0.4, 3.3, 7.9];
      for (let i = 0; i + 1 < xs.length; i++) {
        const a = snapRect(t, xs[i], 0, xs[i + 1] - xs[i], 1);
        const b = snapRect(t, xs[i + 1], 0, 1, 1);
        expect(a[0] + a[2]).toBe(b[0]);
      }
      for (let i = 0; i + 1 < ys.length; i++) {
        const a = snapRect(t, 0, ys[i], 1, ys[i + 1] - ys[i]);
        const b = snapRect(t, 0, ys[i + 1], 1, 1);
        expect(a[1] + a[3]).toBe(b[1]);
      }
    }
  });
});

describe('writeInstance', () => {
  it('writes 12 floats at index i * 12', () => {
    expect(INSTANCE_FLOATS).toBe(12);
    const out = new Float32Array(INSTANCE_FLOATS * 3);
    writeInstance(out, 1, [1, 2, 3, 4], [0, 0, 0.5, 1], [1, 0.5, 0.25, 1]);
    expect(Array.from(out.subarray(0, 12))).toEqual(new Array(12).fill(0));
    expect(Array.from(out.subarray(12, 24))).toEqual([1, 2, 3, 4, 0, 0, 0.5, 1, 1, 0.5, 0.25, 1]);
    expect(Array.from(out.subarray(24, 36))).toEqual(new Array(12).fill(0));
  });
});

describe('quad fragment shader precision', () => {
  // mediump puts v_uv near 1.0 about one texel off on a 2048 px page (fp16 on phones): NEAREST then reads the next sprite
  it('uses highp float (WebGL2 fragment shaders support it)', () => {
    expect(QUAD_FRAG).toContain('precision highp float;');
    expect(QUAD_FRAG).not.toContain('mediump');
  });
});
