/**
 * EPOCH master palette.
 *
 * Every pixel-art sprite in the game is authored as rows of single-character
 * palette keys. Keeping the whole game on one curated palette is what makes
 * terrain, buildings, units and UI icons read as a single coherent style.
 *
 * '.' is transparent. 'T', 'U', 'V' are TEAM COLOR keys: they are replaced at
 * runtime with the owning civilization's main / dark / light colors (banners,
 * roofs, uniforms, flags). Sprites rendered without an owner use the neutral
 * fallback colors defined below.
 */
export const PALETTE: Readonly<Record<string, string>> = {
  // neutrals / outline
  '0': '#120d17', // outline, deepest shadow
  '1': '#2b2534', // very dark gray
  '2': '#4b4455', // dark gray
  '3': '#716a7a', // gray
  '4': '#9d96a3', // light gray
  '5': '#c8c2c9', // pale gray
  '6': '#edeaec', // near white
  '7': '#ffffff', // white
  // browns (wood, earth, leather)
  a: '#2f1c13',
  b: '#51301e',
  c: '#794a2b',
  d: '#a16a3b',
  e: '#c99159',
  // stone
  s: '#6e655a',
  t: '#978c7c',
  u: '#c3b8a3',
  // greens
  g: '#15392a', // darkest green (forest shadow)
  h: '#23592f', // dark green
  i: '#3a8238', // green
  j: '#6aac47', // light green
  k: '#a6d264', // pale green / grass highlight
  l: '#d9ec96', // lime highlight
  K: '#2a4a3a', // muted teal (taiga, swamp)
  X: '#5c7a46', // olive (steppe, savanna)
  Y: '#8a9a5a', // dry olive
  // blues / water
  w: '#0e2449', // deep ocean
  x: '#173f78', // ocean
  y: '#2b6cb0', // water
  z: '#4fa3dc', // shallow water
  q: '#9fdcf0', // foam, ice highlight
  // reds / oranges / yellows
  r: '#5e1620', // dark red
  m: '#9b2730', // red
  n: '#d34a3b', // bright red
  f: '#e8762b', // orange (fire)
  F: '#f6a945', // light orange
  o: '#e8c034', // gold / yellow
  O: '#f8e889', // pale yellow
  // purples
  p: '#3a2550',
  P: '#6b3f8f',
  Q: '#a77fcf',
  // skin tones
  S: '#f2c7a0',
  D: '#c78f63',
  E: '#7d5236',
  // sand
  A: '#efdfa8',
  B: '#d7bd78',
  C: '#a88a4b',
  // steel / glass / tech
  M: '#4b5a6b',
  N: '#7d93a8',
  L: '#b6c8d8',
  G: '#3fd6e0', // cyan glow
  H: '#b9fbff', // bright glow
  // effect keys (round 11 Task 5): same hex as the grass and white letters that fx.heal/plague/radiation/pall used.
  // Kept out of ter./mtn./veg. sprites so a terrain recolour cannot touch these effects.
  I: '#6aac47', // was j
  J: '#a6d264', // was k
  R: '#d9ec96', // was l
  W: '#ffffff', // was 7
  Z: '#f8e889', // was O
  v: '#5c7a46', // was X
  '9': '#8a9a5a', // was Y
  // effect keys, Greek (round 11 Task 5 follow-up): each has the hex of the terrain letter it replaces, so
  // effect sprites never share a material letter and a terrain recolour cannot touch them.
  'α': '#efdfa8', // was A
  'β': '#d7bd78', // was B
  'γ': '#a88a4b', // was C
  'δ': '#f6a945', // was F
  'ε': '#3fd6e0', // was G
  'ζ': '#b9fbff', // was H
  'η': '#f8e889', // was O
  'θ': '#6b3f8f', // was P
  'ι': '#a77fcf', // was Q
  'κ': '#51301e', // was b
  'λ': '#794a2b', // was c
  'μ': '#a16a3b', // was d
  'ν': '#e8762b', // was f
  'ξ': '#d34a3b', // was n
  'π': '#e8c034', // was o
  'ρ': '#3a2550', // was p
  'σ': '#9fdcf0', // was q
  'τ': '#5e1620', // was r
  'υ': '#6e655a', // was s
  'φ': '#978c7c', // was t
  'χ': '#c3b8a3', // was u
  'ψ': '#0e2449', // was w
  'ω': '#173f78', // was x
  'Δ': '#2b6cb0', // was y
  'Λ': '#4fa3dc', // was z
  // close-tier hard shadow (art part 1): the slate ramp's second step, a dark cool tone that is not any ramp's darkest
  // shade (so it is not an outline colour). Only close sprites use it.
  'Ω': '#34445a',
  // art part 1 (housing) materials: one key per ramp shade (RAMPS in this file). The darkest shade of each ramp is its
  // outline key (outlineKeys) and is a Greek capital. Slate's second shade is SHADOW_KEY, so slate uses shades 2 to 4.
  'Σ': '#4a443c', // stone 0 (outline)
  'Φ': '#5e4319', // thatch 0 (outline)
  '&': '#8f6b2b', // thatch 1
  '*': '#bd9440', // thatch 2
  '+': '#dcb866', // thatch 3
  'Ξ': '#5a2a1a', // terracotta 0 (outline)
  '#': '#8a3f25', // terracotta 1
  '%': '#b8593a', // terracotta 2
  '^': '#d98055', // terracotta 3
  'Γ': '#4a1d17', // brick 0 (outline)
  '=': '#7a2f24', // brick 1
  '<': '#a8432f', // brick 2
  '>': '#c96a4e', // brick 3
  'Π': '#4c4f52', // concrete 0 (outline)
  '[': '#6d7074', // concrete 1
  ']': '#8f9296', // concrete 2
  '{': '#b3b6b9', // concrete 3
  '}': '#d4d6d8', // concrete 4
  'Ψ': '#1d4f63', // glass 0 (outline)
  '(': '#2f7890', // glass 1
  ')': '#4fa3c0', // glass 2
  ',': '#8fd0e6', // glass 3
  ';': '#c9f0fa', // glass 4
  'Θ': '#1f2a36', // slate 0 (outline)
  '_': '#4f637a', // slate 2
  '~': '#6f8298', // slate 3
  '@': '#93a4b6', // slate 4
  // team color placeholders (neutral fallbacks)
  T: '#c9463d',
  U: '#7a2620',
  V: '#ef8a72',
};

