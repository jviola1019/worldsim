/**
 * Round 11 Foundations, the renderer split: the living things and the agents. Ambient townsfolk and the real people of
 * the close-up, herds, bands, agents (caravans, settlers, migrants), armies and monsters. Moved from renderer.ts
 * unchanged. Ambient walkers and vehicles are VISUAL representations of real state, not simulated individuals.
 */
import type { Sim } from '../../sim/context';
import { hash3 } from '../../core/rng';
import type { Atlas } from '../atlas';
import { TILE, type Camera } from '../camera';
import { BlockPlans, DETAIL } from '../cityLayer';
import { streetPoint } from '../cityBlocks';
import { personSprite, personSize, workSprite, peopleOf, crowdSize, herdShown, notablesBySettlement, readableScale } from '../closeup';
import { flagCanvas } from '../flag';
import { SPECIES_BY_KEY, MONSTERS } from '../../ecology/species';
import { eraToTier } from '../../civilizations/buildingTypes';
import type { View } from './types';
import { frameIdx, unitScaleOf, vehicleScaleOf } from './util';
import type { DrawSink } from './sink';
import { lowSkips } from '../quality';

const SOLDIER_MAX = 12;

export class ActorsLayer {
  /** Notable residents per settlement, rebuilt once a simulated year. */
  private notables: { year: number; map: Map<number, number[]> } = { year: -1, map: new Map() };
  /** Where each real person was drawn this frame (world px), for tapping. */
  peopleHits: { x: number; y: number; id: number }[] = [];

  constructor(public sim: Sim, public atlas: Atlas, private plans: BlockPlans, private set: (key: string, value: string) => void) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  /**
   * Walkers, herds and bands near the ground (the walkers stop under Reduce motion until the close-up, where people
   * are always drawn).
   */
  drawWalkers(out: DrawSink, view: View): void {
    if (view.tilePx < 4.5) return;
    // up close people are always drawn (standing still under Reduce motion); farther out, walkers stop under Reduce motion
    if (!view.reduceMotion || view.tier === 'close') this.drawAmbient(out, view);
    this.drawHerds(out, view);
    this.drawBands(out, view);
  }

  /** Ambient citizens near settlements: visual representation of population (not simulated individuals). */
  /** Below the close-up, townsfolk at half size; in the close-up, real people and crowds at a readable size (drawPeople). */
  private drawAmbient(out: DrawSink, view: View): void {
    const tilePx = view.tilePx;
    if (tilePx < 9) return;
    if (view.tier === 'close') { this.drawPeople(out, view); return; }
    if (view.reduceMotion) return;
    const { atlas } = this;
    const w = this.sim.w;
    const [x0, y0, x1, y1] = view.vis;
    for (const s of w.settlements.values()) {
      if (s.x < x0 - 3 || s.x > x1 + 3 || s.y < y0 - 3 || s.y > y1 + 3) continue;
      const civ = w.civs.get(s.civId);
      const tier = civ ? eraToTier(civ.era) : 0;
      const n = Math.min(10, Math.round(Math.log2(s.pop + 2)));
      for (let k = 0; k < n; k++) {
        const h = hash3(s.id, k, 9);
        if (view.quality === 'low' && lowSkips(h)) continue;
        const ang = (h % 628) / 100 + view.t * 0.15 * ((h >> 10) % 2 ? 1 : -1);
        const rad = 0.6 + ((h >> 4) % 100) / 100 * Math.max(1, s.radius * 0.6);
        const wx = (s.x + 0.5 + Math.cos(ang) * rad) * TILE;
        const wy = (s.y + 0.5 + Math.sin(ang) * rad * 0.8) * TILE;
        const job = workSprite(s.employment, tier, civ?.caps.landTier ?? 0, h);
        out.spriteScaled(atlas.has(job) ? job : 'unit.citizen.0', wx, wy, frameIdx(view, 4, k), civ?.color, Math.sin(ang) > 0, 0.5);
      }
    }
  }

