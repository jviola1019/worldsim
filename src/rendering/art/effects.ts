/** Fire, smoke, explosions, weather, sickness and divine effects (fx.*). The big disasters are painted instead: rendering/disasters/. */
import { S, type SpriteSheet } from './types';
import { canvas, rowsOf, plot, fillEllipse, strokeEllipse, cloud, FIRE, BURN, EMBER, SMOKE, DUST, HAZE } from './pixelDraw';
import { HAND_SPRITES } from './hand';

const E: SpriteSheet = {};

// ---------------------------------------------------------------- fire & smoke
E['fx.fire'] = S(
  [
    ['..ξ...', '.ξν...', '.ξνξ..', 'ξνδνξ.', 'ξνδηνξ', 'ξδηηδξ', 'mνηηνm', '.mξξm.'],
    ['...ξ..', '...νξ.', '..ξνξ.', '.ξνδνξ', 'ξνδηνξ', 'ξδηηδξ', 'mνηηνm', '.mξξm.'],
    ['..ξ...', '......', '..νξ..', '.ξδνξ.', 'ξνηδνξ', 'ξδηηδξ', 'mνηηνm', '.mξξm.'],
    ['......', '.ξ..ξ.', '.νξξν.', 'ξνδδνξ', 'ξδηηδξ', 'ξδηηδξ', 'mνηηνm', '.mξξm.'],
  ],
  { fps: 8 },
);

E['fx.fire_big'] = S(
  [
    [
      '...ξ....',
      '...νξ...',
      '..ξνξ.ξ.',
      '..νδξ.ν.',
      '.ξνδνξνξ',
      '.νδηδνδξ',
      'ξνδηηδνξ',
      'ξδηηηηδξ',
      'ξδηη7ηδξ',
      'mνδηηδνm',
      'mννδδννm',
      '.mmννmm.',
    ],
    [
      '....ξ...',
      '....νξ..',
      '.ξ.ξνξ..',
      '.ν.νδξ..',
      'ξνξνδνξ.',
      'ξδνδηδνξ',
      'ξνδηηδνξ',
      'ξδηηηηδξ',
      'ξδη7ηηδξ',
      'mνδηηδνm',
      'mννδδννm',
      '.mmννmm.',
    ],
    [
      '..ξ.....',
      '........',
      '...ξξ...',
      '..ξννξ..',
      '.ξνδδνξ.',
      'ξνδηηδνξ',
      'ξδηηηηδξ',
      'ξδηηηηδξ',
      'ξδηη7ηδξ',
      'mνδηηδνm',
      'mννδδννm',
      '.mmννmm.',
    ],
    [
      '......ξ.',
      '.ξ....ν.',
      '.νξ..ξν.',
      'ξνξ.ξνδξ',
      'ξνδξνδνξ',
      'ξδδνδηδξ',
      'ξδηηηηδξ',
      'ξδηηηηδξ',
      'ξδη7ηηδξ',
      'mνδηηδνm',
      'mννδδννm',
      '.mmννmm.',
    ],
  ],
  { fps: 8 },
);

/** 5x5 puff that grows then breaks into wisps; tones = [light, main, shadow]. */
function puff(l: string, m: string, s: string): string[][] {
  return [
    ['.....', '.....', `..${l}..`, `.${l}${m}${m}.`, `..${m}..`],
    ['.....', `..${l}${l}.`, `.${l}${m}${m}${s}`, `.${m}${m}${m}${s}`, `..${s}${s}.`],
    [`..${l}${l}.`, `.${l}${l}${m}${m}`, `${l}${m}${m}${m}${s}`, `${m}${m}${m}${s}${s}`, `.${s}${s}${s}.`],
    [`.${l}..${l}`, `${l}${m}..${m}`, `.${m}.${l}.`, `..${l}${m}${s}`, `.${s}..${s}`],
  ];
}
E['fx.smoke'] = S(puff('5', '4', '3'), { fps: 4 });
E['fx.smoke_dark'] = S(puff('3', '2', '1'), { fps: 4 });
E['fx.steam'] = S(
  [
    ['.....', '.....', '..7..', '.766.', '..6..'],
    ['.....', '..77.', '.7665', '.6665', '..55.'],
    ['.7.7.', '7.6.6', '.6..5', '7.6.5', '.5.5.'],
  ],
  { fps: 4 },
);

