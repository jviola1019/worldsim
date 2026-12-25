/**
 * Round 11 WebGL, Task 5: GL textures and the sprite atlas. The packing, the eviction rule and the upload plan are pure
 * and run here. The GL classes run against a call-recording stub (no GL runs in node); the browser run is the Playwright task.
 */
import { describe, it, expect } from 'vitest';
import { packShelf, GLTextures, planUpload, isStale, EVICT_AFTER } from '../../src/rendering/gl/textures';
import { GLSpriteAtlas, frameUv } from '../../src/rendering/gl/spriteAtlas';
import { markPainted } from '../../src/rendering/gl/canvasVersion';
import type { Atlas, SpriteImg } from '../../src/rendering/atlas';

interface Placed { page: number; x: number; y: number; w: number; h: number }

/** Two rects overlap once each is grown by the 1 px padding on its right and bottom (same page). */
function paddedOverlap(a: Placed, b: Placed): boolean {
  return a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
}

describe('packShelf', () => {
  const rects = Array.from({ length: 600 }, () => ({ w: 100, h: 100 }));
  const out = packShelf(rects, 2048).map((p, i) => ({ ...p, ...rects[i] }));

  it('keeps every rect inside its page', () => {
    for (const p of out) {
      expect(p.x + p.w).toBeLessThanOrEqual(2048);
      expect(p.y + p.h).toBeLessThanOrEqual(2048);
    }
  });

  it('never overlaps two rects on a page, and keeps 1 px between them', () => {
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++)
        if (out[i].page === out[j].page) expect(paddedOverlap(out[i], out[j])).toBe(false);
  });

  it('puts the overflow on page 1 once 2048 x 2048 is full (400 of 100 x 100 fit with padding)', () => {
    expect(out.filter((p) => p.page === 0)).toHaveLength(400);
    expect(out.filter((p) => p.page === 1)).toHaveLength(200);
  });

  it('starts a new shelf when a rect does not fit the row', () => {
    const p = packShelf([{ w: 1000, h: 10 }, { w: 1000, h: 20 }, { w: 1000, h: 5 }], 2048);
    expect(p[1]).toEqual({ page: 0, x: 1001, y: 0 });
    expect(p[2]).toEqual({ page: 0, x: 0, y: 21 }); // the shelf is as tall as its tallest rect plus the padding
  });

  it('returns the results in input order', () => {
    const p = packShelf([{ w: 5, h: 5 }, { w: 1, h: 1 }], 64);
    expect(p[0]).toEqual({ page: 0, x: 0, y: 0 });
    expect(p[1]).toEqual({ page: 0, x: 6, y: 0 });
  });

  it('throws on a rect larger than the page, padding included', () => {
    expect(() => packShelf([{ w: 2048, h: 1 }], 2048)).toThrow();
    expect(() => packShelf([{ w: 1, h: 2048 }], 2048)).toThrow();
    expect(() => packShelf([{ w: 2047, h: 2047 }], 2048)).not.toThrow();
  });
});

describe('frame eviction and upload plan (pure)', () => {
  it('a texture unused for more than 300 frames is stale, one used 300 frames ago is not', () => {
    expect(EVICT_AFTER).toBe(300);
    expect(isStale(0, 300)).toBe(false);
    expect(isStale(0, 301)).toBe(true);
    expect(isStale(250, 300)).toBe(false);
  });

  it('plans allocation, full re-upload, rect upload or nothing', () => {
    const cur = { version: 2, w: 8, h: 8 };
    expect(planUpload(undefined, cur, null)).toBe('alloc');
    expect(planUpload({ version: 2, w: 8, h: 8 }, cur, null)).toBe('none');
    expect(planUpload({ version: 1, w: 8, h: 8 }, cur, 'all')).toBe('full');
    expect(planUpload({ version: 1, w: 8, h: 8 }, cur, null)).toBe('full');
    expect(planUpload({ version: 1, w: 8, h: 8 }, cur, { x: 0, y: 0, w: 2, h: 2 })).toBe('rect');
    expect(planUpload({ version: 1, w: 4, h: 8 }, cur, { x: 0, y: 0, w: 2, h: 2 })).toBe('alloc');
    expect(planUpload({ version: 2, w: 4, h: 8 }, cur, null)).toBe('alloc'); // a resize without a mark still re-allocates
  });

  it('computes frame uv in normalised page coordinates (v = 0 at the top row)', () => {
    expect(frameUv(0, 0, 16, 16, 1, 2048)).toEqual([16 / 2048, 0, 32 / 2048, 16 / 2048]);
    expect(frameUv(2, 4, 8, 8, 0, 64)).toEqual([2 / 64, 4 / 64, 10 / 64, 12 / 64]);
  });
});

