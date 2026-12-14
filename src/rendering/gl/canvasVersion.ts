/**
 * Per-canvas version and dirty rect for the WebGL composite: each bake site calls markPainted after it paints, and the
 * GL side re-uploads only what takeDirty reports. Rects are in the canvas's own pixels. Kept outside the canvases
 * (a WeakMap) so no canvas type or DOM property changes.
 */
export interface DirtyRect { x: number; y: number; w: number; h: number }

interface Entry { version: number; dirty: DirtyRect | 'all' | null }
const entries = new WeakMap<HTMLCanvasElement, Entry>();

function entryOf(c: HTMLCanvasElement): Entry {
  let e = entries.get(c);
  if (!e) entries.set(c, (e = { version: 0, dirty: null }));
  return e;
}

/** Record a paint: the given rect, or the whole canvas when no rect is given. */
export function markPainted(c: HTMLCanvasElement, rect?: DirtyRect): void {
  const e = entryOf(c);
  e.version++;
  if (!rect) e.dirty = 'all';
  else if (e.dirty === null) e.dirty = { ...rect };
  else if (e.dirty !== 'all') {
    const d = e.dirty;
    const x0 = Math.min(d.x, rect.x), y0 = Math.min(d.y, rect.y);
    const x1 = Math.max(d.x + d.w, rect.x + rect.w), y1 = Math.max(d.y + d.h, rect.y + rect.h);
    e.dirty = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
}

/** How many paints the canvas has had (0 for a canvas never marked). */
export function versionOf(c: HTMLCanvasElement): number {
  return entries.get(c)?.version ?? 0;
}

/** The union of rects marked since the last take, 'all' if any mark had no rect, null if none. Clears the marks. */
export function takeDirty(c: HTMLCanvasElement): DirtyRect | 'all' | null {
  const e = entries.get(c);
  if (!e) return null;
  const d = e.dirty;
  e.dirty = null;
  return d;
}