// ---------------------------------------------------------------- blasts
function explosionFrame(step: number): string[] {
  const c = canvas(12, 12);
  if (step === 0) {
    fillEllipse(c, 6, 7, 3, 3, 'η');
    fillEllipse(c, 6, 7, 1.9, 1.9, '7');
    for (const [x, y] of [
      [2, 3],
      [9, 3],
      [2, 10],
      [9, 10],
      [5, 1],
      [6, 1],
      [0, 6],
      [11, 7],
    ])
      plot(c, x, y, 'η');
  } else if (step === 1) {
    cloud(c, [[6, 7, 3.6]], FIRE);
    fillEllipse(c, 5.4, 6.3, 1.4, 1.4, '7');
  } else if (step === 2) {
    cloud(
      c,
      [
        [6, 6.5, 3.6],
        [3.4, 8.6, 2.2],
        [8.6, 8.6, 2.2],
        [6, 4, 2.5],
      ],
      FIRE,
    );
  } else if (step === 3) {
    cloud(
      c,
      [
        [6, 6, 3.8],
        [2.9, 8.4, 2.3],
        [9.1, 8.4, 2.3],
        [6, 3.4, 2.6],
      ],
      SMOKE,
    );
    cloud(
      c,
      [
        [6, 7.2, 2.2],
        [4.3, 8.8, 1.3],
        [7.7, 8.8, 1.3],
      ],
      EMBER,
    );
  } else {
    cloud(
      c,
      [
        [3, 5, 1.9],
        [8.6, 4, 2.1],
        [6, 8.6, 1.9],
        [1.8, 9.4, 1.3],
        [10.2, 8.8, 1.3],
      ],
      HAZE,
    );
    plot(c, 5, 5, 'ξ');
    plot(c, 8, 9, 'm');
  }
  return rowsOf(c);
}
E['fx.explosion'] = S([0, 1, 2, 3, 4].map(explosionFrame), { fps: 10 });

/** Expanding cyan shock ring. */
function empFrame(step: number): string[] {
  const c = canvas(12, 12);
  if (step === 0) {
    fillEllipse(c, 6, 6, 1.5, 1.5, '7');
    strokeEllipse(c, 6, 6, 2.8, 2.8, 'ζ');
  } else if (step === 1) {
    // single round ring, brighter on the upper-left arc
    strokeEllipse(c, 6, 6, 4.5, 4.5, (x, y) => (x + y < 10 ? 'ζ' : 'ε'));
  } else {
    strokeEllipse(c, 6, 6, 6, 6, (x, y) => ((x + y) % 2 === 0 ? 'ε' : null));
    strokeEllipse(c, 6, 6, 5, 5, (x, y) => ((x + y) % 3 === 0 ? 'ζ' : null));
  }
  return rowsOf(c);
}
E['fx.emp'] = S([0, 1, 2].map(empFrame), { fps: 8 });

// ---------------------------------------------------------------- sky & weather
/** Jagged bolt: core x per row (top to bottom), optional fork as [x, y] pixels. */
function bolt(path: number[], fork: [number, number][], glow: string): string[] {
  const c = canvas(7, 24);
  path.forEach((x, y) => {
    plot(c, x, y, '7');
    const prev = y > 0 ? path[y - 1] : x;
    if (prev !== x) plot(c, prev, y, '7'); // keep the bolt 8-connected and chunky at turns
    if (c[y][x + 1] === '.') plot(c, x + 1, y, glow);
  });
  for (const [x, y] of fork) plot(c, x, y, glow);
  // impact flash
  plot(c, 2, 23, glow);
  plot(c, 4, 23, glow);
  plot(c, 3, 22, '7');
  return rowsOf(c);
}
E['fx.lightning'] = S(
  [
    bolt(
      [3, 3, 3, 2, 2, 1, 2, 3, 4, 4, 4, 3, 3, 2, 3, 4, 5, 5, 4, 3, 3, 3, 3, 3],
      [
        [1, 13],
        [0, 14],
        [0, 15],
      ],
      'ζ',
    ),
    bolt(
      [4, 4, 3, 3, 4, 5, 5, 4, 3, 2, 2, 3, 3, 4, 4, 3, 2, 2, 3, 4, 4, 3, 3, 3],
      [
        [6, 6],
        [6, 7],
        [1, 18],
        [0, 19],
      ],
      'σ',
    ),
  ],
  { fps: 8 },
);

E['fx.rain'] = S(['Λ', 'σ', 'σ']);
E['fx.snow'] = S(['76', '65']);

