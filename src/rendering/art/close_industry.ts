/**
 * Close-zoom art for the food, extraction, industry, energy, military, transport and special types (art sub-project 2,
 * Task 11): bld32.<TYPE>.<tier>.<front|back> grids for the 36 types the earlier slices did not draw. Residential types
 * are drawn as lots (close_housing.ts); the civic and commerce types are in close_civic.ts.
 *
 * Each type has one dominant material and one silhouette cue, so it reads at sheet scale: a barn and silo, a pasture
 * fence, a fishery's net rack, a plantation's pale colonnade, a greenhouse's pale glazing, a sawmill's log pile and saw,
 * a quarry's steps and derrick, a mine headframe, a pumpjack, a workshop chimney, a forge's glowing arch, a mill's tall
 * block, a factory's sawtooth roof, a steel mill's furnace stack, a refinery's columns, a chip fab's roof units, a robot
 * arm, the fossil stacks, a nuclear cooling tower, solar rows, a wind turbine, a fusion dome, a dam, barracks with a
 * flagpole, walls with battlements, a fort with corner towers, a radar dish, a ship at a pier, a silo hatch, a station
 * with track, an airport tower, a hangar on a runway, a spaceport gantry, a space-elevator cable, data-centre racks and
 * aqueduct arches.
 *
 * Pattern codes and material ramps are those of close_civic.ts. Every literal 'E' is the skin key: write outline cells
 * with run() or a material's `o` key. Steel and iron use the grey rock ramp (never blue). Industrial glazing is dark grey
 * (literal '2'). No glass key is used: blue glass stays with the office and the tier-7 lab.
 */
import type { SpriteSheet } from './types';
import { faces } from './close_civic';
import {
  BRICK, CONCRETE, STONE, TIMBER, SLATE, type Built, type Door, type Mat, run, gable, plain, centre, fitTo, storeys, doorOf, put,
} from './close_civic';

/** Steel and iron: the grey rock ramp (outline '1'). */
const IRON: Mat = { o: '1', w: '3', l: '4', g: '2' };
/** Thatch and terracotta tile roofs, for gable(): raw outline and fill keys. */
const THATCH = { o: 'Φ', f: '&' } as const;
const TILE = { o: 'Ξ', f: '%' } as const;

/** Each type's entrance key (its door or gate), stamped on the front foot. Distinct across the 36 types. */
export const INDUSTRY_ENTRANCE: Record<string, string> = {
  FARM: 'κ', PASTURE: 'μ', FISHERY: 'τ', PLANTATION: 'ρ', GREENHOUSE: '2', LUMBER: 'υ', QUARRY: 'φ', MINE: 'θ', OIL_WELL: 'ι',
  WORKSHOP: 'ξ', SMITHY: 'ν', MILL: 'π', FACTORY: 'α', STEEL_MILL: 'β', REFINERY: 'γ', CHIP_FAB: 'δ', ROBOT_FACTORY: 'η',
  POWER_FOSSIL: 'χ', POWER_NUCLEAR: 'D', SOLAR: 'E', WIND: 'I', FUSION: 'J', HYDRO: 'X', BARRACKS: 'Y', WALL: 'k', FORT: 'l',
  MILITARY_BASE: 'A', AIRBASE: 'B', NAVAL_BASE: 'C', SILO: 'P', STATION: 'K', AIRPORT: 'λ', SPACEPORT: 'm', MEGASTRUCTURE: 'e',
  DATA_CENTER: 'g', AQUEDUCT: 'b',
};

// ───────────────────────────── helpers (every row is exactly W cells) ─────────────────────────────

