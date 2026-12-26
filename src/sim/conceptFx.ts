/**
 * Round 7: the one place that decides what every concept shows on the map.
 *
 * Every god power and every event type has an entry: an effect spec, or `{ none: reason }`. Systems
 * never push effects themselves. Powers draw through `powerFx` (called by applyPower), events
 * through `eventFx` (called by logEvent), and ongoing states (battles, sieges, disasters, outbreaks)
 * through `emitFx` with a spec from STATE_FX or DISASTER_FX. Effects are visual only: they live in
 * `sim.fx`, which is never saved or digested and never touches `sim.rng`.
 */
import type { Sim, FxSpec, VisualFx } from './context';
import { addFx } from './context';
import type { HistoryEvent } from './types';

export type { FxSpec };
export type FxEntry = FxSpec | { none: string };

const fx = (kind: string, dur: number, o: Partial<FxSpec> = {}): FxSpec => ({ kind: 'fx.' + kind, dur, ...o });
/** A painted disaster (rendering/disasters/): drawn at its real radius, with its name over it for the first seconds. */
const dis = (kind: string, dur: number, label?: string, o: Partial<FxSpec> = {}): FxSpec => ({ kind: 'dis.' + kind, dur, area: true, label, ...o });
const none = (reason: string): FxEntry => ({ none: reason });
/** The lights of a solar storm over the cold ends of the map; a superflare's reach higher and turn red. */
const SOLAR_STORM = dis('aurora', 12, 'Solar storm', { area: false, world: true }), SUPERFLARE = dis('superflare', 12, 'Superflare', { area: false, world: true, flash: 'white' });
/** A bomb, a shell from orbit: it cools to smoke by itself. */
const BLAST = dis('blast', 2.4, undefined, { radius: 2 });
export const isSpec = (e: FxEntry | undefined): e is FxSpec => !!e && 'kind' in e;

// ------------------------------------------------------------------------------- ongoing states

/** Disasters draw themselves with their real radius (natural ones and the god powers alike). */
export const DISASTER_FX: Record<string, FxSpec> = {
  earthquake: dis('quake', 5, 'Earthquake'),
  volcano: dis('eruption', 8, 'Eruption'),
  great_eruption: dis('eruption', 9, 'Great eruption'),
  supervolcano: dis('eruption', 10, 'Supervolcano'),
  flood: dis('flood', 7, 'Flood'),
  tsunami: dis('tsunami', 6, 'Tsunami'),
  storm: dis('storm', 6, 'Storm'),
  hurricane: dis('hurricane', 8, 'Hurricane'),
  tornado: dis('tornado', 8, 'Tornado'),
  meteor: dis('impact', 4.5, 'Meteor'),
  asteroid: dis('impact', 6, 'Asteroid', { flash: 'white' }),
  // a stony meteoroid that bursts in the air: a fireball and its shock ring, no crater
  airburst: dis('airburst', 4, 'Airburst', { flash: 'white' }),
  drought: dis('drought', 6, 'Drought'),
  blizzard: dis('blizzard', 6, 'Blizzard'),
  gamma: dis('gamma', 5, 'Gamma-ray burst', { flash: 'white' }),
  lightning: fx('lightning', 0.6, { label: 'Lightning' }),
  fire: fx('fire_big', 2, { label: 'Wildfire' }),
  plague: fx('pall', 3, { area: true, label: 'Plague' }),
};

/** A storm this large over or beside the sea can be drawn as a hurricane. */
export const HURRICANE_RADIUS = 5;
/**
 * Tropical cyclones form only over sea at least about 26.5 C warm (Gray 1968, "Global view of the origin of
 * tropical disturbances and storms", Mon. Wea. Rev. 96: 669-700; the threshold is restated by Dare & McBride 2011,
 * J. Climate 24: 4570-4576). The map keeps no sea temperature, so the storm tile's annual mean temperature plus the
 * world's warming anomaly stands in for the sea beside it.
 */