// ---------------------------------------------------------------- water
E['fx.splash'] = S(
  [
    ['......', '......', '..7σ..', '.σΛΛσ.'],
    ['.7..7.', '.σ77σ.', 'σ7..7σ', '.ΛσσΛ.'],
    ['σ....σ', '......', '.σ..σ.', 'Λ.σσ.Λ'],
  ],
  { fps: 8 },
);
E['fx.foam'] = S(
  [
    ['77σ..σ7σ', 'σ.σσσ.σσ'],
    ['σ77σ..σ7', 'σσ.σσσ.σ'],
    ['7σ77σ..σ', 'σσσ.σσσ.'],
  ],
  { fps: 3 },
);
// ---------------------------------------------------------------- divine / combat / markers
E['fx.sparkle'] = S(
  [
    ['.....', '.....', '..η..', '.....', '.....'],
    ['.....', '..η..', '.η7η.', '..η..', '.....'],
    ['..7..', '..η..', '7η7η7', '..η..', '..7..'],
    ['η...η', '.....', '..η..', '.....', 'η...η'],
  ],
  { fps: 8 },
);
E['fx.clash'] = S(
  [
    ['.......', '...π...', '..η7η..', '.π777π.', '..η7η..', '...π...', '.......'],
    ['π..η..π', '.η.7.η.', '..η7η..', 'η77777η', '..η7η..', '.η.7.η.', 'π..η..π'],
    ['δ..π..δ', '.......', '.π...π.', 'π..7..π', '.π...π.', '.......', 'δ..π..δ'],
  ],
  { fps: 8 },
);
E['fx.skull'] = S(['.766.', '77665', '70605', '.656.', '.5.5.']);
E['fx.heal'] = S(
  [
    ['.....', '..J..', '.JRJ.', '..J..', '.....'],
    ['..J..', '..R..', 'JRWRJ', '..R..', '..J..'],
    ['R...R', '..J..', '.JIJ.', '..J..', 'R...R'],
  ],
  { fps: 6 },
);
E['fx.star'] = S(
  [
    ['.η.', 'η7η', '.η.'],
    ['...', '.η.', '...'],
  ],
  { fps: 2 },
);
E['fx.coin'] = S(
  [
    ['.π.', 'πηπ', '.π.'],
    ['.7.', '7ηπ', '.π.'],
  ],
  { fps: 4 },
);
E['fx.book'] = S(['66.66', '74547', '64546', 'μλκλμ']);

/** Selection ellipse with marching white/gold dashes; anchored on its center (unit feet). */
function selectionRing(f: number): string[] {
  const c = canvas(12, 6);
  strokeEllipse(c, 6, 3, 6, 3, (x, y) => {
    const a = Math.atan2((y + 0.5 - 3) * 2, x + 0.5 - 6);
    const seg = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 12);
    return (seg + f) % 2 === 0 ? '7' : 'π';
  });
  return rowsOf(c);
}
E['fx.ring'] = S([0, 1].map(selectionRing), { fps: 2, ax: 6, ay: 3 });

// team flags: the pole base is the anchor so the flag can be planted on a tile
E['fx.flag'] = S(
  [
    ['π....', 'λVT..', 'λTTVT', 'λUTTT', 'λ..UU', 'λ....', 'κ....'],
    ['π....', 'λV..V', 'λTVTT', 'λUTTU', 'λ.UU.', 'λ....', 'κ....'],
  ],
  { fps: 3, ax: 0 },
);
// god hand (owner request 2026-12-18): one hand-shaded sprite per pose, see hand.ts. fx.hand is the open pose (alias).
Object.assign(E, HAND_SPRITES);
E['fx.hand'] = HAND_SPRITES['fx.hand.open'];

E['fx.banner'] = S(
  [
    [
      'π.....',
      'λμμμμμ',
      'λVTTTU',
      'λVTTTU',
      'λVTπTU',
      'λVπηπU',
      'λVTπTU',
      'λVTTTU',
      'λVTTTU',
      'λVU.TU',
      'λ.....',
      'κ.....',
    ],
    [
      'π.....',
      'λμμμμμ',
      'λVTTTU',
      'λVTTTU',
      'λVTπTU',
      'λVπηπU',
      'λVTπTU',
      'λVTTTU',
      'λ.VTTU',
      'λ.VU.U',
      'λ.....',
      'κ.....',
    ],
  ],
  { fps: 3, ax: 0 },
);