/** A row `W` cells wide: `s` padded with transparency. */
const pad = (s: string, W: number): string => fitTo(s, W, '.');
/** `n` copies of a row. */
const rep = (row: string, n: number): string[] => Array.from({ length: n }, () => row);
/** The row under `top`: `fill` under each solid cell, outline under each gap and at both ends (no open cell). */
function under(top: string, m: Mat, fill: string): string {
  return [...top].map((c, x) => (c === '.' || x === 0 || x === top.length - 1 ? m.o : fill)).join('');
}
/** Parts side by side, bottom-aligned, `gap` transparent cells between them. */
function beside(parts: string[][], gap = 0): string[] {
  const H = Math.max(...parts.map((p) => p.length));
  const lifted = parts.map((p) => [...rep('.'.repeat(p[0].length), H - p.length), ...p]);
  const sep = '.'.repeat(gap);
  return Array.from({ length: H }, (_, y) => lifted.map((p) => p[y]).join(sep));
}
/** A solid outline row. */
const edge = (m: Mat, W: number): string => plain(m.o, W);
/** Outline at both ends, `inner` fitted between (the inner fill is literal). */
const bar = (outline: string, inner: string, W: number): string => outline + fitTo(inner, W - 2) + outline;
/** A chimney, 3 wide: a cap, a shaft of `h` rows, and an optional glow band (a raw key) under the cap. */
function stack(m: Mat, h: number, glow?: string): string[] {
  return [run(m, 'EEE'), ...Array.from({ length: h - 1 }, (_, i) => run(m, i === 0 && glow ? `E${glow}E` : 'EWE'))];
}
/** A round silo, 4 wide, `h` rows: a domed cap, then walls. */
function silo(m: Mat, roof: Mat, h: number): string[] {
  return [run(roof, '.EE.'), run(roof, 'EEEE'), ...rep(run(m, 'EWWE'), h - 2)];
}
/** A gable roof of `rows` rows over `W` cells (raw keys), then a full eave row. */
function roofGable(o: string, f: string, W: number, rows: number): string[] {
  return [...centre(gable(o, f, W - 1, rows), W), plain(o, W)];
}
/** A lattice tower, `W` wide and `h` rows: a cross-bar every third row, legs at both ends and the centre. */
function lattice(m: Mat, W: number, h: number): string[] {
  const legs = Array.from({ length: W }, (_, x) => (x === 0 || x === W - 1 || x === Math.floor(W / 2) ? m.o : '.')).join('');
  return Array.from({ length: h }, (_, y) => (y % 3 === 0 ? run(m, 'E'.repeat(W)) : legs));
}
/** A door `w` wide at column `at`, `h` rows tall, with a transom key above it. */
const door = (at: number, w: number, key: string, h = 2, transom = 'O'): Door => ({ at, w, key, transom, h });

// ───────────────────────────── FOOD ─────────────────────────────

/** A row centred in W cells. */
const ctrRow = (s: string, W: number): string => centre([s], W)[0];

/** Farm: a crop plot (0); a timber barn with a loft opening (1); a brick barn with a tile roof and a slate silo (3); a steel
 * barn and silo (5); a concrete barn with a tall silo (6). */
function farm(t: number): Built {
  const key = INDUSTRY_ENTRANCE.FARM;
  if (t === 0) {
    const crop = (k: string) => `h${k.repeat(12)}h`;
    return { body: ['a'.repeat(14), crop('Y'), crop('j'), crop('Y'), crop('j'), crop('Y'), crop('j'), 'a'.repeat(14)], door: doorOf(14, 3, key, 2, 'a') };
  }
  if (t === 1) {
    const W = 14, walls = storeys(TIMBER, 'WWWWWWWWWWWW', W, 6);
    walls[1] = put(walls[1], 5, 'aaaa'); // the loft opening under the gable
    return { body: [...roofGable(THATCH.o, THATCH.f, W, 5), ...walls, edge(TIMBER, W)], door: doorOf(W, 3, key) };
  }
  if (t === 3 || t === 5) {
    const m = t === 3 ? BRICK : IRON, [o, f] = t === 3 ? [TILE.o, TILE.f] : ['1', '4'];
    const hall = [...roofGable(o, f, 9, 4), ...storeys(m, 'WWWWWWW', 9, 7)];
    return { body: [...beside([hall, silo(CONCRETE, SLATE, 13)], 1), edge(m, 14)], door: door(3, 3, key) };
  }
  const hall = [edge(CONCRETE, 9), ...storeys(CONCRETE, 'WWWWWWW', 9, 8)];
  return { body: [...beside([hall, silo(CONCRETE, SLATE, 16)], 1), edge(CONCRETE, 14)], door: door(3, 3, key) };
}

/** Pasture: a rail fence round a paddock, a lean-to shelter on the left, a gate in the foot. Timber at 1, steel at 5. */
function pasture(t: number): Built {
  const W = 14, m = t === 1 ? TIMBER : IRON, [ro, rf] = t === 1 ? [THATCH.o, THATCH.f] : ['1', '4'];
  const grass = (k: string) => `${m.o}${k.repeat(6)}${m.o}`;
  return {
    body: [
      pad(`${m.o}.`.repeat(7), W), // the fence posts
      edge(m, W), // the top rail
      `${m.o}${ro.repeat(6)}${'.'.repeat(6)}${m.o}`, // the shelter roof
      `${m.o}${rf.repeat(6)}${'.'.repeat(6)}${m.o}`, // the shelter wall
      grass('jk'), grass('kj'), grass('jk'), grass('kj'), grass('jk'),
      edge(m, W),
    ],
    door: doorOf(W, 3, INDUSTRY_ENTRANCE.PASTURE),
  };
}

