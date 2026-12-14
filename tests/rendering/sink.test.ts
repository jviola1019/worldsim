/**
 * Round 11 WebGL step 1: CanvasSink must make the same 2D context calls as the direct code it replaces.
 * A recording ctx logs every call and property write; the stub atlas runs the real Atlas.draw over a fake sprite.
 */
import { describe, it, expect } from 'vitest';
import { Atlas } from '../../src/rendering/atlas';
import { CanvasSink } from '../../src/rendering/layers/sink';

type Log = unknown[][];

/** A ctx that records every method call and every property write, in order. */
function recorder(): { ctx: any; log: Log } {
  const log: Log = [];
  const ctx: any = {
    save: () => log.push(['save']),
    restore: () => log.push(['restore']),
    translate: (x: number, y: number) => log.push(['translate', x, y]),
    scale: (x: number, y: number) => log.push(['scale', x, y]),
    drawImage: (...a: unknown[]) => log.push(['drawImage', ...a]),
    fillRect: (...a: unknown[]) => log.push(['fillRect', ...a]),
  };
  let alpha = 1, fill = '#000';
  Object.defineProperty(ctx, 'globalAlpha', { get: () => alpha, set: (v) => { alpha = v; log.push(['globalAlpha', v]); } });
  Object.defineProperty(ctx, 'fillStyle', { get: () => fill, set: (v) => { fill = v; log.push(['fillStyle', v]); } });
  return { ctx, log };
}

/** A real Atlas.draw over a stub sprite (node has no canvas): the draw logic under test is the real one. */
const SPRITE = { canvas: {}, w: 4, h: 4, frames: 2, ax: 1, ay: 3, fps: 4, fw: 1, fh: 1, team: true };
function stubAtlas(): Atlas {
  return { get: () => SPRITE, has: () => true, draw: Atlas.prototype.draw } as unknown as Atlas;
}

/** The drawScaled that layers/util.ts had before this step, kept here as the reference. */
function oldDrawScaled(ctx: any, atlas: Atlas, id: string, x: number, y: number, frame: number, color: string | undefined, flip: boolean, k: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  atlas.draw(ctx, id, 0, 0, frame, color, flip);
  ctx.restore();
}

describe('CanvasSink', () => {
  it('sprite with a scale makes the same ctx calls as atlas.draw', () => {
    const atlas = stubAtlas();
    const a = recorder(), b = recorder();
    new CanvasSink(a.ctx, atlas).sprite('a', 3.4, 5.6, 1, '#f00', true, true, 2);
    atlas.draw(b.ctx, 'a', 3.4, 5.6, 1, '#f00', true, true, 2);
    expect(a.log.length).toBeGreaterThan(0);
    expect(a.log).toEqual(b.log);
  });

  it('sprite with scale 1 is the rounded direct path of atlas.draw', () => {
    const atlas = stubAtlas();
    const a = recorder(), b = recorder();
    new CanvasSink(a.ctx, atlas).sprite('a', 3.4, 5.6);
    atlas.draw(b.ctx, 'a', 3.4, 5.6);
    expect(a.log).toEqual(b.log);
    expect(a.log).toEqual([['drawImage', SPRITE.canvas, 0, 0, 4, 4, Math.round(3.4) - 1, Math.round(5.6) - 3, 4, 4]]);
  });

  it('spriteScaled with k = 1 at a fractional x equals the old drawScaled (no rounding of x)', () => {
    const atlas = stubAtlas();
    const a = recorder(), b = recorder();
    new CanvasSink(a.ctx, atlas).spriteScaled('a', 3.4, 5.6, 1, '#f00', true, 1);
    oldDrawScaled(b.ctx, atlas, 'a', 3.4, 5.6, 1, '#f00', true, 1);
    expect(a.log).toEqual(b.log);
    // and it differs from the rounded direct path, so this pins the exact behaviour
    const c = recorder();
    atlas.draw(c.ctx, 'a', 3.4, 5.6, 1, '#f00', true, false, 1);
    expect(a.log).not.toEqual(c.log);
  });

  it('spriteScaled with k = 0.5 equals the old drawScaled', () => {
    const atlas = stubAtlas();
    const a = recorder(), b = recorder();
    new CanvasSink(a.ctx, atlas).spriteScaled('a', 10.25, 2.75, 0, undefined, false, 0.5);
    oldDrawScaled(b.ctx, atlas, 'a', 10.25, 2.75, 0, undefined, false, 0.5);
    expect(a.log).toEqual(b.log);
  });

  it('image is one drawImage with the nine arguments', () => {
    const { ctx, log } = recorder();
    const src = {} as HTMLCanvasElement;
    new CanvasSink(ctx, stubAtlas()).image(src, 0, 0, 8, 6, 1, 2, 3, 4);
    expect(log).toEqual([['drawImage', src, 0, 0, 8, 6, 1, 2, 3, 4]]);
  });

  it('rect sets fillStyle and calls fillRect', () => {
    const { ctx, log } = recorder();
    new CanvasSink(ctx, stubAtlas()).rect(1, 2, 3, 4, '#0f0');
    expect(log).toEqual([['fillStyle', '#0f0'], ['fillRect', 1, 2, 3, 4]]);
  });

  it('alpha sets ctx.globalAlpha', () => {
    const { ctx, log } = recorder();
    const sink = new CanvasSink(ctx, stubAtlas());
    sink.alpha = 0.5;
    expect(ctx.globalAlpha).toBe(0.5);
    expect(sink.alpha).toBe(0.5);
    expect(log).toEqual([['globalAlpha', 0.5]]);
  });
});
