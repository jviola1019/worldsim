/**
 * Round 11 Foundations, the renderer split: the traffic derived from real infrastructure and trade (ships on sea
 * routes, trains, street traffic, aircraft, rockets) and the weather (rain and snow where the climate is wet).
 * Moved from renderer.ts unchanged.
 */
import type { Sim } from '../../sim/context';
import { hash3 } from '../../core/rng';
import { lowSkips } from '../quality';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { trafficOf, roadBonusOf } from '../../economy/traffic';
import { vehicleSprite, housingStyleForEthos, PORTER } from '../art/select';
import { agentLook } from '../looks';
import { strideAt } from '../stroll';
import { BlockPlans, motionTime, DETAIL } from '../cityLayer';
import { streetPoint } from '../cityBlocks';
import { B, eraToTier } from '../../civilizations/buildingTypes';
import type { Layer, View } from './types';
import { frameIdx, personScaleOf, vehicleScaleOf } from './util';
import type { DrawSink } from './sink';

export class TrafficLayer implements Layer<DrawSink> {
  constructor(public sim: Sim, public atlas: Atlas, private plans: BlockPlans) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  /** Vehicles drawn from real infrastructure: trains on built railways, cars on highways, ships on sea routes, aircraft between airports. */
  draw(out: DrawSink, view: View): void {
    const tilePx = view.tilePx;
    if (tilePx < 4) return;
    const vis = view.vis;
    const time = motionTime(view.t, view.reduceMotion); // under reduce motion: steps once a second
    const w = this.sim.w;
    const m = w.map, k1 = vehicleScaleOf(view);
    // ships along active sea trade routes
    for (const r of w.routes.values()) {
      if (!r.active || r.mode !== 'sea' || r.volume <= 0 || r.path.length < 2) continue;
      const civ = w.civs.get(r.civA);
      const ships = Math.min(3, 1 + Math.floor(Math.log10(r.volume + 1) / 2));
      for (let k = 0; k < ships; k++) {
        const t = ((time * 0.6 + k * 17 + r.id * 3) % r.path.length + r.path.length) % r.path.length;
        const i = r.path[Math.floor(t)];
        const x = m.xOf(i);
        const y = m.yOf(i);
        if (x < vis[0] || x > vis[2] || y < vis[1] || y > vis[3] || !m.isWater(i)) continue;
        const naval = civ?.caps.navalTier ?? 3;
        const id = naval >= 6 ? 'veh.cargo' : naval >= 5 ? 'veh.steamship' : naval >= 4 ? 'veh.galleon' : 'veh.cog';
        out.sprite(id, x * TILE + 4, y * TILE + 6, frameIdx(view, 3), civ?.color, false, false, k1);
      }
    }
    if (tilePx < 7) return;
    // trains and cars near settlements with railways/highways
    for (const s of w.settlements.values()) {
      if (s.x < vis[0] - 8 || s.x > vis[2] + 8 || s.y < vis[1] - 8 || s.y > vis[3] + 8) continue;
      const civ = w.civs.get(s.civId);
      if (!civ) continue;
      if (civ.caps.railTier >= 1 && s.bld[B.STATION]) {
        const train = vehicleSprite('rail', civ.caps, eraToTier(civ.era), s.id) ?? 'veh.train_steam';
        const t = time * 0.8 + s.id;
        const dx = Math.cos(t * 0.3) * s.radius;
        const ri = m.idx(Math.max(0, Math.min(m.w - 1, Math.round(s.x + dx))), s.y);
        if (m.railTier(ri)) out.sprite(train, (s.x + dx) * TILE, s.y * TILE + 5, frameIdx(view, 4), civ.color, Math.sin(t * 0.3) > 0, false, k1);
      }
      // street traffic of the era: porters and carts, horses and buggies, trams, cars and buses, hovercars
      if (civ.caps.roadTier >= 1 && s.pop > 2000 && !view.reduceMotion) {
        // round 7: as many vehicles as the city's traffic load implies (demand over street capacity, traffic.ts)
        const load = Math.min(1.5, trafficOf(s, civ, roadBonusOf(m, s)).load);
        const cars = Math.min(8, Math.max(1, Math.round(Math.log10(s.pop) * (0.4 + load))));
        const perBlock = 1 + Math.round(2 * load);
        const tier = eraToTier(civ.era);
        const style = housingStyleForEthos(civ.ethos?.key);
        for (let k = 0; k < cars; k++) {
          if (view.quality === 'low' && lowSkips(hash3(s.id, k, 37))) continue;
          const t = time * 0.5 + k * 1.7 + s.id;
          const x = s.x + Math.cos(t) * (1 + (k % 3));
          const y = s.y + Math.sin(t * 0.7) * (1 + (k % 2));
          const i = m.idx(Math.max(0, Math.min(m.w - 1, Math.round(x))), Math.max(0, Math.min(m.h - 1, Math.round(y))));
          const kind = vehicleSprite('road', civ.caps, tier, s.id * 7 + k, style), porter = kind === PORTER;
          const veh = porter ? agentLook('porter', s.id * 7 + k, civ.cultureId, tier, civ.species) : kind;
          const frame = porter ? strideAt(view.t, k) : frameIdx(view, 4, k);
          if (!veh || !(m.roadTier(i) || m.bld[i])) continue;
          if (view.tier !== 'close') {
            out.spriteScaled(veh, x * TILE, y * TILE, frame, civ.color, Math.sin(t) > 0, porter ? 0.36 : 0.5);
            continue;
          }
          // close-up: in the lanes of the city's streets, at street scale
          for (let q = 0; q < perBlock; q++) {
            const hh = hash3(s.id, k * 3 + q, 31);
            const plan = this.plans.at(this.sim, i);
            const p = plan && streetPoint(plan, hh, time * 0.05 * (1 + (hh % 2)) + (hh % 89) / 89, true);
            if (!p) continue;
            const tx = m.xOf(i), ty = m.yOf(i);
            out.spriteScaled(veh, tx * TILE + p.x / DETAIL, ty * TILE + (p.y + 1) / DETAIL, frame, civ.color, p.horiz ? (hh & 1) === 1 : false, porter ? personScaleOf(view) : k1);
          }
        }
      }
      if (civ.caps.airTier >= 2 && s.bld[B.AIRPORT]) {
        const t = (time * 0.05 + s.id * 0.37) % 1;
        const x = s.x + (t - 0.5) * 40;
        const y = s.y - 6 + Math.sin(t * 6) * 2;
        out.sprite(vehicleSprite('air', civ.caps, eraToTier(civ.era), s.id) ?? 'veh.biplane', x * TILE, y * TILE, frameIdx(view, 6), civ.color, false, false, k1);
      }
      if (civ.caps.spaceTier >= 1 && s.bld[B.SPACEPORT]) {
        const cycle = (time * 0.1 + s.id) % 6;
        if (cycle < 1.5) out.sprite('veh.rocket', (s.x + 1) * TILE, s.y * TILE - cycle * 60, frameIdx(view, 8), civ.color, false, false, k1);
      }
    }
  }

  /** Rain/snow where regional anomalies are strongly wet (real climate state). */
  drawWeather(ctx: CanvasRenderingContext2D, view: View): void {
    if (view.tilePx < 6) return;
    const { atlas } = this;
    const c = this.sim.w.climate;
    const m = this.sim.w.map;
    const [x0, y0, x1, y1] = view.vis;
    for (let k = 0; k < 60; k++) {
      const x = x0 + (hash3(k, 1, 7) % Math.max(1, x1 - x0 + 1));
      const yBase = y0 + (hash3(k, 2, 7) % Math.max(1, y1 - y0 + 1));
      const cell = ((yBase / c.cellSize) | 0) * c.cellsX + ((x / c.cellSize) | 0);
      if ((c.rain[cell] ?? 0) < 0.45) continue;
      const fall = ((motionTime(view.t, view.reduceMotion) * 30 + hash3(k, 3, 7)) % 24) - 12;
      const i = m.idx(Math.min(m.w - 1, x), Math.min(m.h - 1, yBase));
      atlas.draw(ctx, m.temp[i] < 0 ? 'fx.snow' : 'fx.rain', x * TILE + (k % 8), yBase * TILE + fall);
    }
  }
}