/** Fishery: a net of outline cells on a rope, a rail, and a plank pier. Timber at 0, brick at 3, concrete at 6. */
function fishery(t: number): Built {
  const W = 14, m = t === 0 ? TIMBER : t === 3 ? BRICK : CONCRETE;
  const net = (y: number) => `${m.o}${Array.from({ length: 10 }, (_, x) => ((x + y) % 2 === 0 ? m.o : '.')).join('')}${m.o}`;
  const solid = edge(m, W);
  return {
    body: [
      solid, // the rope
      pad(`.${net(1)}.`, W), pad(`.${net(2)}.`, W), // the net
      solid, // the top rail: solid under the net, so the transom below has a solid cell above
      solid, // the lintel row under the door
      bar(m.o, m.w.repeat(12), W), // the plank pier
      bar(m.o, m.w.repeat(12), W),
      edge(m, W),
    ],
    door: door(5, 3, INDUSTRY_ENTRANCE.FISHERY, 2, m.o),
  };
}

/** Plantation: a brick manor with a tile roof, pale colonnade bays, and a crop strip above the plinth. */
function plantation(): Built {
  const W = 13, m = BRICK;
  return {
    body: [
      ...roofGable(TILE.o, TILE.f, W, 5),
      ...storeys(m, fitTo('VWW'.repeat(6), W - 2), W, 7),
      bar('h', 'YkYkYkYkYkY', W),
      edge({ o: 'h', w: 'h', l: 'h', g: 'h' }, W),
    ],
    door: doorOf(W, 3, INDUSTRY_ENTRANCE.PLANTATION),
  };
}

/** Greenhouse: a pale glazed ridge over grey mullions, a bed of plants at the foot. Pale panes, no glass key. */
function greenhouse(t: number): Built {
  const W = 14, g: Mat = { o: '1', w: '6', l: '6', g: '3' };
  return {
    body: [
      ...roofGable('1', '6', W, t === 6 ? 4 : 5),
      ...storeys(g, fitTo('66363666366636', W - 2), W, t === 6 ? 6 : 7),
      bar('h', 'jhjhjhjhjhjh', W),
      edge(g, W),
    ],
    door: doorOf(W, 3, INDUSTRY_ENTRANCE.GREENHOUSE),
  };
}

// ───────────────────────────── EXTRACTION ─────────────────────────────

/** Sawmill: a log pile of round ends beside a shed with a steel saw blade on its wall. Timber at 1, steel at 5. */
function lumber(t: number): Built {
  const m = t === 1 ? TIMBER : IRON, shedW = 8;
  const logs = [plain(m.o, 5), ...rep(run(m, 'EeeeE'), 3), plain(m.o, 5)]; // round log ends, outlined top and bottom
  const shed = [...roofGable(m.o, t === 1 ? 'd' : '4', shedW, 3), ...storeys(m, 'WWWWWW', shedW, 5)];
  for (let y = 0; y < 3; y++) shed[4 + y] = put(shed[4 + y], 2, ['111', '141', '111'][y]); // the saw blade on the wall
  return { body: [...beside([logs, shed], 1), edge(m, 14)], door: door(8, 3, INDUSTRY_ENTRANCE.LUMBER) };
}

/** Quarry: stepped stone terraces (each with an outline cap) down to a cut face, with a lattice derrick on the right. */
function quarry(): Built {
  const steps = [4, 6, 9].flatMap((w) => [plain('Σ', w), `Σ${'υ'.repeat(w - 2)}Σ`].map((r) => ctrRow(r, 9)));
  const face = [bar('Σ', 'sus', 9), bar('Σ', 'uss', 9), bar('Σ', 'sus', 9)];
  return { body: [...beside([[...steps, ...face], lattice(STONE, 4, 9)], 1), edge(STONE, 14)], door: door(3, 3, INDUSTRY_ENTRANCE.QUARRY) };
}

/** Mine: a headframe (sheave wheel and lattice legs) over a shaft house, with a spoil heap on the right. Timber at 1, steel
 * at 5, concrete at 6. Every cross-bar sits on the house, so the house's top row is solid. */
function mine(t: number): Built {
  const m = t === 1 ? TIMBER : t === 5 ? IRON : CONCRETE;
  const frame = [
    ctrRow(run(m, '.EEE.'), 7), ctrRow(run(m, 'E444E'), 7), ctrRow(run(m, '.EEE.'), 7),
    run(m, 'E.....E'), run(m, 'E.....E'), run(m, 'EEEEEEE'), run(m, 'E.....E'), run(m, 'E.....E'), run(m, 'EEEEEEE'),
  ];
  const house = storeys(m, 'WWWWW', 7, 4);
  const heap = [run(STONE, '.EEEEE'), run(STONE, 'EssssE'), run(STONE, 'EuuuuE'), run(STONE, 'EssssE')];
  return { body: [...beside([[...frame, ...house], heap], 1), edge(m, 14)], door: door(2, 3, INDUSTRY_ENTRANCE.MINE) };
}

