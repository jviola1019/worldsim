/** Fire, smoke, explosions, weather, divine/disaster effects (fx.*) */
import { S, type SpriteSheet } from './types';
import { canvas, rowsOf, plot, fillEllipse, strokeEllipse, cloud, FIRE, BURN, EMBER, SMOKE, DUST, HAZE } from './pixelDraw';
import { DISASTER_EFFECTS } from './effects_disaster';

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

/** Stylized cartoon mushroom cloud, 24x24, standing on the ground (bottom rows). */
function nukeFrame(step: number): string[] {
  const c = canvas(24, 24);
  const stem = (top: number, bottom: number, cols: string) => {
    for (let y = top; y <= bottom; y++) for (let i = 0; i < 4; i++) plot(c, 10 + i, y, cols[i]);
    plot(c, 9, bottom, cols[0]);
    plot(c, 14, bottom, cols[3]);
  };
  const collar = (y: number, rx: number, top: string, bottom: string) => {
    fillEllipse(c, 12, y, rx, 1.6, bottom);
    fillEllipse(c, 12, y - 0.5, rx - 0.6, 1.0, top);
  };
  switch (step) {
    case 0: // flash
      fillEllipse(c, 12, 24, 7.5, 5.5, 'η');
      fillEllipse(c, 12, 24, 5, 3.6, '7');
      for (let y = 12; y <= 16; y++) {
        plot(c, 11, y, 'η');
        plot(c, 12, y, 'η');
      }
      for (const [x, y] of [
        [5, 16],
        [6, 17],
        [18, 16],
        [17, 17],
        [1, 21],
        [2, 21],
        [22, 21],
        [21, 21],
      ])
        plot(c, x, y, 'η');
      break;
    case 1: // fireball lifts off
      cloud(
        c,
        [
          [5.5, 22.5, 2],
          [9, 22, 2.6],
          [15, 22, 2.6],
          [18.5, 22.5, 2],
        ],
        DUST,
      );
      stem(15, 21, 'νηδν');
      cloud(c, [[12, 11.5, 4.6]], BURN);
      fillEllipse(c, 10.6, 9.8, 1.3, 1.3, '7');
      break;
    case 2: // cap forms
      cloud(
        c,
        [
          [3.5, 22.5, 2.5],
          [8, 21.5, 3],
          [12, 21, 3],
          [16, 21.5, 3],
          [20.5, 22.5, 2.5],
        ],
        DUST,
      );
      stem(12, 20, 'δηδν');
      collar(15.5, 4.5, '6', '5');
      cloud(
        c,
        [
          [12, 8.5, 4.5],
          [7.8, 10.2, 3],
          [16.2, 10.2, 3],
        ],
        BURN,
      );
      break;
    case 3: // full mushroom
      cloud(
        c,
        [
          [3, 21.5, 2.5],
          [7, 20.6, 3.4],
          [12, 20, 3.8],
          [17, 20.6, 3.4],
          [21, 21.5, 2.5],
        ],
        DUST,
      );
      stem(9, 18, 'δηδν');
      collar(13.5, 5.2, '6', '5');
      cloud(
        c,
        [
          [12, 5.5, 4.5],
          [6.8, 7.4, 3.5],
          [17.2, 7.4, 3.5],
          [9.5, 4, 3],
          [14.5, 4, 3],
          [12, 8.5, 3.4],
        ],
        BURN,
      );
      break;
    case 4: // cooling, smoke creeping in
      cloud(
        c,
        [
          [3, 21.5, 2.5],
          [7, 21, 3],
          [12, 20.5, 3.4],
          [17, 21, 3],
          [21, 21.5, 2.5],
        ],
        SMOKE,
      );
      stem(9, 19, 'ξνξm');
      collar(13.5, 5, '5', '4');
      cloud(
        c,
        [
          [12, 5.3, 4.8],
          [6.4, 7.4, 3.8],
          [17.6, 7.4, 3.8],
          [9.2, 3.8, 3],
          [14.8, 3.8, 3],
          [12, 8.8, 3.4],
        ],
        EMBER,
      );
      cloud(
        c,
        [
          [3.4, 6.6, 2],
          [20.6, 6.6, 2],
          [12, 2.4, 1.8],
          [7.5, 10.3, 1.6],
          [16.5, 10.3, 1.6],
        ],
        SMOKE,
      );
      break;
    default: // drifting apart
      cloud(
        c,
        [
          [3, 21.8, 2],
          [8, 21.2, 2.4],
          [13, 21, 2.6],
          [18, 21.4, 2.2],
        ],
        HAZE,
      );
      for (let y = 10; y <= 19; y++) {
        if (y % 3 === 0) continue;
        plot(c, 11, y, '4');
        plot(c, 12, y, '3');
      }
      cloud(
        c,
        [
          [5, 6.5, 3],
          [11.5, 4.5, 3.6],
          [18, 5.5, 3],
          [8.5, 9.5, 2.4],
          [15.5, 9.5, 2.4],
        ],
        SMOKE,
      );
  }
  return rowsOf(c);
}
E['fx.nuke'] = S([0, 1, 2, 3, 4, 5].map(nukeFrame), { fps: 4 });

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