// ---------------------------------------------------------------- disasters & strange things
E['fx.plague'] = S(
  [
    ['......', '..JR..', '.J9JR.', 'J9.9JJ', '.J9vJ.', '..JJ..'],
    ['..RJ..', '.J9JR.', 'Jv.9J.', '.J9.JR', '..J9J.', '...J..'],
    ['.R..J.', 'J.JR..', '.J9.JR', 'Rv..9J', '.J.J9.', '..J...'],
  ],
  { fps: 4 },
);
E['fx.radiation'] = S(
  [
    ['......', '..JJ..', '.JRZJ.', '.JZRJ.', '..JJ..', '......'],
    ['..JJ..', '.JRRJ.', 'JRZZRJ', 'JRZZRJ', '.JRRJ.', '..JJ..'],
  ],
  { fps: 2 },
);
E['fx.dust'] = S(
  [
    ['......', '......', '.χ..χ.', 'χφφ.φυ'],
    ['......', '.χχ.χ.', 'χφφχφυ', 'φυυφφυ'],
    ['.χ..χ.', 'χ.φ..χ', '.φ..φ.', 'υ....υ'],
  ],
  { fps: 6 },
);

function beamFrame(f: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < 24; y++) {
    const k = (y + 24 - f * 3) % 8;
    if (k === 0) rows.push('εζ77ζε');
    else if (k === 1) rows.push('.ζ77ζ.');
    else if (y % 4 === f % 4) rows.push(y % 8 < 4 ? 'ζεζζε.' : '.εζζεζ'); // drifting sparkles
    else rows.push('.εζζε.');
  }
  rows[22] = 'εζ77ζε';
  rows[23] = 'ζ7777ζ';
  return rows;
}
E['fx.alien_beam'] = S([0, 1, 2].map(beamFrame), { fps: 8 });

E['fx.ufo'] = S(
  [
    ['....7ζεε....', '...ζζεεεε...', '.LLLLLLLNNN.', 'LNπNNεNNπNNM', '.MMMMMMMMMM.', '...MεεεεM...'],
    ['....7ζεε....', '...ζζεεεε...', '.LLLLLLLNNN.', 'LNεNNπNNεNNM', '.MMMMMMMMMM.', '...MζζζζM...'],
  ],
  { fps: 4 },
);

function monolith(runes: [number, number][], aura: [number, number, string][]): string[] {
  const c = canvas(6, 12);
  for (let y = 1; y <= 10; y++) {
    plot(c, 1, y, '2');
    plot(c, 2, y, '1');
    plot(c, 3, y, '1');
    plot(c, 4, y, '0');
  }
  plot(c, 2, 0, '2');
  plot(c, 3, 0, '1');
  for (const [x, y] of runes) plot(c, x, y, 'ε');
  for (const [x, y, ch] of aura) plot(c, x, y, ch);
  for (let x = 0; x < 6; x++) plot(c, x, 11, x === 0 || x === 5 ? 'θ' : 'ρ');
  return rowsOf(c);
}
E['fx.anomaly'] = S(
  [
    monolith(
      [
        [2, 3],
        [3, 5],
        [2, 7],
      ],
      [
        [0, 2, 'ε'],
        [5, 5, 'ι'],
        [0, 8, 'ι'],
        [5, 9, 'ε'],
      ],
    ),
    monolith(
      [
        [3, 2],
        [2, 4],
        [3, 6],
        [2, 8],
      ],
      [
        [0, 1, 'ζ'],
        [5, 3, 'ε'],
        [0, 6, 'ε'],
        [5, 7, 'ι'],
        [1, 0, 'ε'],
      ],
    ),
    monolith(
      [
        [2, 2],
        [3, 4],
        [2, 6],
        [3, 8],
        [2, 9],
      ],
      [
        [5, 1, 'ι'],
        [0, 4, 'ι'],
        [5, 6, 'ζ'],
        [0, 9, 'ε'],
        [4, 0, 'ε'],
      ],
    ),
  ],
  { fps: 3 },
);

// round 7: fireworks for world games and championships (a rising spark, then a burst that fades)
function firework(f: number): string[] {
  const c = canvas(12, 12);
  const cx = 6, cy = 5;
  if (f === 0) {
    plot(c, 6, 10, 'η'); plot(c, 6, 9, 'π'); plot(c, 6, 11, 'ν');
    return rowsOf(c);
  }
  const r = f === 1 ? 2 : f === 2 ? 4 : 5;
  const cols = ['ξ', 'π', 'ε', 'ι'];
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(ang) * r), y = Math.round(cy + Math.sin(ang) * r);
    plot(c, x, y, f === 3 ? (a & 1 ? '.' : cols[a % 4]) : cols[a % 4]);
    if (f === 2) plot(c, Math.round(cx + Math.cos(ang) * (r - 2)), Math.round(cy + Math.sin(ang) * (r - 2)), 'η');
  }
  if (f < 3) plot(c, cx, cy, '7');
  return rowsOf(c);
}
E['fx.firework'] = S([0, 1, 2, 3].map(firework), { fps: 6, ax: 6, ay: 10 });

