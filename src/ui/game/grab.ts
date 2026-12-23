/** God hand: starts the grab animation. It sits in the UI because rendering may not push effects (boundary.test.ts). */
import type { Simulation } from '../../sim/simulation';
import { addFx } from '../../sim/context';
import { grabSpot, GRAB_SECONDS } from '../../rendering/handPose';

/** Plays the grab for a map tap's selection, if it grabs. There is one hand: a new grab replaces one still playing. */
export function playGrab(sim: Simulation, tool: string, sel: { kind: string; id: number } | null, tx: number, ty: number): void {
  const at = grabSpot(sim, tool, sel, tx, ty);
  if (!at) return;
  const old = sim.fx.findIndex((f) => f.kind === 'fx.grab');
  if (old >= 0) sim.fx.splice(old, 1);
  addFx(sim, 'fx.grab', at.x, at.y, GRAB_SECONDS);
}