/** Oil well: a pumpjack (samson post, walking beam, horsehead, counterweight) beside a storage tank with a valve door. */
function oilWell(t: number): Built {
  const m = t === 5 ? IRON : CONCRETE;
  const jack = [
    'EE.......', 'EEEEEEEEE', '.E...E..E', '..E.E...E', '...E....E', '..E.E...E', '.E.....EE', 'E.......E', 'E.......E', 'EEEEEEEEE',
  ].map((r) => run(m, r));
  const tank = [run(m, '.EE.'), ...rep(run(m, 'EWWE'), 6), run(m, 'EEEE')];
  return { body: [...beside([jack, tank], 1), edge(m, 14)], door: door(11, 2, INDUSTRY_ENTRANCE.OIL_WELL) };
}

// ───────────────────────────── INDUSTRY ─────────────────────────────

/** Workshop: a long shed with a tall chimney and a team sign on its wall. Timber at 1, brick at 3. */
function workshop(t: number): Built {
  const m = t === 1 ? TIMBER : BRICK, [o, f] = t === 1 ? [THATCH.o, THATCH.f] : [TILE.o, TILE.f];
  const hall = [...roofGable(o, f, 10, 3), ...storeys(m, 'WWWWWWWW', 10, 6)];
  hall[5] = put(hall[5], 2, 'TTTTTT');
  return { body: [...beside([hall, stack(m, 14)], 1), edge(m, 14)], door: door(3, 3, INDUSTRY_ENTRANCE.WORKSHOP) };
}

/** Smithy: a stone or brick hall with an orange forge arch on the front and a chimney with a glowing cap. */
function smithy(t: number): Built {
  const m = t === 1 ? STONE : BRICK, [o, f] = t === 1 ? [THATCH.o, THATCH.f] : [TILE.o, TILE.f];
  const hall = [...roofGable(o, f, 10, 3), ...storeys(m, 'WWWWWWWW', 10, 6)];
  return { body: [...beside([hall, stack(m, 14, 'F')], 1), edge(m, 14)], door: door(3, 4, INDUSTRY_ENTRANCE.SMITHY, 3, 'F') };
}

/** Mill: a tall brick block of dark windows with a flat parapet, and a chimney beside it. */
function mill(): Built {
  const block = [edge(BRICK, 10), ...storeys(BRICK, '2W2W2W2W', 10, 12)];
  return { body: [...beside([block, stack(BRICK, 16)], 1), edge(BRICK, 14)], door: door(3, 3, INDUSTRY_ENTRANCE.MILL) };
}

/** Factory: a sawtooth roof of three north-light teeth over a plain wall. Brick at 5, concrete at 6, steel at 7. */
function factory(t: number): Built {
  const m = t === 5 ? BRICK : t === 6 ? CONCRETE : IRON, W = 14;
  const tooth = ['...E', '..EE', '.EWE', 'EWWE'];
  return {
    body: [...tooth.map((r) => pad(run(m, r.repeat(3)), W)), edge(m, W), ...storeys(m, '2W2W2W2W2W2W', W, 8), edge(m, W)],
    door: door(5, 4, INDUSTRY_ENTRANCE.FACTORY, 3),
  };
}

/** Steel mill: a steel shed with a glowing furnace arch, and a tall stack with a glowing cap. */
function steelMill(): Built {
  const hall = [...roofGable('1', '4', 10, 4), ...storeys(IRON, 'WWWWWWWW', 10, 7)];
  return { body: [...beside([hall, stack(IRON, 17, 'F')], 1), edge(IRON, 14)], door: door(3, 4, INDUSTRY_ENTRANCE.STEEL_MILL, 3, 'F') };
}

/** Refinery: three columns with domed heads and a flare stack with a glowing tip, on a steel slab and a plinth pad. */
function refinery(): Built {
  const vessel = (h: number) => [run(IRON, '.E.'), run(IRON, 'EEE'), ...rep(run(IRON, 'EWE'), h - 2)];
  const cols = beside([beside([vessel(12), vessel(14), vessel(10)], 1), stack(IRON, 17, 'F')]);
  const slab = under(cols[cols.length - 1], IRON, IRON.w);
  const pad2 = bar(IRON.o, IRON.w.repeat(12), 14);
  return { body: [...cols, slab, pad2, pad2, edge(IRON, 14)], door: door(5, 3, INDUSTRY_ENTRANCE.REFINERY, 2, IRON.o) };
}