  /**
   * Round 9, the close zoom: every living member of a small town (the simulation's real individuals) and the
   * notable residents of a big city walk its streets, with representative townsfolk sampled from the city's real
   * employment around them, all at a readable size. Reduce motion: they stand still.
   */
  private drawPeople(out: DrawSink, view: View): void {
    const { atlas } = this;
    const w = this.sim.w;
    const m = w.map;
    if (this.notables.year !== this.sim.year) this.notables = { year: this.sim.year, map: notablesBySettlement(w.persons) };
    const [x0, y0, x1, y1] = view.vis;
    const k = unitScaleOf(view);
    const t = view.reduceMotion ? 0 : view.t;
    let drawn = 0;
    for (const s of w.settlements.values()) {
      if (s.x < x0 - 3 || s.x > x1 + 3 || s.y < y0 - 3 || s.y > y1 + 3) continue;
      const civ = w.civs.get(s.civId);
      const tier = civ ? eraToTier(civ.era) : 0;
      const land = civ?.caps.landTier ?? 0;
      const real = peopleOf(s, w.persons, this.notables.map.get(s.id) ?? []);
      const crowd = s.mode === 'individual' ? 0 : crowdSize(s.pop);
      const total = real.length + crowd;
      for (let n = 0; n < total; n++) {
        const p = n < real.length ? real[n] : undefined;
        const h = p ? hash3(p.id, 7, 13) : hash3(s.id, n, 9);
        const pos = this.streetSpot(s, h, t);
        if (!pos) continue;
        const id = p ? personSprite(p, this.sim.year, tier, land, (hh) => workSprite(s.employment, tier, land, hh)) : workSprite(s.employment, tier, land, h);
        const size = p ? personSize(p, this.sim.year) : 1;
        out.spriteScaled(atlas.has(id) ? id : 'unit.citizen.0', pos.x, pos.y, view.reduceMotion ? 0 : frameIdx(view, 4, n), civ?.color, pos.flip, k * size);
        if (p) {
          this.peopleHits.push({ x: pos.x, y: pos.y, id: p.id });
          if (p.role !== 'commoner') out.sprite('fx.star', pos.x, pos.y - 13 * k, 0, undefined, false, false, k * 0.8); // a notable person
        }
        drawn++;
      }
    }
    void m;
    this.set('people', String(drawn));
    // test hook: where on screen (CSS px) one real person stands, clear of the top bar and the dock, and who it is
    const at = this.peopleHits.map((p) => [...view.cam.worldToScreen(p.x, p.y - 4 * k), p.id]).find(([sx, sy]) => sx > 40 && sx < view.cam.viewW - 40 && sy > 140 && sy < view.cam.viewH - 180);
    this.set('personAt', at ? `${Math.round(at[0])},${Math.round(at[1])},${at[2]}` : '');
  }

  /** A walking spot on the streets of a settlement for hash h (world px), or null. */
  private streetSpot(s: { x: number; y: number; radius: number }, h: number, t: number): { x: number; y: number; flip: boolean } | null {
    const m = this.sim.w.map;
    const r = Math.max(1, Math.round(s.radius * 0.7));
    const tx = s.x + ((h >>> 4) % (2 * r + 1)) - r, ty = s.y + ((h >>> 9) % (2 * r + 1)) - r;
    if (!m.inBounds(tx, ty)) return null;
    const plan = this.plans.at(this.sim, m.idx(tx, ty));
    if (plan) {
      const p = streetPoint(plan, h, t * 0.03 * (1 + (h % 3)) + (h % 97) / 97, false);
      if (p) return { x: tx * TILE + p.x / DETAIL, y: ty * TILE + (p.y + 1) / DETAIL, flip: p.horiz ? ((h >> 2) & 1) === 1 : false };
    }
    // villages without close-up blocks: wander around the centre, on land only (pulled in toward the centre over water)
    const ang = (h % 628) / 100 + t * 0.12 * ((h >> 10) % 2 ? 1 : -1);
    let rad = 0.4 + (((h >> 4) % 100) / 100) * Math.max(0.8, s.radius * 0.5);
    for (let k = 0; k < 4; k++) {
      const wx = s.x + 0.5 + Math.cos(ang) * rad, wy = s.y + 0.5 + Math.sin(ang) * rad * 0.8;
      if (m.inBounds(Math.floor(wx), Math.floor(wy)) && m.isLand(m.idx(Math.floor(wx), Math.floor(wy)))) return { x: wx * TILE, y: wy * TILE, flip: Math.sin(ang) > 0 };
      rad *= 0.5;
    }
    return null;
  }