// ---------------------------------------------------------------- sickness
/**
 * The sickness symbol: a figure in a sickbed (face on a white pillow, a pale blue blanket, a brown bed), with a
 * dark outline so it reads on any town. Not a cross: a red cross reads as aid or healing and is a protected emblem.
 */
const SICKBED = [
  '0000.......',
  '0λ600......',
  '0λ6SS000000',
  '0λ6SSLLLLL0',
  '0λNLLLLLLL0',
  '0λμμμμμμμλ0',
  '0λ0000000λ0',
  '000.....000',
];
/**
 * A low veil of pale yellow-green haze over the town, solid and soft-edged: the renderer draws it see-through, so
 * the town shows through a sickly tint. It drifts a pixel a frame. It carries no symbol itself: the renderer adds the
 * sickbed only where the town does not already carry the sick-town marker (pallShowsSymbol).
 */
function pallFrame(f: number): string[] {
  const c = canvas(24, 12);
  const dx = [0, 1, 0][f];
  cloud(c, [[5.5 + dx, 6.5, 3.8], [12 - dx, 5.2, 4.6], [18.5 + dx, 6.8, 3.8], [8.5 - dx, 8.6, 3.2], [15.5 + dx, 8.6, 3.2]], { s: '9', m: 'J', l: 'R' });
  // a ragged, drifting edge: a few wisps off the veil's rim
  for (const [x, y] of [[1 + dx, 7], [22 - dx, 6], [4 - dx, 3], [20 + dx, 3]]) plot(c, x, y, '9');
  return rowsOf(c);
}
E['fx.pall'] = S([0, 1, 2].map(pallFrame), { fps: 3, ax: 12, ay: 8 });
/** The sickness symbol (a one-frame badge: the renderer pulses its opacity on sick towns, and tops a pall with it). */
E['fx.sick'] = S(SICKBED, { ax: 5, ay: 7 });

// ---------------------------------------------------------------- aurora
/**
 * Curtains of light, 64 px wide and tileable (every wave has a whole number of periods across the width). Cyan-green
 * light, off the grass greens on purpose: a soft, broken lower edge (bright only where the curtain is strong) and
 * streaks rising from it on every other column, fading from cyan through pale blue into a sparse purple top. The
 * renderer adds it to a night-sky wash ('lighter'), so it glows rather than paints. The folds ripple sideways.
 */
function auroraFrame(f: number): string[] {
  const W = 64, H = 20;
  const c = canvas(W, H);
  const ph = (f * Math.PI) / 2;
  for (let x = 0; x < W; x++) {
    const a = (2 * Math.PI * x) / W;
    const glow = 0.55 + 0.3 * Math.sin(3 * a - ph) + 0.15 * Math.sin(7 * a + ph);
    if (glow < 0.2) continue; // a thin place in the curtain
    const base = Math.round(15 + 2.4 * Math.sin(a + ph / 2) + 1.2 * Math.sin(3 * a - ph));
    // the lower edge: bright glow only where the curtain is strong, every other pixel elsewhere
    if (glow > 0.7) plot(c, x, base, 'ζ');
    else if ((x + base) % 2 === 0) plot(c, x, base, 'ε');
    const tall = x % 2 === 0;
    const len = tall ? Math.round(6 + glow * 8 + ((x * 7) % 3)) : glow > 0.5 ? 4 : 2;
    for (let k = 1; k < len; k++) {
      const y = base - k;
      if (y < 0) break;
      const t = k / len;
      // dithered by column pairs so the fading streaks do not line up in rows
      const d = (y + (x >> 1)) % 2 === 0;
      const ch = t < 0.3 ? 'ε' : t < 0.55 ? (d ? 'ε' : 'Λ') : t < 0.75 ? (d ? 'σ' : '.') : (y + (x >> 1)) % 3 === 0 ? (glow > 0.7 ? 'ι' : 'θ') : '.';
      if (ch !== '.') plot(c, x, y, ch);
    }
  }
  return rowsOf(c);
}
E['fx.aurora'] = S([0, 1, 2, 3].map(auroraFrame), { fps: 3, ax: 0, ay: 0 });


export const EFFECT_SPRITES: SpriteSheet = E;