export const CYCLONE_SEA_TEMP = 26.5;

/**
 * The effect a disaster plays. A storm of radius HURRICANE_RADIUS or more, over the sea or on the coast, where the water is warm enough
 * for a tropical cyclone (CYCLONE_SEA_TEMP), is a hurricane; any other storm is a thunderstorm. A strike stronger than the
 * plain disaster (`severity` above 1, set by catastrophes.ts) has its own name. Reads the map only.
 */
export function disasterFx(sim: Sim, kind: string, x: number, y: number, r: number, severity = 1): FxSpec {
  if (severity > 1 && kind === 'meteor') return DISASTER_FX.asteroid;
  if (severity > 1 && kind === 'volcano') return severity > 2 ? DISASTER_FX.supervolcano : DISASTER_FX.great_eruption;
  if (kind === 'storm' && r >= HURRICANE_RADIUS) {
    const m = sim.w.map;
    const i = m.inBounds(x, y) ? m.idx(x, y) : -1;
    const warm = i >= 0 && m.temp[i] + (sim.w.climate.anomaly ?? 0) >= CYCLONE_SEA_TEMP;
    if (warm && (!m.isLand(i) || m.isCoastal(i))) return DISASTER_FX.hurricane;
  }
  return DISASTER_FX[kind] ?? DISASTER_FX.fire;
}

/** Effects of states that last (fighting, sieges, outbreaks), emitted by their systems while they last. */
export const STATE_FX = {
  battle: fx('clash', 0.6, { cap: 2 }),
  siege: fx('smoke', 1, { cap: 2 }),
  horrorAttack: fx('fire', 1, { cap: 2 }),
  monsterAttack: fx('fire', 2, { cap: 2 }),
  gooSpread: fx('anomaly', 2, { cap: 2 }),
  nuclearBlast: dis('nuke', 6, 'Nuclear blast', { radius: 5, flash: 'white' }),
  orbitalStrike: fx('alien_beam', 1, { then: BLAST }),
  /** A world pandemic closing: the pall on each town it reached (the origin's pall comes with the event). */
  pandemicTown: fx('pall', 3, { cap: 1 }),
} satisfies Record<string, FxSpec>;

// ------------------------------------------------------------------------------- god powers

const BRUSH_TERRAIN = fx('dust', 0.5, { cap: 1 });
const BIOMES = ['grass', 'forest', 'jungle', 'desert', 'steppe', 'savanna', 'snow', 'tundra', 'swamp', 'volcanic', 'beach', 'alien_grass', 'corrupt', 'crystal'];
const RESOURCES = ['copper', 'tin', 'iron', 'gold', 'gems', 'coal', 'oil', 'gas', 'uranium', 'rare', 'spices', 'furs', 'fish', 'exotic'];
const ANIMALS = ['deer', 'wolf', 'bison', 'horse', 'sheep', 'bear', 'mammoth', 'fish', 'rabbit', 'elk', 'goat', 'cow', 'boar', 'chicken', 'camel', 'elephant', 'buffalo', 'llama', 'crocodile', 'bigcat', 'penguin', 'seal', 'whale', 'bird'];
const BY_DISASTER = 'drawn by the disaster itself, with its real radius';

