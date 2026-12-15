// Round 11 WebGL phase 1 (Task 6): GLSink reproduces CanvasSink's rounding and flip. A fake backend records the quads.
import { describe, expect, it } from 'vitest';
import { GLSink } from '../../src/rendering/gl/glSink';
import type { GLBackend } from '../../src/rendering/gl/backend';
import type { GLSpriteAtlas } from '../../src/rendering/gl/spriteAtlas';

interface Quad { tex: unknown; dst: number[]; uv: number[]; tint: number[] }

function fixture() {
  const quads: Quad[] = [];
  const b = {
    quad: (tex: unknown, dst: number[], uv: number[], tint: number[]) => quads.push({ tex, dst, uv, tint }),
    textureOf: () => 'tex-of-canvas',
  } as unknown as GLBackend;
  // a 4×5 frame with anchor (2, 3), uv over the left half of a page
  const atlas = {
    frameOf: () => ({ tex: 'page0', uv: [0, 0, 0.5, 1], w: 4, h: 5, ax: 2, ay: 3 }),
    white: { tex: 'page0', uv: [0.9, 0.9, 0.91, 0.91] },
  } as unknown as GLSpriteAtlas;
  const t = { z: 1, tx: 0, ty: 0 };
  return { quads, sink: new GLSink(b, atlas, t) };
}

describe('GLSink sprite rounding', () => {
  it('sprite() rounds the anchor at scale 1 (atlas.draw)', () => {
    const { quads, sink } = fixture();
    sink.sprite('s', 10.4, 20.6);
    // anchor (10, 21): left 10 - 2, top 21 - 3
    expect(quads[0].dst).toEqual([8, 18, 4, 5]);
  });

  it('spriteScaled() does not round the anchor (old drawScaled)', () => {
    const { quads, sink } = fixture();
    sink.spriteScaled('s', 10.4, 20.6, 0, undefined, false, 2);
    // left 10.4 - 4 = 6.4 -> 6, right 14.4 -> 14; top 20.6 - 6 = 14.6 -> 15, bottom 24.6 -> 25
    expect(quads[0].dst).toEqual([6, 15, 8, 10]);
  });

  it('sprite() with a scale equals spriteScaled() for the same input', () => {
    const { quads, sink } = fixture();
    sink.sprite('s', 10.4, 20.6, 0, undefined, false, false, 2);
    sink.spriteScaled('s', 10.4, 20.6, 0, undefined, false, 2);
    expect(quads[0].dst).toEqual(quads[1].dst);
  });
});

describe('GLSink flip, alpha, image', () => {
  it('a flipped sprite mirrors its box and swaps the uv pairs', () => {
    const { quads, sink } = fixture();
    sink.sprite('s', 10, 20, 0, undefined, true);
    // flipped: left = 10 + (2 - 4) = 8, width 4; the source runs right to left
    expect(quads[0].dst).toEqual([8, 17, 4, 5]);
    expect(quads[0].uv).toEqual([0.5, 0, 0, 1]);
  });

  it('global alpha scales the premultiplied tint and is read back', () => {
    const { quads, sink } = fixture();
    sink.alpha = 0.5;
    sink.sprite('s', 0, 0);
    expect(sink.alpha).toBe(0.5);
    expect(quads[0].tint).toEqual([0.5, 0.5, 0.5, 0.5]);
  });

  it('image() snaps the destination and maps the source rect to uv', () => {
    const { quads, sink } = fixture();
    const src = { width: 64, height: 32 } as HTMLCanvasElement;
    sink.image(src, 0, 0, 64, 32, 0, 0, 128, 64);
    expect(quads[0].dst).toEqual([0, 0, 128, 64]);
    expect(quads[0].uv).toEqual([0, 0, 1, 1]);
    expect(quads[0].tex).toBe('tex-of-canvas');
  });
});

describe('GLSink image texel mapping at fractional edges (Canvas2D probe)', () => {
  it('a fractional destination keeps the rounded edges and maps pixel centres through the unrounded rect', () => {
    const quads: Quad[] = [];
    const b = {
      quad: (tex: unknown, dst: number[], uv: number[], tint: number[]) => quads.push({ tex, dst, uv, tint }),
      textureOf: () => 'tex',
    } as unknown as GLBackend;
    const sink = new GLSink(b, { white: { tex: 'w', uv: [0, 0, 0, 0] } } as unknown as GLSpriteAtlas, { z: 1, tx: 0, ty: 0 });
    // a 10-texel ramp drawn to device [3.6, 10.2): the Canvas probe shows texels 1 2 4 5 7 8 on pixels 4 to 9
    sink.image({ width: 10, height: 1 } as HTMLCanvasElement, 0, 0, 10, 1, 3.6, 0, 6.6, 1);
    const [q] = quads;
    expect(q.dst).toEqual([4, 0, 6, 1]); // rounded edges: 4 to 10
    const [uL, , uR] = q.uv;
    const texels = Array.from({ length: 6 }, (_, i) => {
      const p = 4 + i; // pixel centre p + 0.5 inside the snapped rect
      return Math.floor((uL + ((p + 0.5 - 4) / 6) * (uR - uL)) * 10);
    });
    expect(texels).toEqual([1, 2, 4, 5, 7, 8]);
  });
});