  /** The real person drawn under a screen point (CSS px), if any: tapping a person opens them. */
  personAt(cam: Camera, k: number, sx: number, sy: number): number | null {
    const [wx, wy] = cam.screenToWorld(sx, sy);
    const reach = Math.max(4, 9 * readableScale(cam.zoom)); // the tap area does not shrink with the figures (WCAG 2.5.8)
    let best: number | null = null, bestD = reach * reach;
    for (const p of this.peopleHits) {
      const d = (p.x - wx) ** 2 + (p.y - 4 * k - wy) ** 2;
      if (d < bestD) { bestD = d; best = p.id; }
    }
    return best;
  }

  private drawHerds(out: DrawSink, view: View): void {
    const [x0, y0, x1, y1] = view.vis;
    for (const h of this.sim.w.herds.values()) {
      if (h.x < x0 || h.x > x1 + 1 || h.y < y0 || h.y > y1 + 1) continue;
      const sp = SPECIES_BY_KEY[h.species];
      if (!sp) continue;
      // round 9: up close, up to 6 animals grazing over a wider patch
      const close = view.tier === 'close';
      const shown = herdShown(h.count, close);
      const spread = close ? 2.2 : 1;
      for (let k = 0; k < shown; k++) {
        if (view.quality === 'low' && lowSkips(hash3(h.id, k, 1))) continue;
        const ox = ((hash3(h.id, k, 1) % 7) - 3) * 1.5 * spread;
        const oy = ((hash3(h.id, k, 2) % 5) - 2) * 1.2 * spread;
        out.sprite(sp.sprite, h.x * TILE + ox, h.y * TILE + oy, frameIdx(view, 4, k + h.id), undefined, h.tx < h.x, false, unitScaleOf(view));
      }
    }
  }

  private drawBands(out: DrawSink, view: View): void {
    const { atlas } = this;
    const w = this.sim.w;
    const [x0, y0, x1, y1] = view.vis;
    for (const b of w.bands.values()) {
      if (b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) continue;
      const civ = w.civs.get(b.civId);
      const sprite = b.species === 'human' ? 'unit.citizen.0' : `unit.${b.species}`;
      // round 9: up close, the band's real members (up to 12), each drawn by role and age
      if (view.tier === 'close' && b.species === 'human') {
        const members = b.members.slice(0, 12).map((id) => w.persons.get(id)).filter((p): p is NonNullable<typeof p> => !!p && p.died === undefined);
        const k = unitScaleOf(view);
        members.forEach((p, n) => {
          const ox = ((hash3(p.id, 1, 1) % 11) - 5) * 1.6, oy = ((hash3(p.id, 2, 2) % 9) - 4) * 1.3;
          const id = personSprite(p, this.sim.year, 0, 0, () => 'unit.farmer');
          const x = b.x * TILE + ox, y = b.y * TILE + oy;
          out.spriteScaled(atlas.has(id) ? id : sprite, x, y, frameIdx(view, 4, n), civ?.color, b.tx < b.x, k * personSize(p, this.sim.year));
          this.peopleHits.push({ x, y, id: p.id });
        });
        continue;
      }
      const n = Math.min(6, Math.ceil(b.members.length / 6));
      for (let k = 0; k < n; k++) {
        const ox = ((hash3(b.id, k, 1) % 9) - 4) * 1.6;
        const oy = ((hash3(b.id, k, 2) % 7) - 3) * 1.2;
        out.sprite(sprite, b.x * TILE + ox, b.y * TILE + oy, frameIdx(view, 4, k), civ?.color, b.tx < b.x, false, unitScaleOf(view));
      }
    }
  }

  drawAgents(out: DrawSink, view: View): void {
    const { atlas } = this;
    const w = this.sim.w;
    const [x0, y0, x1, y1] = view.vis;
    for (const a of w.agents.values()) {
      if (a.x < x0 || a.x > x1 || a.y < y0 || a.y > y1) continue;
      const civ = w.civs.get(a.civId);
      const onWater = w.map.isWater(w.map.idx(Math.floor(a.x), Math.floor(a.y)));
      const id = onWater ? (civ && civ.caps.navalTier >= 5 ? 'veh.steamship' : 'veh.caravel') : a.kind === 'refugee' || a.kind === 'migrant' ? 'unit.refugee' : a.kind === 'colonist' ? 'unit.settler' : `unit.${a.kind}`;
      const next = a.path[Math.min(a.path.length - 1, a.pathPos + 1)];
      const flip = next !== undefined && w.map.xOf(next) + 0.5 < a.x;
      out.sprite(atlas.has(id) ? id : 'unit.settler', a.x * TILE, a.y * TILE, frameIdx(view, 5, a.id), civ?.color, flip, false, onWater ? vehicleScaleOf(view) : unitScaleOf(view));
    }
  }

