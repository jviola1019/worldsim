/** The name of a disaster, shown on the map for a few seconds ("Flood", "Solar storm"). The news feed is the text for screen readers. */
import type { VisualFx } from '../sim/context';
import { TILE, type Camera } from './camera';
import { DISASTER_ART } from './disasters/art';

export const LABEL_SECONDS = 4;
const MOST = 3, HEIGHT = 22, PAD = 8, NEAR = 4; // labels at once; px; px; tiles within which the same name is one disaster
export const PLATE = '#0d1424', PLATE_ALPHA = 0.88, WORDS = '#f8e889', EDGE = '#e8762b';

/** A label in CSS px: the middle of its bottom edge, and its size. */
export interface NameLabel { text: string; x: number; y: number; w: number; h: number }
interface Named { text: string; x: number; y: number; r: number; under: number; since: number }

export class DisasterNames {
  private seen = new WeakSet<VisualFx>();
  private list: Named[] = []; // newest first

  /** The labels at time `t` (s), below `inset` (px hidden under the top bar). `width` measures a text. */
  labels(fx: readonly VisualFx[], t: number, cam: Camera, inset: number, width: (text: string) => number): NameLabel[] {
    this.list = this.list.filter((n) => t - n.since < LABEL_SECONDS);
    for (const f of fx) {
      if (!f.label || this.seen.has(f)) continue;
      this.seen.add(f);
      if (!this.list.some((n) => n.text === f.label && Math.hypot(n.x - f.x, n.y - f.y) <= NEAR)) this.list.unshift({ text: f.label, x: f.x, y: f.y, r: f.ring ?? 1, under: f.path || DISASTER_ART[f.kind]?.up > 1.5 ? DISASTER_ART[f.kind].down : 0, since: t });
    }
    const out: NameLabel[] = [], top = Math.min(inset, cam.viewH / 2) + HEIGHT + 6;
    for (const n of this.list) {
      const w = width(n.text) + 2 * PAD;
      let x = cam.viewW / 2, y = top;
      if (n.x >= 0) {
        const [cx, cy] = cam.worldToScreen((n.x + 0.5) * TILE, (n.y + 0.5) * TILE), r = n.r * TILE * cam.zoom;
        if (cx + r < 0 || cx - r > cam.viewW || cy + r < 0 || cy - r > cam.viewH) continue;
        x = Math.max(w / 2 + 4, Math.min(cam.viewW - w / 2 - 4, cx));
        y = Math.max(top, Math.min(cam.viewH - 4, n.under ? cy + r * n.under + HEIGHT : cy - r - 4)); // a towering cloud or a tornado carries its name at its foot
      }
      while (out.some((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - y) < HEIGHT + 2)) y += HEIGHT + 2; // under the one before
      if (y > cam.viewH) continue;
      out.push({ text: n.text, x, y, w, h: HEIGHT });
      if (out.length === MOST) break;
    }
    return out;
  }
}