/** Canvas stub: size, and getImageData for the rect upload (each read is recorded in `reads`). Identity is the Map key. */
function canvas(w: number, h: number): HTMLCanvasElement {
  const reads: number[][] = [];
  const ctx = {
    getImageData: (x: number, y: number, cw: number, ch: number) => {
      reads.push([x, y, cw, ch]);
      return { width: cw, height: ch, data: new Uint8ClampedArray(cw * ch * 4) };
    },
  };
  return { width: w, height: h, getContext: () => ctx, reads } as unknown as HTMLCanvasElement;
}
const readsOf = (c: HTMLCanvasElement): number[][] => (c as unknown as { reads: number[][] }).reads;

/** Every texImage2D / texSubImage2D in `calls` must follow a premultiplied, unflipped pixelStorei state. */
function expectUploadFlags(calls: Call[]): number {
  let premult = false;
  let flipY = true;
  let uploads = 0;
  for (const c of calls) {
    if (c.name === 'pixelStorei') {
      if (c.args[0] === 'UNPACK_PREMULTIPLY_ALPHA_WEBGL') premult = c.args[1] === true;
      if (c.args[0] === 'UNPACK_FLIP_Y_WEBGL') flipY = c.args[1] === true;
    }
    if (c.name === 'texImage2D' || c.name === 'texSubImage2D') {
      uploads++;
      expect(premult).toBe(true);
      expect(flipY).toBe(false);
    }
  }
  return uploads;
}

interface Call { name: string; args: unknown[] }

/** Records GL calls by name. No GL runs; this checks which calls the classes make. */
function recordingGl(): { gl: WebGL2RenderingContext; calls: Call[]; named: (n: string) => Call[] } {
  const calls: Call[] = [];
  let next = 0;
  const rec = (name: string) => (...args: unknown[]) => {
    calls.push({ name, args });
    return name === 'createTexture' ? { id: ++next } : undefined;
  };
  const gl = {
    TEXTURE_2D: 'TEXTURE_2D', RGBA: 'RGBA', UNSIGNED_BYTE: 'UNSIGNED_BYTE', NEAREST: 'NEAREST', CLAMP_TO_EDGE: 'CLAMP_TO_EDGE',
    TEXTURE_MIN_FILTER: 'TEXTURE_MIN_FILTER', TEXTURE_MAG_FILTER: 'TEXTURE_MAG_FILTER', TEXTURE_WRAP_S: 'TEXTURE_WRAP_S',
    TEXTURE_WRAP_T: 'TEXTURE_WRAP_T', UNPACK_PREMULTIPLY_ALPHA_WEBGL: 'UNPACK_PREMULTIPLY_ALPHA_WEBGL', UNPACK_FLIP_Y_WEBGL: 'UNPACK_FLIP_Y_WEBGL',
    createTexture: rec('createTexture'), bindTexture: rec('bindTexture'), texParameteri: rec('texParameteri'),
    pixelStorei: rec('pixelStorei'), texImage2D: rec('texImage2D'), texSubImage2D: rec('texSubImage2D'), deleteTexture: rec('deleteTexture'),
  };
  return { gl: gl as unknown as WebGL2RenderingContext, calls, named: (n) => calls.filter((c) => c.name === n) };
}

