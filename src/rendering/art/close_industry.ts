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
import { canvas, plot, rowsOf, type Canvas } from './pixelDraw';
import {
  softFaces, SHADED_MATS, type Built, type Door, type Mat, run, gable, plain, centre, fitTo, storeys, wallW, doorOf, put,
} from './close_civic';

/** The shaded materials (layer 1b): the civic ones industry shares, and iron (the grey rock ramp, outline '1'). */
const { BRICK, CONCRETE, STONE, TIMBER, SLATE, IRON, OLIVE, BARN, SNOW } = SHADED_MATS as Record<'BRICK' | 'CONCRETE' | 'STONE' | 'TIMBER' | 'SLATE' | 'IRON' | 'OLIVE' | 'BARN' | 'SNOW', Mat>;
/** Thatch and terracotta tile roofs, for gable(): raw outline and fill keys. */
const THATCH = { o: 'Φ', f: 'Ɵ' } as const; // the thatch's lit-wall step (2), shaded by the shared pass (fix round 1)
const TILE = { o: 'Ξ', f: '%' } as const;

/** Each type's entrance key (its door or gate), stamped on the front foot. Distinct across the 36 types. */
export const INDUSTRY_ENTRANCE: Record<string, string> = {
  FARM: 'κ', PASTURE: 'μ', FISHERY: 'τ', PLANTATION: 'ρ', GREENHOUSE: '2', LUMBER: 'υ', QUARRY: 'φ', MINE: 'θ', OIL_WELL: 'ι',
  WORKSHOP: 'ξ', SMITHY: 'ν', MILL: 'π', FACTORY: 'α', STEEL_MILL: 'β', REFINERY: 'γ', CHIP_FAB: 'δ', ROBOT_FACTORY: 'η',
  POWER_FOSSIL: 'χ', POWER_NUCLEAR: 'D', SOLAR: 'E', WIND: 'I', FUSION: 'J', HYDRO: 'Λ', BARRACKS: 'M', WALL: 'k', FORT: 'l',
  MILITARY_BASE: 'A', AIRBASE: 'B', NAVAL_BASE: 'C', SILO: 'P', STATION: 'K', AIRPORT: 'λ', SPACEPORT: 'm', MEGASTRUCTURE: 'e',
  DATA_CENTER: 'g', AQUEDUCT: 'ꝺ',
};

// ───────────────────────────── helpers (every row is exactly W cells) ─────────────────────────────

/** A row `W` cells wide: `s` padded with transparency. */
const pad = (s: string, W: number): string => fitTo(s, W, '.');
/** `n` copies of a row. */
const rep = (row: string, n: number): string[] => Array.from({ length: n }, () => row);
/** The row under `top`: `fill` under each solid cell, outline under each gap and at both ends (no open cell). */
function under(top: string, m: Mat, fill: string): string {
  const cells = [...top].map((c, x) => (c === '.' || x === 0 || x === top.length - 1 ? m.o : fill));
  // a fill cell between two outline cells is a band of one: its top edge is the eave highlight (lit), not its wall colour
  return cells.map((c, x) => (c === fill && cells[x - 1] === m.o && cells[x + 1] === m.o ? m.l : c)).join('');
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
  if (t === 0) return farmPlot();
  if (t === 1) return farmBarn();
  if (t === 3 || t === 5) {
    const m = t === 3 ? BRICK : IRON, [o, f] = t === 3 ? [TILE.o, TILE.f] : ['1', '4'];
    const hall = [...roofGable(o, f, 17, 4), ...storeys(m, 'W'.repeat(15), 17, 7)];
    return { body: [...beside([hall, silo(CONCRETE, SLATE, 13)], 1), edge(m, 22)], door: door(3, 3, key) };
  }
  const hall = [edge(CONCRETE, 17), ...storeys(CONCRETE, 'W'.repeat(15), 17, 8)];
  return { body: [...beside([hall, silo(CONCRETE, SLATE, 16)], 1), edge(CONCRETE, 22)], door: door(3, 3, key) };
}




/** Greenhouse: a pale glazed ridge over grey mullions, a bed of plants at the foot. Pale panes, no glass key. */
function greenhouse(t: number): Built {
  const W = 14, g: Mat = { o: 'Ă', w: 'Ŵ', l: '7', d: '5', g: '3' };
  const roof = roofGable('Ă', 'Ŵ', W, t === 6 ? 4 : 5);
  return {
    body: [
      ...roof,
      ...storeys(g, fitTo('WW5WW5WWWW5W5W', W - 2), W, t === 6 ? 6 : 7),
      bar('h', 'ijijijijijij', W),
      edge(g, W),
    ],
    door: doorOf(W, 3, INDUSTRY_ENTRANCE.GREENHOUSE),
  };
}

// ───────────────────────────── EXTRACTION ─────────────────────────────