export const FX_BY_POWER: Record<string, FxEntry> = {
  // terrain brushes: a dust puff at the stroke (the changed land is the main feedback)
  raise: BRUSH_TERRAIN, lower: BRUSH_TERRAIN, mountain: BRUSH_TERRAIN,
  ocean: fx('splash', 0.5, { cap: 1 }), shallow: fx('foam', 0.5, { cap: 1 }), river: fx('splash', 0.5, { cap: 1 }),
  fertility_up: fx('sparkle', 0.6, { cap: 1 }), fertility_down: BRUSH_TERRAIN,
  ...Object.fromEntries(BIOMES.map((b) => ['biome_' + b, fx('sparkle', 0.6, { cap: 1 })])),
  ...Object.fromEntries(RESOURCES.map((r) => ['res_' + r, fx('star', 0.8, { cap: 1 })])),
  res_remove: BRUSH_TERRAIN,
  // nature
  trees: fx('sparkle', 0.6, { cap: 1 }), clear: BRUSH_TERRAIN,
  rain: dis('rain', 5, undefined, { radius: 4 }),
  ...Object.fromEntries(ANIMALS.map((a) => ['animal_' + a, fx('hand', 1.4, { cap: 3, sprite: 'ani.' + a })])),
  monster: fx('smoke_dark', 1, { then: fx('skull', 1.5) }),
  // civilizations
  // round 10 addendum: a pixel hand drops the placed people (about 0.9 s; at most 3 in one place)
  ...Object.fromEntries(['human', 'sylvan', 'delver', 'grakk'].map((k) => ['spawn_' + k, fx('hand', 1.6, { cap: 3, sprite: `p.fa110${k[0]}.0.basket` })])),
  found_city: fx('banner', 1.5, { then: fx('sparkle', 1) }),
  grow: fx('heal', 1.5),
  new_nation: fx('flag', 2, { then: fx('sparkle', 1) }),
  transfer: fx('ring', 1.5, { area: true, radius: 2 }),
  destroy_city: dis('blast', 3, undefined, { radius: 4 }),
  // religion and culture
  religion_found: fx('star', 2), sacred_site: fx('star', 2),
  culture_seed: fx('ring', 1.5, { area: true, radius: 3 }), tolerance: fx('heal', 1.5),
  religion_spread: fx('star', 0.8, { cap: 1 }),
  // technology
  tech_grant: fx('book', 2), tech_inspire: fx('star', 2), tech_forget: fx('smoke', 2),
  tech_diffuse: fx('book', 1.2, { then: fx('ring', 1.2, { area: true, radius: 3 }) }),
  anomaly: fx('anomaly', 4),
  // diplomacy
  peace: fx('ring', 2, { area: true, radius: 3 }), alliance: fx('flag', 2), coup: fx('clash', 1.5), bless_ruler: fx('heal', 1.5),
  discord: fx('clash', 0.6, { cap: 1 }), harmony: fx('heal', 0.6, { cap: 1 }), rebellion: fx('fire', 0.6, { cap: 1 }),
  // war
  war: fx('banner', 1.2, { then: fx('clash', 1.2) }), spawn_army: fx('banner', 1.5), inspire_troops: fx('flag', 0.6, { cap: 1 }),
  // disasters
  dis_lightning: fx('lightning', 0.6, { label: 'Lightning' }), dis_meteor: none(BY_DISASTER), dis_earthquake: none(BY_DISASTER), dis_volcano: none(BY_DISASTER),
  dis_flood: none(BY_DISASTER), dis_storm: none(BY_DISASTER), dis_tornado: none(BY_DISASTER), dis_drought: none(BY_DISASTER), dis_tsunami: none(BY_DISASTER),
  dis_blizzard: none(BY_DISASTER), dis_fire: fx('fire', 0.6, { cap: 2, label: 'Wildfire' }),
  dis_plague: fx('pall', 3, { area: true, radius: 3, label: 'Plague' }), // a natural disease, sent by a god: the pall, not a skull
  horror_zombie: fx('skull', 1.5, { then: fx('fire', 1.5) }),
  horror_ghoul: fx('skull', 1.5, { then: fx('smoke_dark', 1.5) }),
  horror_blight: fx('skull', 1.5, { then: fx('plague', 1.5) }),
  // future
  nuke: none('drawn by each nuclear blast (state effect) at the struck city'),
  nuclear_war: none('drawn by each nuclear blast (state effect) at the struck cities'),
  asteroid: none(BY_DISASTER), supervolcano: none(BY_DISASTER),
  superflare: SUPERFLARE,
  gamma_burst: none(BY_DISASTER),
  engineered_plague: fx('plague', 2, { area: true, radius: 3, then: fx('skull', 1.5) }),
  infertility_plague: fx('plague', 2.5, { area: true, radius: 3 }),
  ai_uprising: dis('pulse', 2.5, undefined, { radius: 4, then: fx('anomaly', 2) }),
  grey_goo: fx('anomaly', 3, { area: true, radius: 3 }),
  emp: SOLAR_STORM,
  alien: fx('ufo', 3, { then: fx('alien_beam', 2.5) }),
  climate_warm: dis('warm', 4, undefined, { radius: 5 }),
  climate_cool: dis('cool', 4, undefined, { radius: 5 }),
  ai_awaken: fx('anomaly', 3),
};