/** Chip fab: a grey concrete clean hall with roof units (boxes with fans) and an exhaust stack. */
function chipFab(): Built {
  const top = pad(run(IRON, '.EEE.EEE.'), 10);
  const hall = [top, under(top, IRON, IRON.w), edge(CONCRETE, 10), ...storeys(CONCRETE, '}W}}W}}}W', 10, 8)];
  return { body: [...beside([hall, stack(CONCRETE, 18)], 1), edge(CONCRETE, 14)], door: door(3, 3, INDUSTRY_ENTRANCE.CHIP_FAB) };
}

/** Robot factory: a steel hall with a jointed robot arm on its roof. */
function robotFactory(): Built {
  const W = 14;
  const arm = [
    '...EEE.......', '...E4E.......', '...E4EEEEEEE.', '...E4E4444E..', '...EEEEEEEEE.', '.......EEE....', '.......E4E....', '.......EEE....',
  ].map((r) => pad(run(IRON, r), W));
  return { body: [...arm, edge(IRON, W), ...storeys(IRON, 'WWWWWWWWWWWW', W, 8), edge(IRON, W)], door: door(5, 4, INDUSTRY_ENTRANCE.ROBOT_FACTORY, 3) };
}

// ───────────────────────────── ENERGY ─────────────────────────────

/** Fossil plant: a boiler house with two tall stacks. Brick at 5, concrete at 6. */
function powerFossil(t: number): Built {
  const m = t === 5 ? BRICK : CONCRETE;
  const house = [edge(m, 6), ...storeys(m, 'WWWW', 6, 6)];
  return { body: [...beside([house, stack(m, 18), stack(m, 14)], 1), edge(m, 14)], door: door(1, 3, INDUSTRY_ENTRANCE.POWER_FOSSIL) };
}

/** Nuclear plant: an hourglass cooling tower (a solid throat row at its head) beside a concrete containment dome. */
function powerNuclear(): Built {
  const widths = [7, 7, 6, 5, 5, 5, 6, 7, 7, 8, 8, 9, 9, 9];
  const tower = widths.map((w, i) => ctrRow(run(CONCRETE, `E${(i === 0 ? '[' : ']').repeat(w - 2)}E`), 9));
  tower[0] = ctrRow(run(CONCRETE, 'E'.repeat(7)), 9);
  const dome = [run(CONCRETE, 'EEEE'), run(CONCRETE, 'E}}E'), run(CONCRETE, 'E{{E'), run(CONCRETE, 'E][E')];
  return { body: [...beside([tower, dome], 1), edge(CONCRETE, 14)], door: door(4, 3, INDUSTRY_ENTRANCE.POWER_NUCLEAR) };
}

/** Solar: rows of slate panels on frames, with outline lines between the rows. Three rows at 6, four at 7. */
function solar(t: number): Built {
  const W = 14;
  const panel = [`Θ`.repeat(W), ...rep(`Θ${'_~'.repeat(6)}Θ`, 2)];
  const field = Array.from({ length: t === 6 ? 3 : 4 }, () => panel).flat();
  return { body: [...field, edge(SLATE, W)], door: door(5, 3, INDUSTRY_ENTRANCE.SOLAR) };
}

/** Wind turbine: a steel tower with a hub, one blade up and two side blades, on a three-row base. */
function wind(): Built {
  const W = 14;
  const up = [run(IRON, 'EEE'), ...rep(run(IRON, 'E6E'), 4)].map((r) => ctrRow(r, W));
  const hub = ctrRow(run(IRON, 'EEEEE'), W);
  const side = pad(`${run(IRON, 'EEEEE')}${'.'.repeat(4)}${run(IRON, 'EEEEE')}`, W);
  const tower = [run(IRON, 'EEE'), ...rep(run(IRON, 'EWE'), 7)].map((r) => ctrRow(r, W));
  const base = [run(IRON, 'EEEEE'), run(IRON, 'EWWWE'), run(IRON, 'EWWWE')].map((r) => ctrRow(r, W));
  return { body: [...up, hub, side, ...tower, ...base, edge(IRON, W)], door: door(5, 3, INDUSTRY_ENTRANCE.WIND) };
}

/** Fusion hall: a concrete dome with a gold ring of coils and a dark port row. */
function fusion(): Built {
  const W = 14;
  const dome = [run(CONCRETE, 'EEE'), ...[5, 7, 9, 11, 13].map((w) => run(CONCRETE, `E${']'.repeat(w - 2)}E`))].map((r) => ctrRow(r, W));
  return {
    body: [...dome, edge(CONCRETE, W), ...storeys(CONCRETE, 'YYYYYYYYYYYY', W, 1), ...storeys(CONCRETE, 'WWW2WWWW2WWW', W, 7), edge(CONCRETE, W)],
    door: door(5, 4, INDUSTRY_ENTRANCE.FUSION, 3),
  };
}