/** Quarry: stepped stone terraces (each with an outline cap) down to a cut face, with a lattice derrick on the right. */
function quarry(): Built {
  const steps = [4, 6, 9].flatMap((w) => [plain('Σ', w), `Σ${'s'.repeat(w - 2)}Σ`].map((r) => ctrRow(r, 9)));
  const face = [bar('Σ', 'susssss', 9), bar('Σ', 'ussssss', 9), bar('Σ', 'sssssss', 9)];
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
  const house = [...storeys(m, 'WWWWW', 7, 3), run(m, 'EDDDDDE')]; // the foot is the contact row: outline ends, deep shade inside
  // the spoil heap: the gate silhouette (a stone pile on the right), shaded as stone by the run convention (fix round 1 I4)
  const heap = [run(STONE, '.EEEEE'), run(STONE, 'EWWWWE'), run(STONE, 'EWWWWE'), run(STONE, 'EWWWWE')];
  return { body: [...beside([[...frame, ...house], heap], 1), edge(m, 14)], door: door(2, 3, INDUSTRY_ENTRANCE.MINE) };
}

/** Oil well: a pumpjack (samson post, walking beam, horsehead, counterweight) beside a storage tank with a valve door. */
function oilWell(t: number): Built {
  const m = t === 5 ? IRON : CONCRETE;
  const jack = [
    'EE.......', 'EEEEEEEEE', '.E...E..E', '..E.E...E', '...E....E', '..E.E...E', '.E.....EE', 'E.......E', 'EEEEEEEEE', 'EDDDDDDDE',
  ].map((r) => run(m, r));
  const tank = [run(m, '.EE.'), ...rep(run(m, 'EWWE'), 6), run(m, 'EWWE')];
  return { body: [...beside([jack, tank], 1), edge(m, 14)], door: door(11, 2, INDUSTRY_ENTRANCE.OIL_WELL) };
}

// ───────────────────────────── INDUSTRY ─────────────────────────────



/** Mill: a tall brick block of dark windows with a flat parapet, and a chimney beside it. */
function mill(): Built {
  const block = [edge(BRICK, 10), ...storeys(BRICK, 'ɠWɠWɠWɠW', 10, 11), wallW(BRICK, 'WWWWWWWW', 10)];
  return { body: [...beside([block, stack(BRICK, 16)], 1), edge(BRICK, 14)], door: door(3, 3, INDUSTRY_ENTRANCE.MILL) };
}

