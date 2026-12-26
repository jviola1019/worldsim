/**
 * The stage of the painted disasters: each running disaster has one small canvas in world space. It gets a new picture a
 * few times a second, only the part in view, at the pixel size of the map around it. All painting together takes a fixed
 * share of a frame: a picture that needs longer is finished in the next frames, and the last whole one stays until then.
 */
import type { VisualFx } from '../../sim/context';
import type { TileMap } from '../../world/tilemap';
import { TILE, type Camera } from '../camera';
import type { Tier, View } from '../layers/types';
import type { Rect } from '../fxLayout';
import { DISASTER_ART, type DisasterArt } from './art';
import { coldBands } from './aurora';
import { landOf } from './land';
import type { Land, Scene } from './scene';

export const PICTURES_PER_SECOND = 8;
/** Time for painting in one frame, ms. Below 30 frames a second it grows with the frame, so that a slow device still sees its disasters move. */
export const PAINT_MS = 3;
export const MAX_CELLS = 70000;
/** The limit for a picture that is painted once and stays. */
export const STEADY_CELLS = 200000;

/** Where a picture lies: its corner in world px, its size in cells and the world px of a cell. */
export interface Win { x0: number; y0: number; w: number; h: number; cell: number }

export const isPainted = (kind: string): boolean => kind in DISASTER_ART;

/** Where a disaster is painted: its centre and radius in world px (for a band of lights: its lower end and its height). */
export type Place = Pick<Scene, 'cx' | 'cy' | 'r' | 'path'>;

/** The places of a disaster: one, or for the northern lights the cold ends of the map. */
export const placesOf = (f: Pick<VisualFx, 'kind' | 'x' | 'y' | 'ring' | 'data' | 'path'>, m: TileMap): Place[] =>
  DISASTER_ART[f.kind].bands
    ? coldBands(m).map(([a, b]) => ({ cx: (m.w * TILE) / 2, cy: b * TILE, r: (b - a) * TILE }))
    : [{ cx: f.x * TILE + TILE / 2, cy: f.y * TILE + TILE / 2, r: Math.max(1, f.ring ?? f.data ?? 1) * TILE, path: f.path?.map((v) => v * TILE + TILE / 2) }];

/** The box a disaster can draw in, world px. Only a tall one may rise above the top of the map. */
export function boxOf(art: DisasterArt, s: Place, m: { w: number; h: number }): Rect {
  let x0 = s.cx - s.r * art.side, x1 = s.cx + s.r * art.side, y0 = s.cy - s.r * art.up, y1 = s.cy + s.r * art.down;
  if (s.path?.length) { // a tornado: its whole path, with room for the funnel
    const xs = s.path.filter((_, i) => i % 2 === 0), ys = s.path.filter((_, i) => i % 2 === 1);
    x0 = Math.min(...xs) - 26; x1 = Math.max(...xs) + 26; y0 = Math.min(...ys) - 46; y1 = Math.max(...ys) + 8;
  }
  return { x0: Math.max(0, x0), y0: Math.max(art.tall ? -Infinity : 0, y0), x1: Math.min(m.w * TILE, x1), y1: Math.min(m.h * TILE, y1) };
}

/** The part of the box in view, in cells: a quarter world px up close (a house pixel), one at medium zoom, more from afar or when it is too big. */
export function windowOf(box: Rect, view: Rect, tier: Tier, zoom: number, most = MAX_CELLS): Win | null {
  const mx = (view.x1 - view.x0) * 0.12, my = (view.y1 - view.y0) * 0.12;
  const x0 = Math.max(box.x0, view.x0 - mx), x1 = Math.min(box.x1, view.x1 + mx), y0 = Math.max(box.y0, view.y0 - my), y1 = Math.min(box.y1, view.y1 + my);
  if (x1 <= x0 || y1 <= y0 || x1 <= view.x0 || x0 >= view.x1 || y1 <= view.y0 || y0 >= view.y1) return null;
  let cell = tier === 'close' ? 0.25 : 1;
  while (cell * zoom < 1 || ((x1 - x0) / cell + 1) * ((y1 - y0) / cell + 1) > most) cell *= 2;
  const cx = Math.ceil(x0 / cell), cy = Math.ceil(y0 / cell);
  return { x0: cx * cell, y0: cy * cell, w: Math.max(1, Math.floor(x1 / cell) - cx), h: Math.max(1, Math.floor(y1 / cell) - cy), cell };
}

/** Whether a painted window still shows everything of the box that is in view, at the wanted pixel size. */
const covers = (a: Win, b: Win, box: Rect, view: Rect): boolean =>
  a.cell === b.cell && a.x0 <= Math.max(box.x0, view.x0) + a.cell && a.y0 <= Math.max(box.y0, view.y0) + a.cell
  && a.x0 + a.w * a.cell >= Math.min(box.x1, view.x1) - a.cell && a.y0 + a.h * a.cell >= Math.min(box.y1, view.y1) - a.cell;

/** Paints rows `from` to `to` of a window and returns the next row; stops early once `late` says so. */
function paintRows(colour: ReturnType<DisasterArt['paint']>, { x0, y0, w, h, cell }: Win, out: Uint32Array, from: number, late?: () => boolean): number {
  let j = from;
  for (const half = cell / 2; j < h && !(j > from && late?.()); j++) {
    const y = y0 + j * cell + half;
    for (let i = 0, k = j * w; i < w; i++, k++) out[k] = colour(x0 + i * cell + half, y);
  }
  return j;
}