describe('GLTextures (call recording)', () => {
  it('allocates once, skips an unchanged canvas, and uploads a dirty rect with the ImageData overload', () => {
    const { gl, named } = recordingGl();
    const tex = new GLTextures(gl);
    const c = canvas(32, 32);
    tex.of(c, 0);
    expect(named('texImage2D')).toHaveLength(1);
    tex.of(c, 1);
    expect(named('texImage2D')).toHaveLength(1);
    expect(named('texSubImage2D')).toHaveLength(0);
    markPainted(c, { x: 1, y: 2, w: 3, h: 4 });
    tex.of(c, 2);
    expect(named('texSubImage2D')).toHaveLength(1);
    expect(named('texSubImage2D')[0].args).toHaveLength(7); // x, y, format, type, ImageData (no width/height overload)
    expect(named('texImage2D')).toHaveLength(1);
  });

  it('re-uploads the whole canvas after a whole-canvas mark, and re-allocates when the size changed', () => {
    const { gl, named } = recordingGl();
    const tex = new GLTextures(gl);
    const c = canvas(32, 32);
    tex.of(c, 0);
    markPainted(c);
    tex.of(c, 1);
    expect(named('texImage2D')).toHaveLength(2);
    expect(named('deleteTexture')).toHaveLength(0);
    c.width = 64;
    markPainted(c);
    tex.of(c, 2);
    expect(named('deleteTexture')).toHaveLength(1);
    expect(named('createTexture')).toHaveLength(2);
  });

  it('clips a rect partly outside the canvas to the canvas and uploads only that region', () => {
    const { gl, named } = recordingGl();
    const tex = new GLTextures(gl);
    const c = canvas(32, 32);
    tex.of(c, 0);
    markPainted(c, { x: 20, y: 20, w: 20, h: 20 });
    tex.of(c, 1);
    expect(readsOf(c)).toEqual([[20, 20, 12, 12]]);
    expect(named('texSubImage2D')[0].args.slice(2, 4)).toEqual([20, 20]);
  });

  it('skips a zero-size or fully-outside rect without reading or throwing, and records the version', () => {
    const { gl, named } = recordingGl();
    const tex = new GLTextures(gl);
    const c = canvas(32, 32);
    tex.of(c, 0);
    // one of() per mark: markPainted unions marks between takes, so separate takes keep each rect on its own
    markPainted(c, { x: 3, y: 3, w: 0, h: 0 });
    expect(() => tex.of(c, 1)).not.toThrow();
    markPainted(c, { x: 40, y: 40, w: 4, h: 4 });
    expect(() => tex.of(c, 2)).not.toThrow();
    markPainted(c, { x: -9, y: 0, w: 3, h: 2 });
    expect(() => tex.of(c, 3)).not.toThrow();
    expect(readsOf(c)).toEqual([]);
    expect(named('texSubImage2D')).toHaveLength(0);
    const before = named('texImage2D').length;
    tex.of(c, 4); // version recorded: no further upload
    expect(named('texImage2D')).toHaveLength(before);
  });

  it('rounds a fractional rect outward to whole pixels', () => {
    const { gl, named } = recordingGl();
    const tex = new GLTextures(gl);
    const c = canvas(32, 32);
    tex.of(c, 0);
    markPainted(c, { x: 1.5, y: 2.2, w: 2.3, h: 1.1 });
    tex.of(c, 1);
    expect(readsOf(c)).toEqual([[1, 2, 3, 2]]);
    expect(named('texSubImage2D')[0].args.slice(2, 4)).toEqual([1, 2]);
  });

  it('every upload path (alloc, rect, frameOf) runs after premultiplied, unflipped pixelStorei', () => {
    const r = recordingGl();
    const tex = new GLTextures(r.gl);
    const c = canvas(8, 8);
    tex.of(c, 0);
    markPainted(c, { x: 0, y: 0, w: 2, h: 2 });
    tex.of(c, 1);
    expect(expectUploadFlags(r.calls)).toBe(2);

    const s = recordingGl();
    const ga = new GLSpriteAtlas(s.gl, fakeAtlas({ a: sheet(8, 8, 1) }), 64);
    ga.frameOf('a', 0);
    expect(expectUploadFlags(s.calls)).toBe(3); // page, white and sheet
  });

  it('sets the upload flags (premultiplied, no flip) and NEAREST, clamped, no mipmaps', () => {
    const { gl, named } = recordingGl();
    new GLTextures(gl).of(canvas(4, 4), 0);
    const flags = named('pixelStorei').map((c) => [c.args[0], c.args[1]]);
    expect(flags).toContainEqual(['UNPACK_PREMULTIPLY_ALPHA_WEBGL', true]);
    expect(flags).toContainEqual(['UNPACK_FLIP_Y_WEBGL', false]);
    expect(named('texParameteri').map((c) => c.args[2])).toEqual(['NEAREST', 'NEAREST', 'CLAMP_TO_EDGE', 'CLAMP_TO_EDGE']);
  });

  it('deletes a texture only after 300 frames without use', () => {
    const { gl, named } = recordingGl();
    const tex = new GLTextures(gl);
    const c = canvas(4, 4);
    tex.of(c, 0);
    tex.endFrame(300);
    expect(named('deleteTexture')).toHaveLength(0);
    tex.endFrame(301);
    expect(named('deleteTexture')).toHaveLength(1);
  });

  it('a use keeps a texture alive, and reset forgets textures without deleting them', () => {
    const a = recordingGl();
    const tex = new GLTextures(a.gl);
    const c = canvas(4, 4);
    tex.of(c, 0);
    tex.of(c, 200);
    tex.endFrame(400);
    expect(a.named('deleteTexture')).toHaveLength(0);
    const b = recordingGl();
    tex.reset(b.gl);
    expect(a.named('deleteTexture')).toHaveLength(0);
    tex.of(c, 401);
    expect(b.named('texImage2D')).toHaveLength(1);
  });
});