  drawArmies(out: DrawSink, view: View): void {
    const w = this.sim.w;
    const [x0, y0, x1, y1] = view.vis;
    const tilePx = view.tilePx;
    for (const a of w.armies.values()) {
      if (a.x < x0 || a.x > x1 || a.y < y0 || a.y > y1) continue;
      const civ = w.civs.get(a.civId);
      if (tilePx < 3) {
        out.rect(a.x * TILE - 3, a.y * TILE - 3, 6, 6, civ?.color ?? '#fff');
        continue;
      }
      const onWater = w.map.isWater(w.map.idx(Math.floor(a.x), Math.floor(a.y)));
      const flip = a.path.length > a.pathPos + 1 && w.map.xOf(a.path[a.pathPos + 1]) + 0.5 < a.x;
      if (onWater) {
        const naval = civ?.caps.navalTier ?? 2;
        const ship = naval >= 7 ? 'veh.droneship' : naval >= 6 ? 'veh.battleship' : naval >= 5 ? 'veh.ironclad' : naval >= 4 ? 'veh.galleon' : naval >= 3 ? 'veh.caravel' : 'veh.galley';
        out.sprite(ship, a.x * TILE, a.y * TILE, frameIdx(view, 3), civ?.color, flip, false, vehicleScaleOf(view));
        continue;
      }
      const tier = Math.min(12, a.tier);
      const unit = tier >= 9 && a.comp[3] > 0 ? 'veh.tank' : `unit.soldier.${tier}`;
      // up close a tank is as small as the houses: a column of two files, at most as many as fit the army's tile
      const tanks = unit === 'veh.tank' && view.tier === 'close', u = tanks ? vehicleScaleOf(view) : unitScaleOf(view);
      const [files, dx, dy, most] = tanks ? [2, 15, 8, 8] : [4, 4, 3, SOLDIER_MAX];
      const n = Math.min(most, Math.max(1, Math.round(Math.log10(a.manpower + 1) * 2)));
      for (let k = 0; k < n; k++) {
        const col = k % files;
        const row = Math.floor(k / files);
        out.sprite(unit, a.x * TILE + ((col - (files - 1) / 2) * dx + (row % 2)) * u, a.y * TILE + (row - 1) * dy * u, frameIdx(view, a.state === 'battle' ? 8 : 5, k), civ?.color, flip, false, u);
      }
      if (civ) {
        // banner pole + the nation's own flag (6×4 art px at world scale)
        const u = unitScaleOf(view);
        const bx = a.x * TILE - 9 * u, by = a.y * TILE - 10 * u;
        out.rect(bx, by, Math.max(0.3, u), 9 * u, '#3b2a1a');
        const wave = frameIdx(view, 3) === 1 ? 1 : 0;
        const fc = flagCanvas(civ);
        out.image(fc, 0, 0, fc.width, fc.height, bx + u, by + wave * 0.5 * u, 6 * u, 4 * u);
      } else out.sprite('fx.flag', a.x * TILE - 7 * unitScaleOf(view), a.y * TILE - 4 * unitScaleOf(view), frameIdx(view, 3), undefined, false, false, unitScaleOf(view));
      if (a.state === 'sieging') out.sprite('fx.smoke', a.x * TILE + 6 * unitScaleOf(view), a.y * TILE - 6 * unitScaleOf(view), frameIdx(view, 3), undefined, false, false, unitScaleOf(view));
    }
  }

  drawMonsters(out: DrawSink, view: View): void {
    const [x0, y0, x1, y1] = view.vis;
    for (const mo of this.sim.w.monsters.values()) {
      if (mo.x < x0 || mo.x > x1 || mo.y < y0 || mo.y > y1) continue;
      const def = MONSTERS.find((d) => d.kind === mo.kind);
      if (def) out.sprite(def.sprite, mo.x * TILE, mo.y * TILE, frameIdx(view, 4, mo.id), undefined, mo.tx < mo.x, false, unitScaleOf(view));
    }
  }
}