/** A whole picture at once. */
export const paintWindow = (art: DisasterArt, s: Scene, land: Land, win: Win, out: Uint32Array): number => paintRows(art.paint(s, land), win, out, 0);

/** The scene of a running disaster at progress p, at one of its places. */
export const sceneOf = (f: VisualFx, p: number, m: TileMap, cell = 1, place = placesOf(f, m)[0]): Scene => ({ ...place, p, t: p * f.dur, cell, south: place.cy > (m.h * TILE) / 2 });

/** A picture being painted: its next row and the moment it shows. */
interface Job { win: Win; img: ImageData; out: Uint32Array; colour: ReturnType<DisasterArt['paint']>; row: number; index: number }
interface Slot { place: Place; land: Land; box: Rect; canvas?: HTMLCanvasElement; win?: Win; index: number; painted: number; want?: Win; wantIndex: number; p: number; job?: Job }

const viewRect = (cam: Camera): Rect => { const [x0, y0] = cam.screenToWorld(0, 0), [x1, y1] = cam.screenToWorld(cam.viewW, cam.viewH); return { x0, y0, x1, y1 }; };

export class DisasterStage {
  private slots = new WeakMap<VisualFx, Slot[]>();
  /** Pictures painted so far (a test hook). */
  pictures = 0;

  constructor(private now: () => number = () => performance.now(), private painted?: (c: HTMLCanvasElement) => void) {}

  /** Before the effects are drawn: paints for its share of the frame, the disaster that has waited longest first (a new one before all). */
  prepare(m: TileMap, all: readonly VisualFx[], view: View): void {
    const fx = all.filter((f) => isPainted(f.kind));
    if (!fx.length) return;
    const seen = viewRect(view.cam), due: { f: VisualFx; slot: Slot }[] = [];
    for (const f of fx) {
      const art = DISASTER_ART[f.kind];
      const p = view.reduceMotion && !art.steady ? art.still : Math.max(0, 1 - f.t / f.dur);
      let slots = this.slots.get(f);
      if (!slots) {
        slots = placesOf(f, m).map((place) => {
          const box = boxOf(art, place, m);
          return { place, box, land: landOf(m, box.x0, Math.max(0, box.y0), box.x1, box.y1, f.tiles), index: -1, painted: -1, wantIndex: 0, p };
        });
        this.slots.set(f, slots);
      }
      for (const slot of slots) {
        slot.p = p;
        slot.want = windowOf(slot.box, seen, view.tier, view.cam.zoom, art.steady && view.quality !== 'low' ? STEADY_CELLS : MAX_CELLS) ?? undefined;
        if (!slot.want) { slot.job = undefined; continue; }
        slot.wantIndex = view.reduceMotion || art.steady ? -2 : Math.floor(p * f.dur * PICTURES_PER_SECOND);
        if (slot.job && !covers(slot.job.win, slot.want, slot.box, seen)) slot.job = undefined; // the view moved on: start again
        if (slot.job || slot.index !== slot.wantIndex || !slot.win || !covers(slot.win, slot.want, slot.box, seen)) due.push({ f, slot });
      }
    }
    if (!due.length) return;
    due.sort((a, b) => a.slot.painted - b.slot.painted);
    const end = this.now() + PAINT_MS * Math.max(1, view.dt * 30), late = () => this.now() >= end;
    for (const { f, slot } of due) {
      const job = (slot.job ??= this.begin(m, f, slot));
      job.row = paintRows(job.colour, job.win, job.out, job.row, late);
      if (job.row >= job.win.h) this.finish(slot, job, view.t);
      if (late()) return;
    }
  }

  private begin(m: TileMap, f: VisualFx, slot: Slot): Job {
    const win = slot.want!, img = new ImageData(win.w, win.h);
    return { win, img, out: new Uint32Array(img.data.buffer), colour: DISASTER_ART[f.kind].paint(sceneOf(f, slot.p, m, win.cell, slot.place), slot.land), row: 0, index: slot.wantIndex };
  }

  private finish(slot: Slot, { win, img, index }: Job, at: number): void {
    const c = (slot.canvas ??= document.createElement('canvas'));
    if (c.width !== win.w || c.height !== win.h) { c.width = win.w; c.height = win.h; }
    c.getContext('2d')!.putImageData(img, 0, 0);
    this.painted?.(c);
    slot.win = win; slot.index = index; slot.painted = at; slot.job = undefined;
    this.pictures++;
  }

  /** The latest pictures in view, for a layer that draws them itself. */
  shownOf(f: VisualFx): { canvas: HTMLCanvasElement; win: Win }[] {
    return (this.slots.get(f) ?? []).filter((s) => s.canvas && s.win && s.want).map((s) => ({ canvas: s.canvas!, win: s.win! }));
  }

  /** Draws the latest picture (world transform set). Returns the box of a tall one, whose name labels fade. */
  draw(ctx: CanvasRenderingContext2D, f: VisualFx): Rect | null {
    let shown: Rect | null = null;
    for (const s of this.slots.get(f) ?? []) {
      if (!s.canvas || !s.win || !s.want) continue;
      ctx.drawImage(s.canvas, s.win.x0, s.win.y0, s.win.w * s.win.cell, s.win.h * s.win.cell);
      shown = s.box;
    }
    return DISASTER_ART[f.kind].tall ? shown : null;
  }

  /** The picture a disaster shows (a test hook: it changes while it moves). */
  pictureOf(f: VisualFx): number { return this.slots.get(f)?.find((s) => s.win)?.index ?? -1; }
}