/** Hydro dam: a concrete gravity dam, narrow at the crest and wide at the foot, with a solid crest. */
function hydro(): Built {
  const W = 14;
  const body = [6, 8, 10, 12, 14, 14, 14, 14].map((w, i) => ctrRow(run(CONCRETE, i === 0 ? 'E'.repeat(w) : `E${'['.repeat(w - 2)}E`), W));
  return { body: [...body, edge(CONCRETE, W)], door: door(5, 3, INDUSTRY_ENTRANCE.HYDRO) };
}

// ───────────────────────────── MILITARY ─────────────────────────────

/** Barracks: a long low block under a flagpole with a team flag. Timber at 1, brick at 3, concrete at 6. */
function barracks(t: number): Built {
  const m = t === 1 ? TIMBER : t === 3 ? BRICK : CONCRETE, W = 14;
  const pole = [pad(run(m, '..E'), W), pad(run(m, '..EEEE'), W), pad(run(m, '..ETTE'), W), pad(run(m, '..EEEE'), W), pad(run(m, '..E'), W)];
  return { body: [...pole, edge(m, W), ...storeys(m, 'W2WWW2WWW2WW', W, 5), edge(m, W)], door: door(6, 3, INDUSTRY_ENTRANCE.BARRACKS) };
}

/** Walls: a timber palisade of pointed stakes (0 and 1), then a stone or brick curtain wall with battlements (2 to 4). */
function walls(t: number): Built {
  const W = 14;
  if (t <= 1) {
    const stakes = Array.from({ length: W }, (_, x) => (x % 2 === 0 ? 'a' : '.')).join('');
    const gaps = Array.from({ length: W }, (_, x) => (x % 2 === 1 || x === 0 || x === W - 1 ? 'a' : 'c')).join('');
    return { body: [stakes, gaps, ...rep(bar('a', 'cccccccccccc', W), t === 0 ? 4 : 6), edge(TIMBER, W)], door: door(5, 4, INDUSTRY_ENTRANCE.WALL, 3) };
  }
  const m = t === 4 ? BRICK : STONE;
  const crest = Array.from({ length: W }, (_, x) => (x % 3 === 2 ? '.' : m.o)).join('');
  return { body: [crest, under(crest, m, m.w), ...storeys(m, 'WWWWWWWWWWWW', W, t >= 3 ? 8 : 6), edge(m, W)], door: door(5, 4, INDUSTRY_ENTRANCE.WALL, 3) };
}

/** Fort: a stone or brick fortress with battlements and corner towers. Timber palisade fort at tier 1. */
function fort(t: number): Built {
  const W = 14, m = t === 1 ? TIMBER : t === 3 ? STONE : t === 4 ? BRICK : CONCRETE;
  const cap = Array.from({ length: W }, (_, x) => (x < 3 || x > 10 ? m.o : '.')).join('');
  const tower = Array.from({ length: W }, (_, x) => (x < 3 || x > 10 ? (x === 1 || x === 12 ? m.w : m.o) : '.')).join('');
  const crest = Array.from({ length: W }, (_, x) => (x < 3 || x > 10 || x % 2 === 0 ? m.o : '.')).join('');
  return {
    body: [cap, tower, crest, under(crest, m, m.w), ...storeys(m, 'WWWWWWWWWWWW', W, 1), ...storeys(m, 'WW2W2W2WW2W', W, 4), edge(m, W)],
    door: door(5, 4, INDUSTRY_ENTRANCE.FORT, 3),
  };
}

/** Military base: a concrete block with a radar dish on a mast. */
function militaryBase(): Built {
  const W = 14;
  const dish = [run(IRON, 'EEEEEEE'), run(IRON, 'E66666E'), run(IRON, 'EEEEEEE')].map((r) => ctrRow(r, W));
  const mast = [run(IRON, 'EEE'), ...rep(run(IRON, 'EWE'), 3)].map((r) => ctrRow(r, W));
  return {
    body: [...dish, ...mast, edge(CONCRETE, W), ...storeys(CONCRETE, 'W2W2W2W2W2W2', W, 7), edge(CONCRETE, W)],
    door: door(5, 3, INDUSTRY_ENTRANCE.MILITARY_BASE),
  };
}

/** Air base (two tiles): a Quonset hangar on a runway, the hangar door in its foot. */
function airbase(): Built {
  const W = 26;
  const roof = ctrRow(run(IRON, '.EEEEEEEEEEEE.'), W);
  return {
    body: [roof, under(roof, IRON, IRON.w), ...storeys(IRON, 'W'.repeat(24), W, 4), bar(CONCRETE.o, '2'.repeat(24), W), bar(CONCRETE.o, '2662'.repeat(6), W), edge(CONCRETE, W)],
    door: door(9, 8, INDUSTRY_ENTRANCE.AIRBASE, 3),
  };
}

