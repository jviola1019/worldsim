/** Undo for terrain-editing strokes: snapshots of each touched tile before the first change. */
import type { Sim } from '../sim/context';
import { markTileUrgent, markOverlay, setVeg } from '../sim/context';
import { computeHydrology } from '../world/worldgen';
import { mapShape } from '../world/mapShapes';

interface TileSnap {
  i: number;
  elev: number;
  terrain: number;
  moist: number;
  fert: number;
  veg: number;
  dep: number;
  depAmt: number;
  temp: number;
}

export class UndoStack {
  private strokes: Map<number, TileSnap>[] = [];
  private current: Map<number, TileSnap> | null = null;
  max = 20;

  begin(): void {
    this.current = new Map();
  }

  record(sim: Sim, i: number): void {
    if (!this.current || this.current.has(i)) return;
    const m = sim.w.map;
    this.current.set(i, { i, elev: m.elev[i], terrain: m.terrain[i], moist: m.moist[i], fert: m.fert[i], veg: m.veg[i], dep: m.dep[i], depAmt: m.depAmt[i], temp: m.temp[i] });
  }

  end(): void {
    if (this.current && this.current.size) {
      this.strokes.push(this.current);
      if (this.strokes.length > this.max) this.strokes.shift();
    }
    this.current = null;
  }

  /** Run a whole-map derived update and record, into the last stroke, the prior state of tiles it changed. */
  captureDerived(sim: Sim, fn: () => void): void {
    const m = sim.w.map;
    const before = m.terrain.slice();
    const elevBefore = m.elev.slice(); // hydrology also fills shallow pits (raises elevation)
    fn();
    const last = this.strokes[this.strokes.length - 1];
    if (!last) return;
    for (let i = 0; i < m.n; i++) {
      if ((m.terrain[i] === before[i] && m.elev[i] === elevBefore[i]) || last.has(i)) continue;
      last.set(i, { i, elev: elevBefore[i], terrain: before[i], moist: m.moist[i], fert: m.fert[i], veg: m.veg[i], dep: m.dep[i], depAmt: m.depAmt[i], temp: m.temp[i] });
    }
  }

  get canUndo(): boolean {
    return this.strokes.length > 0;
  }

  undo(sim: Sim): boolean {
    const s = this.strokes.pop();
    if (!s) return false;
    const m = sim.w.map;
    for (const t of s.values()) {
      m.elev[t.i] = t.elev;
      m.terrain[t.i] = t.terrain;
      m.moist[t.i] = t.moist;
      m.fert[t.i] = t.fert;
      setVeg(sim, t.i, t.veg);
      m.dep[t.i] = t.dep;
      m.depAmt[t.i] = t.depAmt;
      m.temp[t.i] = t.temp;
      markTileUrgent(sim, t.i);
      markOverlay(sim, t.i);
    }
    afterTerrainEdit(sim); // rivers/lakes and terrain-derived plans must follow the restored land
    return true;
  }
}

/**
 * Shared follow-up after any terrain edit (a finished stroke or an undo): recompute rivers and lakes,
 * drop terrain-derived plans (site surveys, routes) and redraw everything.
 */
export function afterTerrainEdit(sim: Sim): void {
  computeHydrology(sim.w.map, sim.w.meta.gen.rivers, mapShape(sim.w.meta.gen.shape).lakeMinMoist);
  sim.terrainVersion++;
  for (const s of sim.w.settlements.values()) {
    s.sites = undefined;
    s.routes = undefined;
  }
  for (let k = 0; k < sim.chunkDirty.length; k++) { sim.chunkDirty[k] = 1; sim.chunkUrgent[k] = 1; }
}