E['fx.meteor'] = S(
  [
    ['......m.', '.....ξνm', '....νδξ.', '...δηδξ.', '..ηηδν..', '.φυηδ...', 'φυ21ξ...', '.21.....'],
    ['.....m.m', '....ξν..', '...ξδνξ.', '..νηδξ..', '..ηην...', '.φυηδ...', 'φυ21ν...', '.21.....'],
  ],
  { fps: 8 },
);

E['fx.rain'] = S(['Λ', 'σ', 'σ']);
E['fx.snow'] = S(['76', '65']);

function tornadoFrame(f: number): string[] {
  const W = 8;
  const H = 16;
  const c = canvas(W, H);
  for (let y = 0; y < H - 2; y++) {
    const t = y / (H - 3);
    const half = 4 - t * 3.1;
    const cx = 4 + Math.sin(t * Math.PI * 1.4 + (f * Math.PI) / 2) * 1.2 * t;
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5 - cx) / half;
      if (Math.abs(u) > 1) continue;
      const tones = ['5', '4', '3', '2'];
      let k = u < -0.45 ? 0 : u > 0.45 ? 2 : 1;
      if ((y + Math.floor((u + 1) * 2) + f) % 3 === 0) k += 1; // twisting bands drift down
      plot(c, x, y, tones[Math.min(k, 3)]);
    }
  }
  // dust skirt where the funnel touches down
  const bx = Math.round(4 + Math.sin(Math.PI * 1.4 + (f * Math.PI) / 2) * 1.2);
  const skirt = f % 2 === 0 ? ['.4φ4.', 'φ4.4φ'] : ['4φ.φ4', '.φ4φ.'];
  skirt.forEach((r, i) => [...r].forEach((ch, j) => ch !== '.' && plot(c, bx - 2 + j, H - 2 + i, ch)));
  // debris orbiting the funnel
  const debris: [number, number][][] = [
    [
      [0, 3],
      [7, 7],
    ],
    [
      [7, 2],
      [0, 8],
    ],
    [
      [6, 5],
      [1, 10],
    ],
    [
      [1, 5],
      [6, 10],
    ],
  ];
  debris[f].forEach(([x, y], i) => plot(c, x, y, i ? 'κ' : 'λ'));
  return rowsOf(c);
}
E['fx.tornado'] = S([0, 1, 2, 3].map(tornadoFrame), { fps: 8 });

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
// round 10 addendum: the placing hand (a divine hand in a pale sleeve, seen from the side, fingers down).
// Frames: 0 closed and carrying, 1 open (the people or animals drop), 2 open and relaxing as it lifts away.
E['fx.hand'] = S(
  [
    ['...04660...', '...04660...', '..0SSSSS0..', '.0SSSSSSS0.', '.0SDSSSDS0.', '.0SSDSDSS0.', '..0SSSSS0..', '...0DDD0...', '....000....', '...........'],
    ['...04660...', '...04660...', '..0SSSSS0..', '.0SSSSSSS0.', '0SSSSSSSSS0', '0S0SS0SS0S0', '0S0SD0SD0S0', '0D00D00D0D0', '.0..0..0.0.', '...........'],
    ['...04660...', '...04660...', '..0SSSSS0..', '.0SSSSSSS0.', '0SSSSSSSSS0', '0S0SD0SD0S0', '0D00D00D0D0', '.0..0..0.0.', '...........', '...........'],
  ],
  { fps: 4 },
);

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

// round 10 second addendum: realistic storms, eruptions, floods, sickness and auroras (effects_disaster.ts)
Object.assign(E, DISASTER_EFFECTS);

export const EFFECT_SPRITES: SpriteSheet = E;
