/**
 * Round 11 Foundations, the renderer split: the living things and the agents. Ambient townsfolk and the real people of
 * the close-up, herds, bands, agents (caravans, settlers, migrants), armies and monsters. Moved from renderer.ts
 * unchanged. Ambient walkers and vehicles are VISUAL representations of real state, not simulated individuals.
 */
import type { Sim, VisualFx } from '../../sim/context';
import type { Civ, Person } from '../../sim/types';
import { hash3 } from '../../core/rng';
import type { Atlas } from '../atlas';
import { TILE, type Camera } from '../camera';
import { BlockPlans, DETAIL } from '../cityLayer';
import { streetPoint } from '../cityBlocks';
import { peopleOf, crowdSize, herdShown, notablesBySettlement, readableScale } from '../closeup';
import { agentLook, aroundOf, crowdLook, personLook, soldierLook } from '../looks';
import { dropPhase, handAnchorX, handAnchorY } from '../handPose';
import { campSpots, nearShore, streetFrame, streetPace, strideAt, stroll, takePlaces } from '../stroll';
import { FRAME } from '../art/people';
import { flagCanvas } from '../flag';
import { SPECIES_BY_KEY, MONSTERS } from '../../ecology/species';
import { eraToTier } from '../../civilizations/buildingTypes';
import type { View } from './types';
import { animalScaleOf, frameIdx, handScaleOf, personScaleOf, unitScaleOf, vehicleScaleOf } from './util';
import type { DrawSink } from './sink';
import { lowSkips } from '../quality';

const SOLDIER_MAX = 12;
/** Most members of a tribe drawn up close, and farther out. */
const CAMP_CLOSE = 30, CAMP_FAR = 6;
/** New looks drawn per frame at most: a crowd seen for the first time appears over a few frames instead of in one long one. */
const NEW_LOOKS = 10;

/** Somebody to draw: people of a view are collected, then drawn from back to front. */
interface Figure { id: string; x: number; y: number; frame: number; flip: boolean; team?: string; person?: Person }
const hasTool = (look: string): boolean => !look.endsWith('.');

export class ActorsLayer {
  /** Notable residents per settlement, rebuilt once a simulated year. */
  private notables: { year: number; map: Map<number, number[]> } = { year: -1, map: new Map() };
  /** Where each real person was drawn this frame (world px), for tapping. */
  peopleHits: { x: number; y: number; id: number }[] = [];
  private newLooks = 0;
  /** Placing hands at work this frame: what they brought is still in the hand or in the air. */
  private drops: VisualFx[] = [];

