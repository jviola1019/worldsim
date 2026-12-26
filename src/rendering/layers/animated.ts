/**
 * Round 11 Foundations, the renderer split: animated tiles (volcanoes, fires, the smoke and sprites of working
 * buildings). Moved from renderer.ts unchanged.
 */
import type { Sim } from '../../sim/context';
import { hash3 } from '../../core/rng';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { isDetailTile, streetsOn } from '../cityBlocks';
import { DETAIL } from '../cityLayer';
import { workShift } from '../fields';
import { HAZARD } from '../../world/tilemap';
import { B, type BuildingKey } from '../../civilizations/buildingTypes';
import type { Layer, View } from './types';
import type { DrawSink } from './sink';
import { frameIdx } from './util';
import { tileEraGroup } from '../art/eraTheme';
import { closeBuildingId } from '../art/closeArt';
import { flamesAt } from '../flames';

export class AnimatedLayer implements Layer<DrawSink> {
  private vents: number[] = [];

  constructor(public sim: Sim, public atlas: Atlas) {
    this.setSim(sim);
  }

  setSim(sim: Sim): void {
    this.sim = sim;
    this.vents = [];
    const m = sim.w.map;
    for (let i = 0; i < m.n; i++) if (m.hazard[i] & HAZARD.VENT) this.vents.push(i);
  }

  draw(out: DrawSink, view: View): void {
    const m = this.sim.w.map;
    const [x0, y0, x1, y1] = view.vis;
    for (const i of this.vents) {
      const x = i % m.w;
      const y = (i / m.w) | 0;
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      if (view.closeAlpha > 0) out.spriteScaled('close.volcano', x * TILE + 4, y * TILE + 8, frameIdx(view, 3, i), undefined, false, 1 / DETAIL);
      else out.sprite('mtn.volcano', x * TILE + 4, y * TILE + 7, frameIdx(view, 3, i));
    }
    const fires = this.sim.cache.fires as Set<number> | undefined;
    if (fires?.size) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { // from back to front
      const i = y * m.w + x;
      if (fires.has(i)) for (const f of flamesAt(x, y, m.fire[i], view.tier === 'close')) out.sprite(f.id, x * TILE + f.dx, y * TILE + f.dy, frameIdx(view, 8, f.seed), undefined, f.flip, false, f.k);
    }
    // animated & smoking buildings
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * m.w + x;
        const b = m.bld[i];
        if (!b) continue;
        if (b === B.FACTORY || b === B.POWER_FOSSIL || b === B.STEEL_MILL || b === B.REFINERY || b === B.SMITHY) {
          if (view.closeAlpha > 0 && isDetailTile(m, i)) continue; // where the close blocks draw (at their fade), they have their own chimney wisps (cityDetail)
          if (view.quality === 'low') continue; // Low: no smoke from working buildings
          const f = frameIdx(view, 3, hash3(x, y, 5) % 4);
          out.sprite(b === B.SMITHY ? 'fx.smoke' : 'fx.smoke_dark', x * TILE + 5, y * TILE - 4 - (f % 4), f);
        } else if (b === B.MILL || b === B.WIND || b === B.OIL_WELL || b === B.CAMP || b === B.CONSTRUCTION || b === B.DATA_CENTER) {
          const tier = m.bldFlags[i] & 7;
          const key = { [B.MILL]: 'MILL', [B.WIND]: 'WIND', [B.OIL_WELL]: 'OIL_WELL', [B.CAMP]: 'CAMP', [B.CONSTRUCTION]: 'CONSTRUCTION', [B.DATA_CENTER]: 'DATA_CENTER' }[b] as BuildingKey;
          if (view.closeAlpha > 0 && (isDetailTile(m, i) || closeBuildingId(this.atlas, key, tier, 'front'))) continue; // up close the block or the hand-drawn building is baked in
          const id = this.atlas.buildingId(key, tier);
          const spr = id ? this.atlas.get(id) : undefined;
          if (id && spr && spr.frames > 1) {
            const own = m.owner[i] ? this.sim.w.civs.get(m.owner[i])?.color : undefined;
            const st = b === B.OIL_WELL ? streetsOn(this.sim, i) : null, at = workShift(m, i, !!st && st.e + st.s > 0); // where the map layer drew it
            out.sprite(id, x * TILE + 4 + Math.round(at.x / 4), y * TILE + 7 + Math.round(at.y / 4), frameIdx(view, spr.fps, x + y), own, false, false, 1, tileEraGroup(this.sim, i));
          }
        }
      }
  }
}