/** Factory: a sawtooth roof of three north-light teeth over a plain wall. Brick at 5, concrete at 6, steel at 7. */
function factory(t: number): Built {
  const m = t === 5 ? BRICK : t === 6 ? CONCRETE : IRON, W = 14;
  const tooth = ['...E', '..EE', '.EVE', 'EWWE'];
  return {
    body: [...tooth.map((r) => pad(run(m, r.repeat(3)), W)), edge(m, W), ...storeys(m, 'ɠWɠWɠWɠWɠWɠW', W, 7), wallW(m, 'W'.repeat(W - 2), W), edge(m, W)],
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
  const hall = [top, under(top, IRON, IRON.w), edge(CONCRETE, 10), ...storeys(CONCRETE, '{W{{W{{{W', 10, 8)];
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
  const dome = [run(CONCRETE, 'EEEE'), run(CONCRETE, 'E{{E'), run(CONCRETE, 'E{{E'), run(CONCRETE, 'E][E')];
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
  const up = [run(IRON, 'EEE'), ...rep(run(IRON, 'EŴE'), 4)].map((r) => ctrRow(r, W));
  const hub = ctrRow(run(IRON, 'EEEEE'), W);
  const side = pad(`${run(IRON, 'EEEEE')}${'.'.repeat(4)}${run(IRON, 'EEEEE')}`, W);
  const tower = [run(IRON, 'EEE'), ...rep(run(IRON, 'EWE'), 7)].map((r) => ctrRow(r, W));
  const base = [run(IRON, 'EEEEE'), run(IRON, 'EWWWE'), run(IRON, 'EWWWE')].map((r) => ctrRow(r, W));
  return { body: [...up, hub, side, ...tower, ...base, edge(IRON, W)], door: door(5, 3, INDUSTRY_ENTRANCE.WIND, 2, '1') };
}



// ───────────────────────────── MILITARY ─────────────────────────────




/** Military base: a concrete block with a radar dish on a mast. */
function militaryBase(): Built {
  const W = 14;
  const dish = [run(IRON, 'EEEEEEE'), run(IRON, 'EŴŴŴŴŴE'), run(IRON, 'EEEEEEE')].map((r) => ctrRow(r, W));
  const mast = [run(IRON, 'EEE'), ...rep(run(IRON, 'EWE'), 3)].map((r) => ctrRow(r, W));
  return {
    body: [...dish, ...mast, edge(CONCRETE, W), ...storeys(CONCRETE, 'WɠWɠWɠWɠWɠWɠ', W, 6), wallW(CONCRETE, 'W'.repeat(W - 2), W), edge(CONCRETE, W)],
    door: door(5, 3, INDUSTRY_ENTRANCE.MILITARY_BASE),
  };
}




// ───────────────────────────── TRANSPORT ─────────────────────────────

/** Railway station: a hall under a steel canopy, with its platform and a track at the foot. Brick at 5, stone at 6, steel at 7. */
function station(t: number): Built {
  const W = 14, m = t === 5 ? BRICK : t === 6 ? STONE : IRON;
  return {
    body: [
      run(IRON, 'E'.repeat(W)), run(IRON, `E${'4'.repeat(W - 2)}E`), // the canopy
      ...storeys(m, 'WWɠWWɠWWɠWWW', W, 6),
      bar(STONE.o, '{'.repeat(W - 2), W), // the platform
      bar(TIMBER.o, 'c'.repeat(W - 2), W), // the sleepers
      bar(IRON.o, '3'.repeat(W - 2), W), // the rails
      edge(m, W),
    ],
    door: door(5, 3, INDUSTRY_ENTRANCE.STATION, 2),
  };
}


// ───────────────────────────── SPECIAL ─────────────────────────────

/** Data centre: a grey hall of racks with lit indicator dots, roof fans and two exhaust vents. */
function dataCenter(): Built {
  const W = 14;
  const fans = pad(run(IRON, '.E.E.E.E.E.'), W);
  return {
    body: [fans, under(fans, IRON, IRON.w), edge(IRON, W), ...Array.from({ length: 6 }, () => bar('1', 'ɠOɠOɠOɠOɠOɠO', W)), bar('1', 'ɡ'.repeat(W - 2), W), edge(IRON, W)],
    door: door(5, 3, INDUSTRY_ENTRANCE.DATA_CENTER),
  };
}

/** Aqueduct (tier 2): a stone channel with water, and a row of arches on stone piers. */
function aqueduct(): Built {
  const W = 14;
  return {
    body: [edge(STONE, W), bar('Σ', 'z'.repeat(W - 2), W), edge(STONE, W), bar('Σ', 'u'.repeat(W - 2), W), ...rep(bar('Σ', 'usssusssusss', W), 6), edge(STONE, W)],
    door: door(5, 4, INDUSTRY_ENTRANCE.AQUEDUCT, 3),
  };
}

// ───────────────────────────── the registry ─────────────────────────────

/** Fishery: a timber pier on posts over a single water row at its foot, a moored boat with a mast on the deck, and a
 * drying rack of hanging nets. Timber is the body; the only water is the bottom row (concrete pier at tier 6). */
function fishery(t: number): Built {
  const W = 22, m = t === 6 ? CONCRETE : TIMBER;
  const place = (...parts: [number, string][]): string => parts.reduce((r, [x, s]) => put(r, x, s), '.'.repeat(W));
  const body = [
    place([2, 'a'], [6, 'aaaaa']), // net poles: two posts on the left, the net's top bar
    place([2, 'a'], [6, 'a5a5a']), // a net: pale cells between outline mesh
    place([2, 'a'], [6, 'a5a5a']),
    place([0, 'aaaaaaaaaa'], [6, 'a5a5a'], [15, 'aaaaaaa']), // the boat's deck and its mast
    place([0, run(TIMBER, 'EcccccccE')], [15, 'a5a5a']),
    place([1, 'aaaaaaaaaaaaaaaaaaaa']),
    edge(m, W), // the long pier's deck, the full width of the lot
    run(m, `E${'WV'.repeat(10)}E`),
    run(m, `E${'W'.repeat(20)}E`),
    run(m, `E${'V'.repeat(20)}E`),
    `${m.o}${'z'.repeat(20)}${m.o}`, // the water: one row, under the posts
    edge(m, W),
  ];
  return { body, door: door(9, 3, INDUSTRY_ENTRANCE.FISHERY, 2, m.o) };
}

/** Lumber: a log stack of round ends beside a saw shed with a blade on its wall. Tier 5 adds a conveyor belt on the log stack. */
function lumber(t: number): Built {
  const m = t === 1 ? TIMBER : IRON;
  const logs = [edge(m, 6), run(m, 'EWVWVE'), run(m, 'EVWVWE'), run(m, 'EWVWVE'), run(m, 'EWWWWE')];
  const belt = t === 5 ? [run(IRON, 'EEEEEE'), run(IRON, 'E4444E')] : [];
  const shed = [...roofGable(m.o, t === 1 ? 'd' : '4', 7, 3), ...storeys(m, 'WWWWW', 7, 5)];
  for (let y = 0; y < 3; y++) shed[4 + y] = put(shed[4 + y], 2, ['111', '141', '111'][y]);
  const left = [...belt, ...logs];
  return { body: [...beside([left, shed], 1), edge(m, 14)], door: door(9, 2, INDUSTRY_ENTRANCE.LUMBER) };
}


/** Missile silo: a round hatch on a fenced concrete pad with hazard stripes; a bunker door in the pad's foot. */
function silo6(): Built {
  const W = 14;
  const hatch = ['..EEEE..', '.EWWWWE.', 'EWWWWWWE', 'EWWWWWWE', '.EWWWWE.', '..EEEE..'].map((r) => ctrRow(run(IRON, r), W));
  const hazard = run(CONCRETE, `E${'YYɠYYɠYYɠYYɠ'}E`);
  return {
    body: [
      pad(run(IRON, 'E.E.E.E.E.E.E.'), W), edge(IRON, W),
      ...hatch,
      edge(CONCRETE, W), pad(hazard, W), pad(run(CONCRETE, `E${']'.repeat(12)}E`), W), edge(CONCRETE, W),
    ],
    door: door(5, 4, INDUSTRY_ENTRANCE.SILO, 2, '1'),
  };
}




// ───────────────────────────── the two-by-two sites: airport, air base, spaceport ─────────────────────────────
// Seen from above and in front, as the city blocks are: the runway lies behind, the buildings stand on the near edge.

const SITE_W = 58; // with the 6 px cast it fills the 64 px of two tiles
/** Rows of pattern cells of one material, as run() reads them. */
const cut = (m: Mat, rows: string[]): string[] => rows.map((r) => run(m, r));
/** Paste rows onto a canvas; transparent cells leave what is there. */
function paste(c: Canvas, rows: string[], x0: number, y0: number): void {
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') plot(c, x0 + x, y0 + y, ch); }));
}
/** A runway across the site's far edge with its centre line and thresholds, a grass strip with two taxiways, and the apron. */
function airfield(H: number): Canvas {
  const c = canvas(SITE_W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < SITE_W; x++) {
    const side = x === 0 || x === SITE_W - 1, taxi = (x > 8 && x < 15) || (x > 42 && x < 49);
    if (y <= 10) plot(c, x, y, side || y === 0 || y === 10 ? '1' : '2');
    else if (y <= 15) plot(c, x, y, taxi ? 'Π' : side ? 'h' : 'j');
    else plot(c, x, y, 'Π');
  }
  for (let x = 9; x < SITE_W - 9; x += 7) for (let k = 0; k < 4; k++) plot(c, x + k, 5, 'Ŵ');
  for (const x of [2, SITE_W - 5]) for (const y of [2, 4, 6, 8]) for (let k = 0; k < 3; k++) plot(c, x + k, y, 'Ŵ');
  return c;
}
/** An airliner from above, nose to the runway. */
const AIRLINER = cut(SNOW, [
  '......E......', '.....EWE.....', '.....EWE.....', '.....EWE.....', '....EEWEE....', '..EEWWWWWEE..', 'EEWWWWWWWWWEE', 'EWWEEEWEEEWWE',
  'EEE..EWE..EEE', '.....EWE.....', '....EEWEE....', '...EWWWWWE...', '...EEEEEEE...',
]);
/** A fighter jet from above. */
const JET = [
  '....1....', '...1N1...', '...1L1...', '...1N1...', '..1NNN1..', '.1NNNNN1.', '1NNMNMNN1', '1111N1111', '...1N1...', '..1NMN1..', '..11111..',
];
/** A control tower: a lit cab wider than its shaft, `h` rows of shaft. Steel, so its outline stands out from the apron. */
const controlTower = (h: number): string[] => [
  ...cut(IRON, ['...EEE...', '.EEWWWEE.', 'EOOEOEOOE', 'EOOEOEOOE', 'EEEEEEEEE', '.EWWWWWE.', '..EEEEE..']), ...rep(run(IRON, '..EWWWE..'), h),
];
/** A flat roof edge in the nation's colour: lit above, shaded below. */
const teamRoof = (o: string, W: number): string[] => [plain(o, W), bar(o, 'V'.repeat(W - 2), W), bar(o, 'T'.repeat(W - 2), W), bar(o, 'U'.repeat(W - 2), W), plain(o, W)];

/** Airport: two airliners and a baggage cart on the apron, a glazed terminal along the near edge, the tower behind its right end. */
function airport(): Built {
  const c = airfield(60);
  paste(c, AIRLINER, 3, 18); paste(c, AIRLINER, 20, 21);
  paste(c, ['111111', '1oo1o1', '111111'], 35, 30);
  paste(c, controlTower(12), 45, 18);
  const W = SITE_W;
  paste(c, [
    ...teamRoof(CONCRETE.o, W), ...storeys(CONCRETE, 'Wɠɠɠ'.repeat(14), W, 6), edge(CONCRETE, W), ...storeys(CONCRETE, `${'WɠɠW'.repeat(5)}WWWWWWWWWWWWWWWW${'WɠɠW'.repeat(5)}`, W, 4), ...storeys(CONCRETE, 'W'.repeat(W - 2), W, 3), edge(CONCRETE, W),
  ], 0, 40);
  return { body: rowsOf(c), door: door(24, 10, INDUSTRY_ENTRANCE.AIRPORT, 5) };
}

/** Air base: three jets on the apron, two arched hangars on the near edge (one open, a jet inside) and the tower between them. */
function airbase(): Built {
  const c = airfield(56), W = SITE_W;
  paste(c, JET, 4, 18); paste(c, JET, 16, 20); paste(c, JET, 45, 18);
  paste(c, controlTower(24), 24, 24);
  const arch = [...[10, 16, 20, 22].map((w, i, all) => {
    const inner = i === 0 ? 0 : all[i - 1]; // cells under the row above are roof, the rest is its stepped edge
    return ctrRow(run(IRON, 'E'.repeat((w - inner) / 2) + 'W'.repeat(inner) + 'E'.repeat((w - inner) / 2)), 24);
  }), ctrRow(run(IRON, `E${'W'.repeat(22)}E`), 24), ...storeys(IRON, 'W'.repeat(22), 24, 14), edge(IRON, 24)];
  paste(c, arch, 0, 36); paste(c, arch, W - 24, 36);
  for (let y = 43; y < 53; y++) for (let x = W - 20; x < W - 4; x++) plot(c, x, y, '2');
  paste(c, JET.slice(0, 9), W - 17, 44);
  paste(c, [edge(IRON, 10)], 24, 55);
  return { body: rowsOf(c), door: door(5, 14, INDUSTRY_ENTRANCE.AIRBASE, 9) };
}

/** Spaceport (concrete at 6, steel at 7): an assembly hall with a tall door, and a rocket beside its red gantry on a launch pad. */
function spaceport(t: number): Built {
  const W = SITE_W, H = 66, c = canvas(W, H), m = t === 7 ? IRON : CONCRETE, hallW = 22;
  paste(c, [...teamRoof(m.o, hallW), ...storeys(m, 'W'.repeat(hallW - 2), hallW, 29), edge(m, hallW)], 0, H - 35);
  // the pad: a raised platform with a dark flame trench under the rocket
  paste(c, [edge(m, W - hallW), ...storeys(m, `${'W'.repeat(15)}22222222${'W'.repeat(11)}`, W - hallW, 7), edge(m, W - hallW)], hallW, H - 9);
  // the gantry: a red lattice with two arms to the rocket
  for (let y = 10; y < H - 9; y++) for (let x = 0; x < 7; x++) if (x === 0 || x === 6 || y % 6 === 4 || (x + y) % 6 === 0) plot(c, 28 + x, y, 'Γ');
  for (const y of [18, 34]) for (let x = 34; x < 40; x++) for (let k = 0; k < 2; k++) plot(c, x, y + k, 'Γ');
  // the rocket: nose, white body with two red bands, fins and engine
  const o = SNOW.o, body = (w: string) => o + w + o;
  const rocket = [
    '.....E.....', '....EWE....', '....EWE....', '...EWWWE...', '...EWWWE...', ...rep('..EWWWWWE..', 40), '..EEEEEEE..',
  ].map((r) => run(SNOW, r));
  for (const y of [12, 13, 30, 31]) rocket[y] = `..${body('nnnnn')}..`;
  for (let y = 36; y < 46; y++) rocket[y] = `${y > 40 ? 'Γ' : '.'}${'Γ'}${rocket[y].slice(2, 9)}${'Γ'}${y > 40 ? 'Γ' : '.'}`;
  paste(c, rocket, 38, H - 9 - 48);
  paste(c, ['.11111.', '.12221.'], 40, H - 11);
  return { body: rowsOf(c), door: door(5, 12, INDUSTRY_ENTRANCE.SPACEPORT, 18, m.o) };
}

/** Space elevator base (megastructure, two tiles): a cable to a counterweight over a monumental stepped foot with a gate. */
function megastructure(): Built {
  const W = 40;
  const cable = Array.from({ length: 30 }, () => ctrRow(run(IRON, 'E'), W));
  const cw = [ctrRow(run(IRON, 'EEEEEEE'), W), ctrRow(run(IRON, 'EWWWWWE'), W), ctrRow(run(IRON, 'EEEEEEE'), W)];
  const tower = [ctrRow(run(IRON, 'EEEEEEEEEEEEEEEEEEEEEEEEEE'), W), ...rep(ctrRow(run(IRON, `E${'ɠW'.repeat(12)}E`), W), 4), ctrRow(run(IRON, 'E'.repeat(26)), W)];
  const step = (n: number) => ctrRow(run(CONCRETE, `E${'W'.repeat(n - 2)}E`), W);
  const foot = [ctrRow(run(CONCRETE, 'E'.repeat(38)), W), step(36), step(36), ...rep(ctrRow(run(CONCRETE, `E${']'.repeat(34)}E`), W), 2), ctrRow(run(CONCRETE, 'E'.repeat(38)), W)];
  return { body: [...cw, ...cable, ...tower, ...foot], door: door(17, 6, INDUSTRY_ENTRANCE.MEGASTRUCTURE, 2) };
}

/** Farm, tier 0: a wide fenced field of crop rows, a hay stack on the timber rail at its right end, and a gate in the foot. */
function farmPlot(): Built {
  const W = 22, field = (wheat: boolean) => pad(`a${(wheat ? 'oFooo' : 'ccccc').repeat(4)}a`, W);
  const hay = [pad(`${'.'.repeat(16)}ΦΦΦ`, W), pad(`${'.'.repeat(15)}ΦOOOΦ`, W), pad(`${'.'.repeat(14)}ΦOOOOOΦ`, W)];
  const body = [
    ...hay, edge(TIMBER, W), // the top rail runs under the hay stack
    pad(run(TIMBER, 'E.'.repeat(11)), W), // fence posts along the rail
    edge(TIMBER, W), // a second rail under the posts, so the crop rows have an outline above them
    field(true), field(false), field(true), field(false), field(true), field(false),
    edge(TIMBER, W), // the foot rail
  ];
  return { body, door: door(10, 2, INDUSTRY_ENTRANCE.FARM, 2, TIMBER.o) };
}

/** Farm, tier 1: a classic red barn: barn-red walls, a white X brace across the door, and a large grey gambrel roof (steep
 * eaves, shallow upper slope). Wider and taller than lot.hut. */
function farmBarn(): Built {
  const W = 22, RED = BARN; // the barn's own spec (fix round 1): the shared pass shades its walls
  const steps = [2, 8, 12, 16, 20].map((w) => ctrRow(run(IRON, `E${w > 2 ? '4'.repeat(w - 2) : ''}E`), W));
  // a light pixel with nothing above it is silhouette edge, so it takes the outline key (style bible §6); the light
  // key 4 was an outline key by accident before the layer-1 retune
  const gambrel = steps.map((r, i) => [...r].map((c, x) => (c === '4' && (i === 0 || steps[i - 1][x] === '.') ? '1' : c)).join(''));
  const eave = edge(IRON, W);
  const walls = rep(run(RED, `E${'W'.repeat(20)}E`), 7);
  const brace = ['Ɲ##Ɲ', '#ƝƝ#', '#ƝƝ#', 'Ɲ##Ɲ']; // a white X over the door (owner, 2026-12-23), '#' = the door key
  return { body: [...gambrel, eave, ...walls, edge(RED, W)], door: { at: 9, w: 4, key: INDUSTRY_ENTRANCE.FARM, transom: RED.o, h: 4, brace } };
}

/** Pasture: a fenced paddock with a cow standing on the grass, and a gate in the foot. Timber at 1, steel at 5. */
function pasture(t: number): Built {
  const W = 22, m = t === 1 ? TIMBER : IRON;
  const cow = ['.EEEE.', 'EVVVVE', 'EVVVVE', 'EEEEEE', 'EE..EE'].map((r) => run(m, r));
  const cowRows = cow.map((r) => put(put('.'.repeat(W), 3, r), 13, r)); // two cows grazing across the paddock
  return {
    body: [
      pad(`${m.o}.`.repeat(11), W),
      edge(m, W),
      ...cowRows,
      edge(m, W),
      bar(m.o, 'ij'.repeat(10), W),
      bar(m.o, 'ji'.repeat(10), W),
      edge(m, W),
    ],
    door: door(10, 2, INDUSTRY_ENTRANCE.PASTURE, 2, m.o),
  };
}

/** Plantation: rows of round bush clumps across a wide field, and a drying shed in the middle with its door in the foot. */
function plantation(): Built {
  const W = 22;
  const shed = centre([...roofGable(THATCH.o, THATCH.f, 8, 3), ...storeys(TIMBER, 'WWWWWW', 8, 3), edge(TIMBER, 8)], W);
  return {
    body: [
      pad(run(TIMBER, '.EEE.EEE.EE'.repeat(2)), W), pad(run(TIMBER, 'EhhhEEhhhE'.repeat(2)), W),
      pad(run(TIMBER, 'EjhjEEjhjE'.repeat(2)), W), edge(TIMBER, W), ...shed,
    ],
    door: door(10, 2, INDUSTRY_ENTRANCE.PLANTATION, 2),
  };
}

/** Workshop: a timber plank shed (no glow) with a wide plank door. Tier 3 has a slate roof; SMITHY.3 is the brick lean-to. */
function workshop(t: number): Built {
  const W = 12, m = TIMBER, [o, f] = t === 1 ? [THATCH.o, THATCH.f] : [SLATE.o, SLATE.l]; // slate, not tile: SMITHY.3 is a red brick lean-to
  const hall = [...roofGable(o, f, W, 3), ...storeys(m, 'WWWWWWWWWW', W, 6), edge(m, W)];
  return { body: hall, door: door(4, 4, INDUSTRY_ENTRANCE.WORKSHOP, 3) };
}

/** Smithy: a lean-to with an open front, a glowing forge and an anvil. Stone at tier 1, brick at tier 3. */
function smithy(t: number): Built {
  const W = 12, m = t === 1 ? STONE : BRICK;
  const lean = [pad(run(m, '......EEEEE'), W), pad(run(m, '.....EWWWWWE'), W), pad(run(m, '....EWWWWWWE'), W), pad(run(m, '....EWWWWWWE'), W), pad(run(m, '.EEEEEEEEEEE'), W)];
  const forge = [pad(run(m, '.E4444E'), W), pad(run(m, '.EFFFFE'), W)];
  const anvil = pad(run(m, '.EE1111E'), W);
  return { body: [...lean, ...forge, anvil, edge(m, W), ...storeys(m, 'WWWWWWWWWW', W, 2), edge(m, W)], door: door(4, 3, INDUSTRY_ENTRANCE.SMITHY, 2, 'F') };
}

/** Barracks, tier 6: a long, low, flat-roofed olive hall with three doors in a row, a flagpole on the roof, and a painted
 * tan drill yard at its foot. Olive, not the fort's grey concrete. */
function barracksOlive(): Built {
  const W = 12, m = OLIVE, k = INDUSTRY_ENTRANCE.BARRACKS;
  const body = [
    pad(run(m, '..........E.'), W), pad(run(m, '..........E.'), W), // the flagpole
    edge(m, W), // the flat roof
    run(m, `E${'W'.repeat(10)}E`), run(m, `E${'ɠW'.repeat(5)}E`), run(m, `E${'W'.repeat(10)}E`),
    `${STONE.o}BB7BB7BB7B${STONE.o}`, // the painted drill yard
    edge(STONE, W),
  ];
  // two more doors in the foot rows (the front's last two rows), one wall cell between each pair
  const extra = (b: string[]) => b.map((r, y) => (y >= b.length - 4 && y <= b.length - 3 ? r.slice(0, 6) + k.repeat(2) + r.slice(8, 9) + k.repeat(2) + r.slice(11) : r));
  return { body, door: door(2, 2, k, 2), extra: { front: extra } };
}

/** Barracks: a long low bunk hall with three doors along its wall, and a drill yard with a flagpole beside it. */
function barracks(t: number): Built {
  if (t === 6) return barracksOlive();
  const m = t === 1 ? TIMBER : t === 3 ? BRICK : CONCRETE;
  const hall = [edge(m, 9), ...storeys(m, 'WɠWWɠWW', 9, 3), wallW(m, 'W'.repeat(7), 9), edge(m, 9)]; // a plain foot storey (contact row)
  const yard = [pad(run(STONE, '.E.'), 3), pad(run(STONE, '.E.'), 3), pad(run(STONE, '.E.'), 3), edge(STONE, 3), edge(STONE, 3)];
  // two more doors, one column wide each, in the hall's two wall rows above its ground edge (front only)
  const extra = (b: string[]) => b.map((r, y) => (y >= b.length - 4 && y <= b.length - 3 ? r.slice(0, 1) + INDUSTRY_ENTRANCE.BARRACKS + r.slice(2, 3) + INDUSTRY_ENTRANCE.BARRACKS + r.slice(4) : r));
  return { body: beside([hall, yard], 0), door: door(5, 2, INDUSTRY_ENTRANCE.BARRACKS, 2), extra: { front: extra } };
}

/** Fort, tier 6: a low grey concrete bunker. Its sides slope out in angled bastions (each row wider than the last), with dark
 * gun slits across the upper wall and a gate in the foot. */
function fortBunker(): Built {
  const W = 12, m = CONCRETE;
  const span = (n: number, fill: string) => ctrRow(`${m.o}${fill.repeat(n - 2)}${m.o}`, W);
  const body = [
    ctrRow(m.o.repeat(6), W), span(8, '['), span(10, '['), // the top course is outline: its cells show above
    `${m.o}${'[[ɠ[[ɠ[[ɠ['}${m.o}`, // the gun slits
    `${m.o}${'['.repeat(10)}${m.o}`, `${m.o}${']'.repeat(10)}${m.o}`,
    edge(m, W),
  ];
  return { body, door: door(5, 2, INDUSTRY_ENTRANCE.FORT, 2) };
}

/** Fort (every tier): a keep with merlons between two taller corner towers that stand above the wall line, its gate in the foot. */
function fort(t: number): Built {
  if (t === 6) return fortBunker();
  const m = t === 1 ? TIMBER : t === 3 ? STONE : t === 4 ? BRICK : CONCRETE;
  const tower = [run(m, 'E.E'), run(m, 'EEE'), ...rep(run(m, 'EWE'), 11), run(m, 'EEE')];
  const merlon = Array.from({ length: 6 }, (_, x) => (x % 2 === 0 ? m.o : '.')).join('');
  const keep = [merlon, under(merlon, m, m.w), ...storeys(m, 'WWWW', 6, 7), edge(m, 6)];
  return { body: beside([tower, keep, tower]), door: door(4, 2, INDUSTRY_ENTRANCE.FORT, 3) };
}

/** Walls (tiers 2 to 4): a tall stone or brick curtain with merlons, a corner tower and a gate in its foot. */
function walls(t: number): Built {
  const W = 12;
  if (t <= 1) {
    const stakes = Array.from({ length: W }, (_, x) => (x % 2 === 0 ? 'a' : '.')).join('');
    const gaps = Array.from({ length: W }, (_, x) => (x % 2 === 1 || x === 0 || x === W - 1 ? 'a' : 'c')).join('');
    return { body: [stakes, gaps, ...rep(bar('a', 'cccccccccc', W), t === 0 ? 5 : 7), edge(TIMBER, W)], door: door(4, 4, INDUSTRY_ENTRANCE.WALL, 3) };
  }
  const m = t === 4 ? BRICK : STONE;
  const tower = [run(m, 'EEE'), run(m, 'EWE'), run(m, 'EWE'), ...rep(run(m, 'EWE'), 6), run(m, 'EEE')];
  const merlon = Array.from({ length: 9 }, (_, x) => (x % 2 === 0 ? m.o : '.')).join('');
  const curtain = [merlon, under(merlon, m, m.w), ...storeys(m, 'WWWWWWW', 9, 12), edge(m, 9)];
  return { body: beside([tower, curtain]), door: door(5, 2, INDUSTRY_ENTRANCE.WALL, 3) };
}

/** Naval base (tiers 5 and 6): a grey warship lying across the lot on a water strip, bow to the right: a low superstructure with
 * a mast and a gun, and a stone quay on the left with a crane on it. The ship reads as ship at a dock, not a tower. */
function navalBase(): Built {
  const W = 22;
  const place = (...parts: [number, string][]): string => parts.reduce((r, [x, s]) => put(r, x, s), '.'.repeat(W));
  const quay = (inner: string) => `${STONE.o}${inner}`; // the quay: outline edge, then stone
  const body = [
    place([1, '11111'], [8, '1111111111111']), // the crane's jib across the quay, and the long mast top
    place([1, '1'], [3, '1'], [18, '1']), // the crane's tower and its hook
    place([1, '1'], [3, '1'], [6, '11111'], [14, '11111'], [18, '1']), // the bridge's and the cab's roofs, over their windows
    place([1, '1'], [3, '1'], [6, '14ɠ41'], [14, '14ɠ41']), // the crane's cab; the bridge, on the mast
    place([0, 'ΣΣΣΣΣΣ'], [6, '1'.repeat(15)]), // the quay top and the deck edge, the hull's length
    place([0, 'Σuuuuu'], [6, `1${'Ŵ'.repeat(13)}1`], [16, '1']), // the white superstructure and two guns
    place([0, 'Σuuuuu'], [6, '1'.repeat(15)]), // the hull's top edge
    place([0, 'Σuuuuu'], [6, `1${'Ŵ'.repeat(13)}1`]), // the pale grey hull (the snow wall key, shaded by the shared pass)
    place([0, 'Σuuuuu'], [6, `1${'Ŵ'.repeat(12)}1`]),
    place([0, 'Σuuuuu'], [7, '1'.repeat(11)]), // the keel
    place([0, quay('uuuuu')], [6, `y${'z'.repeat(13)}y`]), // the water strip
    place([0, 'ΣΣΣΣΣΣ'], [6, 'y'.repeat(15)]), // the foot: outline only
  ];
  return { body, door: door(2, 2, INDUSTRY_ENTRANCE.NAVAL_BASE, 1) };
}

/** Fusion hall (tier 7): a large tokamak hall. A gold torus ring stands on a finned concrete drum, with a pylon and a power line between the two pylons. */
function fusion(): Built {
  const W = 12;
  const ringRows = ['..EEEEEE..', '..EYYYYE..', '.EYEEEEYE.', 'EYE....EYE', 'EYE....EYE', '.EYEEEEYE.', '..EYYYYE..', '..EEEEEE..'];
  const ring = ringRows.map((r) => pad(` ${run(IRON, r)}`, W));
  const pylons = ring.map((r, y) => {
    const side = run(IRON, 'E');
    return y === 0 ? run(IRON, 'E'.repeat(W)) : y < 8 ? `${side}${r.slice(1, W - 1)}${side}` : r;
  });
  const drum = [edge(CONCRETE, W), storeys(CONCRETE, 'WEWEWEWEWE', W, 5), wallW(CONCRETE, 'W'.repeat(W - 2), W), edge(CONCRETE, W)].flat();
  return { body: [...pylons, ...drum], door: door(4, 4, INDUSTRY_ENTRANCE.FUSION, 3) };
}

/** Hydro dam (tier 6): a tall grey concrete dam wall filling the sprite, a white foam spillway down its face, a sluice gate
 * in the foot, and only a thin water band along the top. Not a fishery: no timber, no pier, no boat. */
function hydro(): Built {
  const W = 12, row = (w: number, inner: string) => ctrRow(bar(CONCRETE.o, inner, w), W);
  return {
    body: [
      plain('y', W), bar('y', 'z'.repeat(10), W), // the thin water band above the dam
      row(10, ']'.repeat(8)), // the crest, narrow
      row(10, '[[ƜqƜƜ[['), row(11, '[[ƜƜqƜ[[['), row(11, '[[qƜƜƜ[[['), // a gravity dam: each course wider than the one above,
      row(12, '[[[ƜƜƜq[[['), row(12, '[[[ƜqƜƜ[[['), row(12, '[[[qƜƜƜ[[['), row(12, '[[[[[[[[[['), // with the white spillway down its face
      edge(CONCRETE, W),
    ],
    door: door(4, 3, INDUSTRY_ENTRANCE.HYDRO, 3),
  };
}


/** One type's faces across its tiers. Every row must be the same width: a ragged body is named here, not left to castSoft(). */
function typeFaces(key: string, tiers: number[], make: (t: number) => Built): SpriteSheet {
  return Object.assign({}, ...tiers.map((t) => {
    const { body, door: d, extra } = make(t);
    const widths = [...new Set(body.map((r) => r.length))];
    if (widths.length > 1) { RAGGED_FACES.push(`${key}.${t}: ${widths.join('/')}`); return {}; }
    return softFaces(`bld32.${key}.${t}`, body, d, false, { ...extra, industry: true });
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