  constructor(public sim: Sim, public atlas: Atlas, private plans: BlockPlans, private set: (key: string, value: string) => void) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  /**
   * Walkers, herds and bands near the ground (the walkers stop under Reduce motion until the close-up, where people
   * are always drawn).
   */
  drawWalkers(out: DrawSink, view: View): void {
    this.newLooks = 0;
    this.drops = view.reduceMotion ? [] : this.sim.fx.filter((f) => f.kind === 'fx.hand' && f.placed);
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
      const around = aroundOf(civ, s.employment);
      const n = Math.min(10, Math.round(Math.log2(s.pop + 2)));
      for (let k = 0; k < n; k++) {
        const h = hash3(s.id, k, 9);
        if (view.quality === 'low' && lowSkips(h)) continue;
        const ang = (h % 628) / 100 + view.t * 0.15 * ((h >> 10) % 2 ? 1 : -1);
        const rad = 0.6 + ((h >> 4) % 100) / 100 * Math.max(1, s.radius * 0.6);
        const at = nearShore(w.map, s.x + 0.5, s.y + 0.5, Math.cos(ang) * rad, Math.sin(ang) * rad * 0.8, true);
        if (!at) continue;
        this.figure(out, { id: crowdLook(h, cultureOf(s, civ), around, civ?.species), x: at.x * TILE, y: at.y * TILE, frame: strideAt(view.t, k), flip: Math.sin(ang) > 0 === !!((h >> 10) % 2), team: civ?.color }, 0.36);
      }
    }
  }

  /**
   * Where somebody (a person or a herd's animal, the `n`-th of `of` in the hand) is drawn while a hand lets go of them, given
   * their place on the ground. Null: still in the hand. `air`: falling; `dust`: just landed, its frame.
   */
  private dropped(view: View, kind: 'person' | 'herd', id: number, x: number, y: number, n = -1, of = 0): { x: number; y: number; air: boolean; dust: number } | null {
    for (const f of this.drops) {
      const [lo, hi] = f.placed![kind];
      if (id < lo || id > hi) continue;
      const d = dropPhase(1 - f.t / f.dur, n < 0 ? id - lo : n, of || hi - lo + 1);
      if (!d) break;
      if (d.fall < 0) return null;
      if (d.fall >= 1) return { x, y, air: false, dust: Math.floor((d.fall - 1) * 3) };
      const hx = handAnchorX(f.x), hy = handAnchorY('open', f.y, handScaleOf(view), 0.6);
      return { x: hx + (x - hx) * d.fall, y: hy + (y - hy) * d.fall ** 2, air: true, dust: -1 };
    }
    return { x, y, air: false, dust: -1 };
  }

  /** Draws one person; a look nobody has worn yet waits for its turn (NEW_LOOKS). */
  private figure(out: DrawSink, f: Figure, k: number, view?: View): void {
    if (!this.atlas.holds(f.id, f.team) && ++this.newLooks > NEW_LOOKS) return;
    const at = view && f.person && this.drops.length ? this.dropped(view, 'person', f.person.id, f.x, f.y) : { x: f.x, y: f.y, air: false, dust: -1 };
    if (!at) return;
    out.spriteScaled(f.id, at.x, at.y, at.air ? FRAME.fall : at.dust >= 0 ? FRAME.land : f.frame, f.team, f.flip, k);
    if (at.dust >= 0) out.sprite('fx.dust', at.x, at.y + k, at.dust, undefined, false, false, k);
  }

  /**
   * Round 9, the close zoom: every living member of a small town (the simulation's real individuals) and the
   * notable residents of a big city walk its streets, with representative townsfolk sampled from the city's real
   * employment around them, all at a readable size. Reduce motion: they stand still.
   */
  private drawPeople(out: DrawSink, view: View): void {
    const w = this.sim.w;
    if (this.notables.year !== this.sim.year) this.notables = { year: this.sim.year, map: notablesBySettlement(w.persons) };
    const [x0, y0, x1, y1] = view.vis;
    const k = personScaleOf(view), still = view.reduceMotion;
    const figures: Figure[] = [];
    for (const s of w.settlements.values()) {
      if (s.x < x0 - 3 || s.x > x1 + 3 || s.y < y0 - 3 || s.y > y1 + 3) continue;
      const civ = w.civs.get(s.civId), around = aroundOf(civ, s.employment);
      const real = peopleOf(s, w.persons, this.notables.map.get(s.id) ?? []);
      const crowd = s.mode === 'individual' ? 0 : crowdSize(s.pop);
      for (let n = 0; n < real.length + crowd; n++) {
        const p = n < real.length ? real[n] : undefined;
        const h = p ? hash3(p.id, 7, 13) : hash3(s.id, n, 9);
        const pace = streetPace(h, still ? 0 : view.t);
        const pos = this.streetSpot(s, h, pace.along);
        if (!pos) continue;
        const id = p ? personLook(p, this.sim.year, around) : crowdLook(h, cultureOf(s, civ), around, civ?.species);
        const act = still ? { frame: FRAME.stand, back: false } : streetFrame(h, view.t, pace.rest, hasTool(id));
        figures.push({ id, x: pos.x, y: pos.y, frame: act.frame, flip: pos.flip !== act.back, team: civ?.color, person: p });
      }
    }
    figures.sort((a, b) => a.y - b.y);
    for (const f of figures) {
      this.figure(out, f, k, view);
      if (!f.person) continue;
      this.peopleHits.push({ x: f.x, y: f.y, id: f.person.id });
      if (f.person.role !== 'commoner') out.sprite('fx.star', f.x, f.y - 16 * k, 0, undefined, false, false, k * 0.8); // a notable person
    }
    this.set('people', String(figures.length));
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
        const spot = (sp.flying ? null : nearShore(this.sim.w.map, h.x, h.y, ox / TILE, oy / TILE, !sp.aquatic)) ?? { x: h.x + ox / TILE, y: h.y + oy / TILE };
        const at = this.dropped(view, 'herd', h.id, spot.x * TILE, spot.y * TILE, k, shown), u = animalScaleOf(view);
        if (!at) continue;
        out.sprite(sp.sprite, at.x, at.y, frameIdx(view, at.air ? 10 : 4, k + h.id), undefined, h.tx < h.x, false, u);
        if (at.dust >= 0) out.sprite('fx.dust', at.x, at.y + u, at.dust, undefined, false, false, u);
      }
    }
  }

  /** Tribes: the real members, each in a place of their own, strolling and working in it, or walking when the tribe moves on. */
  private drawBands(out: DrawSink, view: View): void {
    const w = this.sim.w, m = w.map;
    const [x0, y0, x1, y1] = view.vis;
    const close = view.tier === 'close', k = personScaleOf(view);
    for (const b of w.bands.values()) {
      if (b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) continue;
      const civ = w.civs.get(b.civId), around = aroundOf(civ);
      const members = b.members.map((id) => w.persons.get(id)).filter((p): p is Person => !!p && p.died === undefined).slice(0, close ? CAMP_CLOSE : CAMP_FAR);
      const { places, size } = takePlaces(members.map((p) => p.id));
      const wide = close ? 1 : 1.7; // the figures of the medium zoom are larger than their camp
      const { spots, room } = campSpots(size, (dx, dy) => { const x = Math.floor(b.x + dx * wide), y = Math.floor(b.y + dy * wide); return m.inBounds(x, y) && m.isLand(m.idx(x, y)); });
      const onTheWay = Math.hypot(b.tx - b.x, b.ty - b.y) >= 0.2, left = b.tx < b.x;
      const figures = members.map((p, n): Figure => {
        const id = personLook(p, this.sim.year, around), spot = spots[places[n]];
        const at = view.reduceMotion ? { dx: 0, dy: 0, flip: p.id % 2 === 1, frame: FRAME.stand }
          : onTheWay ? { dx: 0, dy: 0, flip: left, frame: strideAt(view.t, p.id) } : stroll(p.id, view.t, hasTool(id));
        return { id, x: (b.x + (spot.x + at.dx * room) * wide) * TILE, y: (b.y + (spot.y + at.dy * room) * wide) * TILE, frame: at.frame, flip: at.flip, team: civ?.color, person: p };
      });
      figures.sort((a, c) => a.y - c.y);
      for (const f of figures) {
        this.figure(out, f, k, view);
        if (close) this.peopleHits.push({ x: f.x, y: f.y, id: f.person!.id });
      }
    }
  }

  drawAgents(out: DrawSink, view: View): void {
    const w = this.sim.w;
    const [x0, y0, x1, y1] = view.vis;
    for (const a of w.agents.values()) {
      if (a.x < x0 || a.x > x1 || a.y < y0 || a.y > y1) continue;
      const civ = w.civs.get(a.civId);
      const onWater = w.map.isWater(w.map.idx(Math.floor(a.x), Math.floor(a.y)));
      const next = a.path[Math.min(a.path.length - 1, a.pathPos + 1)];
      const flip = next !== undefined && w.map.xOf(next) + 0.5 < a.x;
      if (onWater) out.sprite(civ && civ.caps.navalTier >= 5 ? 'veh.steamship' : 'veh.caravel', a.x * TILE, a.y * TILE, frameIdx(view, 5, a.id), civ?.color, flip, false, vehicleScaleOf(view));
      else this.figure(out, { id: agentLook(a.kind, a.id, a.cultureId, civ ? eraToTier(civ.era) : 0, a.speciesKey), x: a.x * TILE, y: a.y * TILE, frame: view.reduceMotion ? FRAME.stand : strideAt(view.t, a.id), flip, team: civ?.color }, personScaleOf(view));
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
      const tanks = tier >= 9 && a.comp[3] > 0;
      // up close a tank is as small as the houses: a column of two files, at most as many as fit the army's tile
      const u = tanks ? vehicleScaleOf(view) : personScaleOf(view);
      const [files, dx, dy, most] = !tanks ? [4, 11, 9, SOLDIER_MAX] : view.tier === 'close' ? [2, 15, 8, 8] : [4, 4, 3, SOLDIER_MAX];
      const n = Math.min(most, Math.max(1, Math.round(Math.log10(a.manpower + 1) * 2)));
      for (let k = 0; k < n; k++) {
        const col = k % files;
        const row = Math.floor(k / files);
        const x = a.x * TILE + ((col - (files - 1) / 2) * dx + (row % 2)) * u, y = a.y * TILE + (row - 1) * dy * u;
        if (tanks) { out.sprite('veh.tank', x, y, frameIdx(view, a.state === 'battle' ? 8 : 5, k), civ?.color, flip, false, u); continue; }
        // soldiers march on the road, strike in battle and stand watch otherwise
        const frame = view.reduceMotion ? FRAME.stand : a.state === 'battle' ? FRAME.work[frameIdx(view, 4, k) % 2] : a.path.length > a.pathPos + 1 ? strideAt(view.t, k) : FRAME.stand;
        this.figure(out, { id: soldierLook(tier, a.id * 31 + k, civ?.cultureId ?? 0, civ?.species), x, y, frame, flip, team: civ?.color }, u);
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

const cultureOf = (s: { cultures: { id: number }[] }, civ: Civ | undefined): number => s.cultures?.[0]?.id ?? civ?.cultureId ?? 0;