/** The god hand closing on what a tap selects (ui/game/grab.ts). No concept and no sprite of its own: the hand layer draws it. */
export const HAND_GRAB: FxSpec = fx('grab', 0.9);

// ------------------------------------------------------------------------------- events

const BY_POWER = 'god intervention: drawn by the power hook';
const FREQUENT = 'too frequent to mark on the map';
const NO_PLACE = 'no place: shown in the news feed';

/** Keys ending in '*' match a type prefix (treaty_trade, horror_zombie, space_moon, ...). */
export const FX_BY_EVENT: Record<string, FxEntry> = {
  ai_incident: fx('anomaly', 2), ai_launched: fx('star', 2), ai_takeover: dis('pulse', 2.5, undefined, { radius: 4, then: fx('anomaly', 2) }),
  alliance_broken: none(NO_PLACE), assimilation: none('gradual process'),
  battle: fx('clash', 1.2, { then: fx('smoke', 1.5) }), bioweapon: fx('plague', 2, { then: fx('skull', 1.5) }),
  bombing: BLAST, chemical_attack: fx('plague', 2, { area: true, radius: 2 }),
  chemical_ban: none('a law: shown in the news feed'), civ_fell: fx('skull', 2), civ_founded: fx('flag', 2, { then: fx('sparkle', 1) }),
  climate_tipping: none('global change, no single place'), collapse: fx('smoke_dark', 1.5, { then: fx('skull', 1.5) }),
  building_collapse: fx('smoke_dark', 1.2, { area: true, radius: 2 }), rush_start: none('a building programme: shown in the news feed'), rush_end: none('a building programme: shown in the news feed'),
  colony_independence: fx('flag', 2), construction: none(FREQUENT), coup: fx('clash', 1.5),
  culture_blend: fx('ring', 1.5, { area: true, radius: 2 }), culture_diverged: fx('ring', 1.5, { area: true, radius: 2 }),
  cyberattack: dis('pulse', 2, undefined, { radius: 3 }), debt_crisis: none(NO_PLACE), demographic_absorption: none('gradual process'), demographic_collapse: none('gradual process'),
  deposit_exhausted: fx('dust', 1.5), disaster: none(BY_DISASTER), dispersal: fx('dust', 1.5), domestication: fx('sparkle', 1.5),
  election: none(FREQUENT), engineered_outbreak: fx('pall', 2.5), emp_strike: dis('pulse', 3, 'Electric pulse', { radius: 6, flash: 'white' }), epidemic: fx('pall', 3, { area: true, radius: 2 }),
  ethos_change: none('national values: shown in the news feed'), exploration: fx('star', 1.5), famine: fx('skull', 2),
  federation: fx('flag', 1.5, { then: fx('ring', 1.5, { area: true, radius: 3 }) }), financial_crisis: none(NO_PLACE), first_contact: fx('ring', 1.5, { area: true, radius: 2 }),
  gamma_ray_burst: none(BY_DISASTER), generated_start: none('world setup'),
  geomagnetic_storm: SOLAR_STORM, superflare: SUPERFLARE,
  god_alien: none(BY_POWER), god_culture: none(BY_POWER), god_horror: none(BY_POWER), god_nuke: none(BY_POWER), god_people: none(BY_POWER),
  god_plague: none(BY_POWER), god_rain: none(BY_POWER), god_climate: none(BY_POWER),
  goo_contained: fx('heal', 1.5), government_change: fx('banner', 1.5), grey_goo: fx('anomaly', 3, { area: true, radius: 3 }),
  'horror_*': fx('skull', 1.5, { then: fx('plague', 1.5) }), horror_contained: fx('heal', 1.5),
  asteroid: none(BY_DISASTER), great_eruption: none(BY_DISASTER), supervolcano: none(BY_DISASTER), impact: none(BY_DISASTER),
  independence: fx('flag', 2), infertility_outbreak: fx('pall', 2.5), leader: none(FREQUENT), leapfrog: fx('book', 1.5),
  league_founded: fx('coin', 1.5), mission_start: none('a national plan: shown in the news feed'), mission_success: fx('flag', 2), mission_failed: none('a national plan: shown in the news feed'), module: fx('steam', 1.5),
  monster_attack: fx('skull', 1.5), monster_slain: fx('star', 1.5), notable_death: none(FREQUENT), nuclear_state: fx('radiation', 2),
  nuclear_strike: none('drawn by each nuclear blast (state effect) at the struck city'), online_protest: none('online: no place'),
  orbital_strike: none('drawn by the strike itself (state effect)'), org_founded: none('an international body: no place'), org_join: none('an international body: no place'),
  outlet_closed: none(FREQUENT + ' (media churn)'), outlet_founded: none(FREQUENT + ' (media churn)'),
  pandemic: fx('pall', 3, { area: true, radius: 3, flash: 'sick' }), // and the pall on each reached town (STATE_FX.pandemicTown)
  peace: fx('ring', 2, { area: true, radius: 3 }), religion_extinct: fx('smoke', 2), religion_founded: fx('star', 2),
  revolution: fx('fire', 1.5, { then: fx('flag', 1.5) }), royal_marriage: fx('heal', 1.5), ruler_death: none(FREQUENT), scenario: none('scenario goals'),
  schism: fx('clash', 1.5), sea_level: fx('foam', 2.5), // gradual rise: foam lapping the coast, not a breaking crest
  secession: fx('flag', 2), secularization: none('gradual process'),
  settlement_founded: fx('banner', 1.5), settlement_lost: fx('smoke_dark', 2), settlement_transfer: fx('flag', 1.5), siege: fx('smoke', 1.5),
  'space_*': fx('steam', 2), species_extinct: fx('skull', 1.5), sports_champion: fx('firework', 2), sports_cup: fx('firework', 2),
  state_religion: fx('star', 1.5), subspecies: fx('sparkle', 1.5), succession_crisis: none('court politics: shown in the news feed'),
  tech: none(FREQUENT), tech_first: fx('book', 1.5), tech_lead: none(FREQUENT), tech_lost: fx('smoke', 1.5), trade_disrupted: none('route-level change: shown on the trade overlay'),
  trade_route: fx('coin', 1.5), 'treaty_*': fx('ring', 1.5, { area: true, radius: 2 }), treaty_arms_control: fx('ring', 1.5, { area: true, radius: 2 }),
  ultimatum: none('a diplomatic note: no place'), union: fx('flag', 1.5, { then: fx('ring', 1.5, { area: true, radius: 3 }) }),
  uprising_crushed: fx('fire', 1.2, { then: fx('smoke', 1.5) }), war_declared: fx('banner', 1.2, { then: fx('clash', 1.2) }), war_joined: fx('banner', 1.5),
  weapon_first: fx('star', 1.5), world_created: none('world setup'), world_games: fx('firework', 2.5),
  zombie_cure: fx('heal', 1.5), zombie_refugees: fx('dust', 1.5), zombie_spread: fx('skull', 1.5),
};

