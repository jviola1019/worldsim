/**
 * Round 11 WebGL fix round 3: the camera of the last map mount, carried to the next mount only when it is the same world
 * on the other renderer (Settings → Renderer between two mounts). Any other open starts at the whole-world view.
 */

export interface CarriedView {
  /** worldKey of the world the view belongs to. */
  world: string;
  x: number;
  y: number;
  zoom: number;
  backend: string;
}

/** Identifies a world across saves: its creation time and seed (a save keeps both). */
export function worldKey(meta: { createdAt: number; seed: string }): string {
  return `${meta.createdAt}|${meta.seed}`;
}

let carried: CarriedView | null = null;

/** Records the view of a map mount that is ending. */
export function setCarriedView(view: CarriedView): void {
  carried = view;
}

/** The view to carry into a mount of `world` on `backend`, or null. Taking it spends it, whatever the answer. */
export function takeCarriedView(world: string, backend: string): CarriedView | null {
  const c = carried;
  carried = null;
  return c && c.world === world && c.backend !== backend ? c : null;
}

/** A new world opens at the whole-world view, not at the last camera. */
export function forgetCarriedCamera(): void {
  carried = null;
}