/** Naval base: a grey warship with a mast at a stone pier. */
function navalBase(): Built {
  const W = 14;
  const mast = [ctrRow(run(IRON, 'E'), W), ctrRow(run(IRON, 'E'), W), ctrRow(run(IRON, 'E'), W)];
  const superstructure = [ctrRow(run(IRON, 'EEEEEE'), W), ctrRow(run(IRON, 'EWWWWE'), W)];
  return {
    body: [...mast, ...superstructure, ctrRow(run(IRON, 'E'.repeat(12)), W), bar(STONE.o, 'u'.repeat(12), W), edge(STONE, W)],
    door: door(5, 3, INDUSTRY_ENTRANCE.NAVAL_BASE),
  };
}

/** Missile silo: a round concrete hatch on a pad, with a bunker door in the pad's foot. */
function silo6(): Built {
  const W = 14;
  const hatch = [run(IRON, '.EEEEE.'), run(IRON, 'EWWWWWE'), run(IRON, 'EWWWWWE'), run(IRON, 'EEEEEEE')].map((r) => ctrRow(r, W));
  return {
    body: [...hatch, edge(CONCRETE, W), ...rep(bar(CONCRETE.o, ']'.repeat(12), W), 3), edge(CONCRETE, W)],
    door: door(5, 3, INDUSTRY_ENTRANCE.SILO),
  };
}

// ───────────────────────────── TRANSPORT ─────────────────────────────

/** Railway station: a hall under a steel canopy, with its platform and a track at the foot. Brick at 5, stone at 6, steel at 7. */
function station(t: number): Built {
  const W = 14, m = t === 5 ? BRICK : t === 6 ? STONE : IRON;
  return {
    body: [
      run(IRON, 'E'.repeat(W)), run(IRON, `E${'4'.repeat(W - 2)}E`), // the canopy
      ...storeys(m, 'WW2WW2WW2WWW', W, 6),
      bar(STONE.o, '{'.repeat(W - 2), W), // the platform
      bar(TIMBER.o, 'c'.repeat(W - 2), W), // the sleepers
      bar(IRON.o, '3'.repeat(W - 2), W), // the rails
      edge(m, W),
    ],
    door: door(5, 3, INDUSTRY_ENTRANCE.STATION, 2),
  };
}

/** Airport (two tiles): a terminal with a tall control tower over it, on a dark apron strip. */
function airport(): Built {
  const W = 26;
  const tower = [run(CONCRETE, '.EEEEE.'), run(CONCRETE, 'E22222E'), run(CONCRETE, 'EWWWWWE'), run(CONCRETE, '.EWWWE.')];
  return {
    body: [...tower.map((r) => pad('.'.repeat(18) + r, W)), edge(CONCRETE, W), ...storeys(CONCRETE, 'W2W2W2W2W2W2W2W2W2W2W2W2', W, 6), bar(CONCRETE.o, '2'.repeat(24), W), edge(CONCRETE, W)],
    door: door(9, 3, INDUSTRY_ENTRANCE.AIRPORT),
  };
}

/** Spaceport (two tiles): a lattice launch gantry with a white rocket on the pad; the pad carries the door. */
function spaceport(t: number): Built {
  const W = 24, m = t === 7 ? IRON : CONCRETE;
  const rocket = ['.E.', 'EWE', 'EWE', 'EWE', 'EWE', 'EWE', 'EWE', 'EnE', 'EEE'].map((r) => run(m, r));
  const scene = centre(beside([lattice(m, 6, 16), rocket], 2), W);
  return {
    body: [...scene, under(scene[scene.length - 1], m, CONCRETE.w), bar(CONCRETE.o, ']'.repeat(22), W), bar(CONCRETE.o, ']'.repeat(22), W), edge(CONCRETE, W)],
    door: door(9, 3, INDUSTRY_ENTRANCE.SPACEPORT, 2, CONCRETE.o),
  };
}

/** Space elevator (two tiles): a tall thin cable to a counterweight, over a wide base station. */
function megastructure(): Built {
  const W = 20;
  return {
    body: [
      ctrRow(run(IRON, 'EEEEE'), W), ctrRow(run(IRON, 'EWWWE'), W), ctrRow(run(IRON, 'EEEEE'), W),
      ...Array.from({ length: 34 }, () => ctrRow(run(IRON, 'E'), W)),
      edge(IRON, W), ...storeys(IRON, 'W'.repeat(18), W, 4), edge(IRON, W),
    ],
    door: door(8, 4, INDUSTRY_ENTRANCE.MEGASTRUCTURE, 3),
  };
}