/** Effect sprites no concept uses, with the reason (the coverage test checks this list). */
export const UNUSED_SPRITES: Record<string, string> = {
  'fx.rain': 'the weather itself: the traffic layer draws it over wet land',
  'fx.snow': 'the weather itself: the traffic layer draws it over cold land',
  'fx.wisp': 'the smoke of working chimneys: the town layers draw it, not a concept',
  'fx.sick': 'drawn by the renderer on every town with more than 1% infected (sickMarker), not by a concept',
};

export function eventEntry(type: string): FxEntry | undefined {
  const exact = FX_BY_EVENT[type];
  if (exact) return exact;
  for (const k of Object.keys(FX_BY_EVENT)) if (k.endsWith('*') && type.startsWith(k.slice(0, -1))) return FX_BY_EVENT[k];
  return undefined;
}

// ------------------------------------------------------------------------------- emitting

/** How many effects of this kind are alive within 2 tiles. */
function nearby(sim: Sim, kind: string, x: number, y: number): number {
  let n = 0;
  for (const f of sim.fx) if (f.kind === kind && (f.x - x) ** 2 + (f.y - y) ** 2 <= 4) n++;
  return n;
}

/** Push one spec at (x, y). `r` is the power or disaster radius for area rings. Throttled per place. */
export function emitFx(sim: Sim, spec: FxSpec, x: number, y: number, r = 0, more?: Pick<VisualFx, 'placed' | 'tiles' | 'path'>): void {
  // inside a power that draws its own effect, the systems it sets off stay quiet (one tap, one effect)
  if ((sim.cache.fxPower as PowerScope | undefined)?.own) return;
  if (spec.world) x = y = -1; // over the cold ends of the map, wherever the tap was
  if (x >= 0 ? nearby(sim, spec.kind, x, y) >= (spec.cap ?? 3) : sim.fx.some((f) => f.kind === spec.kind)) return;
  const ring = spec.area ? Math.max(1, spec.radius ?? r) : 0;
  addFx(sim, spec.kind, x, y, spec.dur, r || undefined, { ring: ring || undefined, then: spec.then, flash: spec.flash, sprite: spec.sprite, label: spec.label, ...more });
}