/**
 * Palette letters that terrain, mountain and vegetation sprites (ter.*, mtn.*, veg.*) draw with, minus the
 * neutral greys and whites '0'-'7'. Round 11 rule: no fx.* sprite uses any of these, and the Task 8 terrain
 * recolour may change ONLY these keys (the neutral keys are shared by design and stay as they are).
 * A test checks this list against the sprites.
 */
export const TERRAIN_MATERIAL_KEYS: readonly string[] = ['A', 'B', 'C', 'F', 'G', 'H', 'K', 'O', 'P', 'Q', 'X', 'Y', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'w', 'x', 'y', 'z'];

export const TEAM_KEYS = ['T', 'U', 'V'] as const;

/** Parse '#rrggbb' to packed 0xAABBGGRR (little-endian ImageData friendly). */
export function hexToRgba32(hex: string, alpha = 255): number {
  const v = parseInt(hex.slice(1), 16);
  const r = (v >> 16) & 255;
  const g = (v >> 8) & 255;
  const b = v & 255;
  return ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** Derive dark/light team shades from a main civ color. */
export function teamShades(mainHex: string): { T: string; U: string; V: string } {
  const [r, g, b] = hexToRgb(mainHex);
  return {
    T: mainHex,
    U: rgbToHex(r * 0.55, g * 0.55, b * 0.6),
    V: rgbToHex(r + (255 - r) * 0.45, g + (255 - g) * 0.45, b + (255 - b) * 0.45),
  };
}

/** Nation colour as an accent on buildings: 35% nation colour, 65% neutral roof material (#9a8f86). */
export function mutedTeamShades(mainHex: string): { T: string; U: string; V: string } {
  const [r, g, b] = hexToRgb(mainHex);
  const [nr, ng, nb] = [0x9a, 0x8f, 0x86];
  return teamShades(rgbToHex(r * 0.35 + nr * 0.65, g * 0.35 + ng * 0.65, b * 0.35 + nb * 0.65));
}

/**
 * Round 11 style bible (docs/design/STYLE-BIBLE.md). Each material ramp runs darkest first, has 4-6
 * shades and strictly rising relative luminance. Ramps for materials that already exist in PALETTE
 * (grass, dry grass, sand, stone, timber, snow, water) keep those hex values, so the mid tier does not
 * jump colour. Painters index a ramp directly, e.g. RAMPS.grass[2].
 */
export type Material =
  | 'grass' | 'dryGrass' | 'sand' | 'stone' | 'rock' | 'snow' | 'timber' | 'thatch' | 'terracotta' | 'slate'
  | 'brick' | 'concrete' | 'glass' | 'waterDeep' | 'waterShallow' | 'foam' | 'ice' | 'soil' | 'ash' | 'alien'
  | 'crystal' | 'corrupt'
  | 'tundra' | 'jungle' | 'forest' | 'taiga' | 'volcanic' | 'savanna' | 'alienMeadow' | 'beach' | 'ocean' | 'lake';

export const RAMPS: Readonly<Record<Material, readonly string[]>> = {
  grass: ['#23592f', '#3a8238', '#6aac47', '#a6d264', '#d9ec96'],
  dryGrass: ['#3e5234', '#5c7a46', '#8a9a5a', '#b5b272', '#d6cf8c'],
  sand: ['#7d6536', '#a88a4b', '#d7bd78', '#efdfa8', '#faf3d6'],
  stone: ['#4a443c', '#6e655a', '#978c7c', '#c3b8a3', '#dcd3c2'],
  rock: ['#2b2534', '#4b4455', '#716a7a', '#9d96a3'],
  snow: ['#9d96a3', '#c8c2c9', '#edeaec', '#ffffff'],
  timber: ['#2f1c13', '#51301e', '#794a2b', '#a16a3b', '#c99159'],
  thatch: ['#5e4319', '#8f6b2b', '#bd9440', '#dcb866'],
  terracotta: ['#5a2a1a', '#8a3f25', '#b8593a', '#d98055', '#eaa77e'],
  slate: ['#1f2a36', '#34445a', '#4f637a', '#6f8298', '#93a4b6'],
  brick: ['#4a1d17', '#7a2f24', '#a8432f', '#c96a4e'],
  concrete: ['#4c4f52', '#6d7074', '#8f9296', '#b3b6b9', '#d4d6d8'],
  glass: ['#1d4f63', '#2f7890', '#4fa3c0', '#8fd0e6', '#c9f0fa'],
  waterDeep: ['#081a38', '#0e2449', '#173f78', '#2b6cb0'],
  waterShallow: ['#2b6cb0', '#4fa3dc', '#7cc3ea', '#9fdcf0'],
  foam: ['#7cc3ea', '#9fdcf0', '#c9ecf7', '#f2fbfd'],
  ice: ['#5a9ab8', '#7fbcd6', '#9fdcf0', '#cdeff9', '#eefaff'],
  soil: ['#2e2218', '#4a3626', '#6b4f38', '#8f6f52'],
  ash: ['#4b4455', '#716a7a', '#9d96a3', '#c8c2c9'],
  alien: ['#3a2550', '#6b3f8f', '#a77fcf', '#c9aee6'],
  crystal: ['#2a4a6e', '#4f7fb0', '#9fb8e0', '#d6e6ff'],
  corrupt: ['#2a0f1e', '#5e1620', '#9b2730', '#6b3f8f'],
  // Task 8 look-alike ramps: each mid shade (index floor(len/2)) is the terrain colour it stands for
  tundra: ['#4e5a4a', '#6e7a60', '#99a382', '#b9bfa6', '#d6dac6'],
  jungle: ['#0a2a1e', '#12472c', '#1a5e38', '#22784a', '#3c9a5e'],
  forest: ['#15392a', '#23592f', '#2f7535', '#3a8238', '#4f9a45'],
  taiga: ['#14291f', '#1f3f30', '#2e5a43', '#43705a', '#5e8a72'],
  volcanic: ['#1c1820', '#2e2836', '#3d3542', '#524a5a', '#6b6378'],
  savanna: ['#5e5a2a', '#7f7a3a', '#a9a256', '#c4bf7a', '#dcd7a0'],
  alienMeadow: ['#2c4f55', '#43737a', '#6fa3a8', '#9ccbc9', '#c9e8e2'],
  beach: ['#b8a070', '#cdb37f', '#e3cf8e', '#efe2b4', '#faf3d6'],
  lake: ['#2c6f9a', '#3d8cc2', '#5aa6d2', '#7fb8dc', '#a9d2ea'],
  ocean: ['#0e2449', '#173f78', '#1d4f8c', '#2b6cb0', '#3584c4'],
};

/** The close-tier hard shadow key (style bible §2): a 2-px shadow down-right, drawn only by close sprites. */
export const SHADOW_KEY = 'Ω';

/**
 * Palette keys whose colour is the darkest shade of a material ramp (style bible §6). They are the only keys a close
 * sprite may use on its silhouette edge, and the shadow keys of its 2-px hard shadow. Keys with no palette letter are absent.
 */
export function outlineKeys(): ReadonlySet<string> {
  const darkest = new Set(Object.values(RAMPS).map((r) => r[0].toLowerCase()));
  return new Set(Object.keys(PALETTE).filter((k) => darkest.has(PALETTE[k].toLowerCase())));
}

/** Shade i of a material ramp as [r, g, b] (0-255). Index 0 is the darkest. */
export function shade(m: Material, i: number): [number, number, number] {
  return hexToRgb(RAMPS[m][i]);
}

/** Per-era accent colours (one set per era index, matching ERA_NAMES in technology/techData.ts). */
export const ERA_ACCENTS: readonly (readonly string[])[] = [
  ['#8a6d4b', '#c9b08a'], // 0 (no era)
  ['#6b5a3e', '#a88c5f'], // 1 Prehistoric
  ['#8a9a3a', '#c8d070'], // 2 Agricultural
  ['#b07a2e', '#e0b56a'], // 3 Bronze & Early Urban
  ['#9b2730', '#e8c034'], // 4 Iron & Classical
  ['#3a4a8c', '#b8a04a'], // 5 Medieval
  ['#6b3f8f', '#d9b35a'], // 6 Renaissance & Exploration
  ['#4b5a6b', '#b5652f'], // 7 Early Industrial
  ['#3e4a52', '#c2703c'], // 8 Late Industrial
  ['#2b6cb0', '#e8e0d0'], // 9 Early Modern
  ['#2f4f6f', '#9fdcf0'], // 10 Atomic & Space
  ['#3fd6e0', '#7d93a8'], // 11 Digital
  ['#3fd6e0', '#a77fcf'], // 12 Near Future
  ['#b9fbff', '#6b3f8f'], // 13 Advanced Future
  ['#0e2449', '#b9fbff'], // 14 Spacefaring
  ['#a77fcf', '#3fd6e0'], // 15 Speculative
];

/**
 * Tints as [r, g, b, a]: rgb 0-255, alpha 0-1 (ready for fillStyle with rgba).
 * night, dawn, dusk, winter and autumn overlays.
 */
export const TINTS = {
  night: [20, 30, 70, 0.45],
  dawn: [255, 160, 90, 0.18],
  dusk: [200, 90, 40, 0.2],
  winter: [190, 210, 230, 0.12],
  autumn: [200, 120, 40, 0.1],
} as const satisfies Record<string, readonly [number, number, number, number]>;