/** A sprite sheet: `frames` frames of width `w` side by side, the canvas as Atlas builds it. */
function sheet(w: number, h: number, frames: number): SpriteImg {
  return { canvas: canvas(w * frames, h), w, h, frames, ax: 0, ay: 0, fps: 4, fw: 1, fh: 1, team: false };
}

/** An Atlas stand-in: base sprites by id, tinted variants by id|team. */
function fakeAtlas(base: Record<string, SpriteImg>, tinted: Record<string, SpriteImg> = {}): Atlas {
  return { get: (id: string, team?: string) => (team ? tinted[`${id}|${team}`] : base[id]) } as unknown as Atlas;
}

describe('GLSpriteAtlas (call recording)', () => {
  it('packs base sprites lazily, not at construction; white is on page 0', () => {
    const r = recordingGl();
    const base = { a: sheet(8, 8, 2) };
    const ga = new GLSpriteAtlas(r.gl, fakeAtlas(base), 64);
    expect(r.named('texSubImage2D')).toHaveLength(1); // the white texel only
    expect(ga.pages).toBe(1);
    expect(ga.white.uv).toHaveLength(4);
    ga.frameOf('a', 0);
    expect(r.named('texSubImage2D')).toHaveLength(2);
    ga.frameOf('a', 1);
    expect(r.named('texSubImage2D')).toHaveLength(2); // packed once
  });

  it('returns the uv of frame frame % frames inside the packed sheet, and null for an unknown id', () => {
    const r = recordingGl();
    const ga = new GLSpriteAtlas(r.gl, fakeAtlas({ a: sheet(8, 8, 2) }), 64);
    // white takes (0,0) with its padding, so the sheet is placed at x = 2, y = 0
    const f = ga.frameOf('a', 3)!;
    expect(f.uv).toEqual([10 / 64, 0, 18 / 64, 8 / 64]);
    expect([f.w, f.h, f.ax, f.ay]).toEqual([8, 8, 0, 0]);
    expect(ga.frameOf('nope', 0)).toBeNull();
  });

  it('starts its pages again, between frames only, when the atlas has dropped its people', () => {
    const r = recordingGl();
    const atlas = fakeAtlas({ a: sheet(8, 8, 1) });
    (atlas as any).generation = 0;
    const ga = new GLSpriteAtlas(r.gl, atlas, 64);
    ga.frameOf('a', 0);
    ga.newFrame();
    ga.frameOf('a', 0);
    expect(r.named('texSubImage2D')).toHaveLength(2); // white and the sheet: nothing changed
    (atlas as any).generation = 1;
    ga.newFrame();
    expect(r.named('deleteTexture')).toHaveLength(1);
    ga.frameOf('a', 0);
    expect(r.named('texSubImage2D')).toHaveLength(4); // both packed again
  });

  it('packs a tinted variant on first use and repacks when the base canvas is swapped', () => {
    const r = recordingGl();
    const base = { a: sheet(8, 8, 1) };
    const tinted = { 'a|red': sheet(8, 8, 1) };
    const ga = new GLSpriteAtlas(r.gl, fakeAtlas(base, tinted), 64);
    ga.frameOf('a', 0);
    ga.frameOf('a', 0, 'red');
    expect(r.named('texSubImage2D')).toHaveLength(3);
    ga.frameOf('a', 0, 'red');
    expect(r.named('texSubImage2D')).toHaveLength(3);
    base.a = sheet(8, 8, 1); // an override swaps the canvas
    ga.frameOf('a', 0);
    expect(r.named('texSubImage2D')).toHaveLength(4);
  });

  it('opens a new page when the first one is full', () => {
    const r = recordingGl();
    const base: Record<string, SpriteImg> = {};
    for (let i = 0; i < 40; i++) base[`s${i}`] = sheet(20, 20, 1);
    const ga = new GLSpriteAtlas(r.gl, fakeAtlas(base), 64);
    for (const id of Object.keys(base)) expect(ga.frameOf(id, 0)).not.toBeNull();
    expect(ga.pages).toBeGreaterThan(1);
  });

  it('reset adopts the new context, forgets the old placements and re-uploads on use', () => {
    const a = recordingGl();
    const ga = new GLSpriteAtlas(a.gl, fakeAtlas({ s: sheet(8, 8, 1) }), 64);
    ga.frameOf('s', 0);
    const b = recordingGl();
    ga.reset(b.gl);
    expect(a.named('deleteTexture')).toHaveLength(0);
    expect(b.named('texSubImage2D')).toHaveLength(1); // the white texel again
    ga.frameOf('s', 0);
    expect(b.named('texSubImage2D')).toHaveLength(2);
  });
});