// ───────────────────────────── SPECIAL ─────────────────────────────

/** Data centre: a grey hall of racks with lit indicator dots, roof fans and two exhaust vents. */
function dataCenter(): Built {
  const W = 14;
  const fans = pad(run(IRON, '.E.E.E.E.E.'), W);
  return {
    body: [fans, under(fans, IRON, IRON.w), edge(IRON, W), ...Array.from({ length: 7 }, () => bar('1', '2O2O2O2O2O2O', W)), edge(IRON, W)],
    door: door(5, 3, INDUSTRY_ENTRANCE.DATA_CENTER),
  };
}

/** Aqueduct (tier 2): a stone channel with water, and a row of arches on stone piers. */
function aqueduct(): Built {
  const W = 14;
  return {
    body: [edge(STONE, W), bar('Σ', 'z'.repeat(W - 2), W), edge(STONE, W), bar('Σ', 'u'.repeat(W - 2), W), ...rep(bar('Σ', 'u111u111u111', W), 6), edge(STONE, W)],
    door: door(5, 4, INDUSTRY_ENTRANCE.AQUEDUCT, 3),
  };
}

// ───────────────────────────── the registry ─────────────────────────────

/** One type's faces across its tiers. Every row must be the same width: a ragged body is named here, not left to cast(). */
function typeFaces(key: string, tiers: number[], make: (t: number) => Built): SpriteSheet {
  return Object.assign({}, ...tiers.map((t) => {
    const { body, door: d, extra } = make(t);
    const widths = [...new Set(body.map((r) => r.length))];
    if (widths.length > 1) { RAGGED_FACES.push(`${key}.${t}: ${widths.join('/')}`); return {}; }
    return faces(`bld32.${key}.${t}`, body, d, false, extra);
  }));
}
/** Faces whose rows differ in width (a painter bug): none may exist. Named here so every one is visible at once. */
export const RAGGED_FACES: string[] = [];

/** Every food, extraction, industry, energy, military, transport and special type not yet drawn, keyed by type and tier. */
export const CLOSE_INDUSTRY_SPRITES: SpriteSheet = {
  ...typeFaces('FARM', [0, 1, 3, 5, 6], farm),
  ...typeFaces('PASTURE', [1, 5], pasture),
  ...typeFaces('FISHERY', [0, 3, 6], fishery),
  ...typeFaces('PLANTATION', [4], plantation),
  ...typeFaces('GREENHOUSE', [6, 7], greenhouse),
  ...typeFaces('LUMBER', [1, 5], lumber),
  ...typeFaces('QUARRY', [1], quarry),
  ...typeFaces('MINE', [1, 5, 6], mine),
  ...typeFaces('OIL_WELL', [5, 6], oilWell),
  ...typeFaces('WORKSHOP', [1, 3], workshop),
  ...typeFaces('SMITHY', [1, 3], smithy),
  ...typeFaces('MILL', [3, 4], mill),
  ...typeFaces('FACTORY', [5, 6, 7], factory),
  ...typeFaces('STEEL_MILL', [5], steelMill),
  ...typeFaces('REFINERY', [6], refinery),
  ...typeFaces('CHIP_FAB', [6], chipFab),
  ...typeFaces('ROBOT_FACTORY', [7], robotFactory),
  ...typeFaces('POWER_FOSSIL', [5, 6], powerFossil),
  ...typeFaces('POWER_NUCLEAR', [6], powerNuclear),
  ...typeFaces('SOLAR', [6, 7], solar),
  ...typeFaces('WIND', [6], wind),
  ...typeFaces('FUSION', [7], fusion),
  ...typeFaces('HYDRO', [6], hydro),
  ...typeFaces('BARRACKS', [1, 3, 6], barracks),
  ...typeFaces('WALL', [0, 1, 2, 3, 4], walls),
  ...typeFaces('FORT', [1, 3, 4, 6], fort),
  ...typeFaces('MILITARY_BASE', [6], militaryBase),
  ...typeFaces('AIRBASE', [6], airbase),
  ...typeFaces('NAVAL_BASE', [5, 6], navalBase),
  ...typeFaces('SILO', [6], silo6),
  ...typeFaces('STATION', [5, 6, 7], station),
  ...typeFaces('AIRPORT', [6], airport),
  ...typeFaces('SPACEPORT', [6, 7], spaceport),
  ...typeFaces('MEGASTRUCTURE', [7], megastructure),
  ...typeFaces('DATA_CENTER', [6], dataCenter),
  ...typeFaces('AQUEDUCT', [2], aqueduct),
};