interface PowerScope { placed: { x: number; y: number } | null; own: boolean }

/**
 * Run a god power with the event hook muted: one tap draws one effect. The power's effect is drawn at
 * the place its first placed event names (the affected settlement), else at the tap point.
 */
export function withPowerFx<T>(sim: Sim, id: string, x: number, y: number, r: number, run: () => T, applied: (res: T) => boolean): T {
  const prev = sim.cache.fxPower as PowerScope | undefined;
  const own = isSpec(FX_BY_POWER[id]);
  const scope: PowerScope = { placed: null, own };
  sim.cache.fxPower = scope;
  const { person = 0, herd = 0 } = sim.w.ids;
  let res: T;
  try {
    res = run();
  } finally {
    sim.cache.fxPower = prev;
  }
  if (applied(res)) {
    const e = FX_BY_POWER[id];
    if (isSpec(e)) emitFx(sim, e, scope.placed?.x ?? x, scope.placed?.y ?? y, r, e.kind === 'fx.hand' ? { placed: { person: [person + 1, sim.w.ids.person ?? 0], herd: [herd + 1, sim.w.ids.herd ?? 0] } } : undefined);
  }
  return res;
}

/** The event hook (called by logEvent). Events without a place only flash. */
export function eventFx(sim: Sim, ev: HistoryEvent): void {
  const scope = sim.cache.fxPower as PowerScope | undefined;
  if (scope) {
    if (!scope.placed && ev.x >= 0 && ev.y >= 0) scope.placed = { x: ev.x, y: ev.y };
    return;
  }
  const e = eventEntry(ev.type);
  if (!isSpec(e) || ev.importance < (e.minImportance ?? 2)) return;
  if (ev.x >= 0 && ev.y >= 0) emitFx(sim, e, ev.x, ev.y);
  else if (e.world) emitFx(sim, e, -1, -1);
  else if (e.flash) addFx(sim, 'flash', -1, -1, 0.4, undefined, { flash: e.flash });
}
