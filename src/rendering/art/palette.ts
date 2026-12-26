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
/** The see-through cast key (style pass layer 1b, housing): a darker version of the ground, drawn at KEY_ALPHA. */
export const SHADOW_SOFT_KEY = '¤';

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
  s: '#7d6f5d',
  t: '#ab9d88',
  u: '#d2c6b0',
  // greens
  g: '#15392a', // darkest green (forest shadow)
  h: '#23592f', // dark green
  i: '#4a9a2c', // green
  j: '#9ccf5f', // light green (the calm meadow, owner 2026-12-23)
  k: '#b3dc7c', // pale green / grass highlight
  l: '#f2fccf', // lime highlight
  K: '#2a4a3a', // muted teal (taiga, swamp)
  X: '#5c7a46', // olive (steppe, savanna)
  Y: '#8a9a5a', // dry olive
  // blues / water
  w: '#081a38', // deep ocean
  x: '#0a2040', // ocean
  y: '#2b6cb0', // water
  z: '#5ab8ea', // shallow water
  q: '#c4ecfa', // foam, ice highlight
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
  Ж: '#c9aee6', // alien ramp top shade (the lit step over Q; alien mountains, style pass 1b-T)
  // skin tones
  S: '#f2c7a0',
  D: '#c78f63',
  E: '#7d5236',
  // sand
  A: '#f6eedb',
  B: '#ecdfc0',
  C: '#c4aa6a',
  // steel / glass / tech
  M: '#4b5a6b',
  N: '#7d93a8',
  L: '#b6c8d8',
  G: '#3fd6e0', // cyan glow
  H: '#b9fbff', // bright glow
  // effect keys (round 11 Task 5): same hex as the grass and white letters that fx.heal/plague/radiation/pall used.
  // Kept out of ter./mtn./veg. sprites so a terrain recolour cannot touch these effects.
  I: '#b4f05c', // was j
  J: '#d8f594', // was k
  R: '#f2fccf', // was l
  W: '#ffffff', // was 7
  Z: '#f8e889', // was O
  v: '#5c7a46', // was X
  '9': '#8a9a5a', // was Y
  // effect keys, Greek (round 11 Task 5 follow-up): each has the hex of the terrain letter it replaces, so
  // effect sprites never share a material letter and a terrain recolour cannot touch them.
  'α': '#f6eedb', // was A
  'β': '#ecdfc0', // was B
  'γ': '#c4aa6a', // was C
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
  'σ': '#c4ecfa', // was q
  'τ': '#5e1620', // was r
  'υ': '#7d6f5d', // was s
  'φ': '#ab9d88', // was t
  'χ': '#d2c6b0', // was u
  'ψ': '#081a38', // was w
  'ω': '#0a2040', // was x
  'Δ': '#2b6cb0', // was y
  'Λ': '#5ab8ea', // was z
  // see-through soft shadow (style pass layer 1b): the same cool tone, drawn at KEY_ALPHA so the ground shows through.
  [SHADOW_SOFT_KEY]: '#34445a',
  // art part 1 (housing) materials: one key per ramp shade (RAMPS in this file). The darkest shade of each ramp is its
  // outline key (outlineKeys) and is a Greek capital. Slate uses shades 2 to 4 (its keys are Θ, _, ~, @, ɑ).
  'Σ': '#4f4538', // stone 0 (outline)
  'Φ': '#5e4319', // thatch 0 (outline)
  '&': '#8f6b2b', // thatch 1
  '*': '#bd9440', // thatch 2
  '+': '#dcb866', // thatch 3
  'Ξ': '#7a3420', // terracotta 0 (outline)
  '#': '#a9492b', // terracotta 1
  '%': '#d0683f', // terracotta 2
  '^': '#ea9466', // terracotta 3
  'Γ': '#4a1d17', // brick 0 (outline)
  '=': '#7a2f24', // brick 1
  '<': '#a8432f', // brick 2
  '>': '#c96a4e', // brick 3
  'Π': '#4c4f52', // concrete 0 (outline)
  '[': '#6d7074', // concrete 1
  ']': '#8f9296', // concrete 2
  '{': '#b3b6b9', // concrete 3
  '}': '#d4d6d8', // concrete 4
  'ŉ': '#8fd6f2', // nature kit pond face (water step 2 of the shallow-water ramp; its own key, layer 2)
  'ƒ': '#b3b6b9', // pale stucco wall (the concrete 3 colour, its own key so no key is two materials)
  'ǀ': '#8f9296', // pale stucco shade (the concrete 2 colour, its own key)
  'ꝺ': '#3a2215', // the aqueduct's entrance (fix round 1): a dark wood door, its own hex so no face material reads it
  'Ŵ': '#edeaec', // the industry snow wall (snow step 2, its own key so civic's raw 6 runs stay unshaded)
  'Ɵ': '#bd9440', // the industry thatch wall (thatch step 2, its own key so civic's raw * granary stays unshaded)
  'ɡ': '#3d3646', // iron shade (the iron ramp's step 1; layer 1b, industry). Not rock's step 1: #4b4455 is the ash outline
  'ʂ': '#3e5234', // dry grass step 0 (the olive barracks' outline; a ramp colour that had no key)
  'ʄ': '#b5b272', // dry grass step 3 (the olive barracks' lit step; a ramp colour that had no key)
  'ɠ': '#4b4455', // industry glazing (dark grey; the rock 1 colour, its own key so no key is two materials)
  'Ā': '#2c1018', // barn outline (barn ramp step 0; fix round 1, industry barn)
  'Ć': '#9e2d37', // barn wall (barn ramp step 2, the barn's colour; its own key so the civic R code 'm' stays civic's)
  'ć': '#611a24', // barn shade (barn ramp step 1)
  'ā': '#c6535f', // barn lit (barn ramp step 3)
  'Ɗ': '#24150e', // dark timber 0 (outline; art review: the third early house)
  'ɗ': '#412616', // dark timber 1
  'Ƌ': '#5a3521', // dark timber 2
  'Ɯ': '#f2fbfd', // the dam's white foam (foam ramp 3)
  'Ɲ': '#fbf7f0', // white paint (the X on the barn door; no wall material)
  'ƌ': '#764a2e', // dark timber 3
  'Ɣ': '#3f8a35', // leaf 1 (art review: the mid green of trees and bushes)
  'Ł': '#74bf45', // leaf 2
  'ł': '#a5dd68', // leaf 3
  'Ļ': '#2f7535', // forest 2 (the dark green of trees and bushes; its outline is g)
  'Ƙ': '#3a8238', // forest 3
  'ƙ': '#4f9a45', // forest 4
  'Ă': '#8f899a', // snow outline (snow ramp step 0; fix round 1, industry snow faces)
  'ă': '#2b2534', // industry glass recess: one ramp step darker than the pane glazing ɠ (fix round 1, reveal rule)
  'Ψ': '#1d4f63', // glass 0 (outline)
  '(': '#2f7890', // glass 1
  ')': '#4fa3c0', // glass 2
  ',': '#8fd0e6', // glass 3
  ';': '#c9f0fa', // glass 4
  'Θ': '#1f2a36', // slate 0 (outline)
  '_': '#4f637a', // slate 2
  '~': '#6f8298', // slate 3
  '@': '#93a4b6', // slate 4
  'ɑ': '#93a4b6', // slate glass glyph (the slate 4 colour, its own key so slate windows are not a lit step)
  // late eras (art/future.ts), one key per ramp shade, the outline first
  'Б': '#56657a', // white wall (late eras, 12 and 13) 0 (outline)
  'б': '#a7b6c9', // white wall (late eras, 12 and 13) 1
  'В': '#dde6ef', // white wall (late eras, 12 and 13) 2
  'в': '#ffffff', // white wall (late eras, 12 and 13) 3
  'Г': '#2b3240', // silver hull (Spacefaring) 0 (outline)
  'г': '#65707f', // silver hull (Spacefaring) 1
  'Д': '#9aa6b5', // silver hull (Spacefaring) 2
  'д': '#cfd8e1', // silver hull (Spacefaring) 3
  'Л': '#f4f7fa', // silver hull (Spacefaring) 4
  'И': '#2e1b57', // violet crystal (Speculative) 0 (outline)
  'и': '#5a3a9e', // violet crystal (Speculative) 1
  'Й': '#8d69d4', // violet crystal (Speculative) 2
  'й': '#bfa2f3', // violet crystal (Speculative) 3
  'Ю': '#ecdfff', // violet crystal (Speculative) 4
  'Ц': '#14203c', // solar panel 0 (outline)
  'ц': '#24407a', // solar panel 1
  'Ч': '#3a63b0', // solar panel 2
  'ч': '#7fa6e0', // solar panel 3
  'Я': '#3fd6e0', // light line
  'я': '#b9fbff', // light line, bright
  'Щ': '#f6a945', // amber lamp
  'щ': '#f8e889', // amber lamp, bright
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
export const TERRAIN_MATERIAL_KEYS: readonly string[] = ['A', 'B', 'C', 'F', 'G', 'H', 'K', 'O', 'P', 'Q', 'X', 'Y', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'w', 'x', 'y', 'z', 'Ж', 'ʄ', 'Ɣ', 'Ł', 'ł', 'Ļ', 'Ƙ', 'ƙ'];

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
  | 'grass' | 'meadow' | 'dryGrass' | 'sand' | 'stone' | 'iron' | 'rock' | 'snow' | 'timber' | 'thatch' | 'terracotta' | 'slate'
  | 'brick' | 'concrete' | 'glass' | 'waterDeep' | 'waterShallow' | 'foam' | 'ice' | 'soil' | 'ash' | 'alien'
  | 'crystal' | 'corrupt' | 'barn' | 'darkTimber' | 'leaf' | 'porcelain' | 'silver' | 'amethyst' | 'solar'
  | 'tundra' | 'jungle' | 'forest' | 'taiga' | 'volcanic' | 'savanna' | 'alienMeadow' | 'beach' | 'ocean' | 'lake' | 'floodwater' | 'aurora';

export const RAMPS: Readonly<Record<Material, readonly string[]>> = {
  // grass: plants and yards (owner 2026-12-23, "Calm meadow green"). meadow: the open ground, the same greens with a dark shade
  // close to the mid, so the ground stays quiet. Grass is listed first: a shared colour resolves to the plants' steps.
  grass: ['#23592f', '#4a9a2c', '#9ccf5f', '#b3dc7c', '#d6efab'],
  meadow: ['#23592f', '#83b750', '#9ccf5f', '#b3dc7c', '#d6efab'],
  dryGrass: ['#3e5234', '#5c7a46', '#8a9a5a', '#b5b272', '#d6cf8c'],
  sand: ['#8a7140', '#c4aa6a', '#ecdfc0', '#f6eedb', '#fcf8ec'],
  stone: ['#4f4538', '#7d6f5d', '#ab9d88', '#d2c6b0', '#ebe3d4'],
  // iron (steel, industry; layer 1b): the rock ramp with its own step 1. Rock's step 1 is #4b4455, the ash ramp's outline
  // colour, so an iron shade there would read as an outline. Listed before rock: a shared colour resolves to the same step.
  iron: ['#2b2534', '#3d3646', '#716a7a', '#9d96a3'],
  rock: ['#2b2534', '#4b4455', '#716a7a', '#9d96a3'],
  snow: ['#8f899a', '#c8c2c9', '#edeaec', '#ffffff'],
  timber: ['#2f1c13', '#51301e', '#794a2b', '#a16a3b', '#c99159'],
  thatch: ['#5e4319', '#8f6b2b', '#bd9440', '#dcb866'],
  terracotta: ['#7a3420', '#a9492b', '#d0683f', '#ea9466', '#f7c29c'],
  slate: ['#1f2a36', '#34445a', '#4f637a', '#6f8298', '#93a4b6'],
  brick: ['#4a1d17', '#7a2f24', '#a8432f', '#c96a4e'],
  concrete: ['#4c4f52', '#6d7074', '#8f9296', '#b3b6b9', '#d4d6d8'],
  glass: ['#1d4f63', '#2f7890', '#4fa3c0', '#8fd0e6', '#c9f0fa'],
  waterDeep: ['#040c1c', '#081a38', '#0a2040', '#2b6cb0'],
  waterShallow: ['#2b6cb0', '#5ab8ea', '#8fd6f2', '#c4ecfa'],
  foam: ['#3f8fc0', '#9fdcf0', '#c9ecf7', '#f2fbfd'],
  ice: ['#3f86a8', '#7fbcd6', '#9fdcf0', '#cdeff9', '#eefaff'],
  soil: ['#2e2218', '#4a3626', '#6b4f38', '#8f6f52'],
  ash: ['#4b4455', '#716a7a', '#9d96a3', '#c8c2c9'],
  alien: ['#3a2550', '#6b3f8f', '#a77fcf', '#c9aee6'],
  crystal: ['#2a4a6e', '#4f7fb0', '#9fb8e0', '#d6e6ff'],
  corrupt: ['#2a0f1e', '#5e1620', '#9b2730', '#b98ad6'],
  barn: ['#2c1018', '#611a24', '#9e2d37', '#c6535f'],
  darkTimber: ['#24150e', '#412616', '#5a3521', '#764a2e', '#9a6a45'],
  // leaf: the mid green between the lime grass and the forest ramp, so trees stand out from both (shares grass step 0)
  leaf: ['#23592f', '#3f8a35', '#74bf45', '#a5dd68', '#cdf09a'],
  // late eras (art/future.ts): white walls, silver hulls, violet crystal and solar panels
  porcelain: ['#56657a', '#a7b6c9', '#dde6ef', '#ffffff'],
  silver: ['#2b3240', '#65707f', '#9aa6b5', '#cfd8e1', '#f4f7fa'],
  amethyst: ['#2e1b57', '#5a3a9e', '#8d69d4', '#bfa2f3', '#ecdfff'],
  solar: ['#14203c', '#24407a', '#3a63b0', '#7fa6e0'],
  // Task 8 look-alike ramps: each mid shade (index floor(len/2)) is the terrain colour it stands for
  tundra: ['#4e5a4a', '#6e7a60', '#99a382', '#b9bfa6', '#d6dac6'],
  jungle: ['#0a2a1e', '#12472c', '#1a5e38', '#22784a', '#3c9a5e'],
  forest: ['#15392a', '#23592f', '#2f7535', '#3a8238', '#4f9a45'],
  taiga: ['#14291f', '#1f3f30', '#2e5a43', '#43705a', '#5e8a72'],
  volcanic: ['#1c1820', '#2e2836', '#3d3542', '#524a5a', '#6b6378'],
  savanna: ['#5e5a2a', '#7f7a3a', '#a9a256', '#c4bf7a', '#dcd7a0'],
  alienMeadow: ['#2c4f55', '#43737a', '#6fa3a8', '#9ccbc9', '#c9e8e2'],
  beach: ['#8a7347', '#cdb37f', '#e3cf8e', '#efe2b4', '#faf3d6'],
  lake: ['#2c6f9a', '#3d8cc2', '#5aa6d2', '#7fb8dc', '#a9d2ea'],
  ocean: ['#0a1d3e', '#0f2c58', '#143864', '#21568f', '#3584c4'],
  floodwater: ['#3f6f7c', '#55868c', '#77a09a', '#e4f2ee'],
  aurora: ['#4a1f5c', '#8a3f9e', '#1f9a6c', '#e0609c', '#3fe08a', '#c6ffd8'],
};

/** Alpha of a palette key (0-1). Keys not listed are opaque. Only SHADOW_SOFT_KEY is see-through. */
export const KEY_ALPHA: Readonly<Record<string, number>> = { [SHADOW_SOFT_KEY]: 0.5 };

/**
 * The cast length in px for a body this tall (style bible §2, layer 1b): 2 px at most 12 px tall, 6 px at least 40 px,
 * linear and rounded in between. A soft cast is castShadowLen(bodyHeight) px long, down and right.
 */
export function castShadowLen(heightPx: number): number {
  if (heightPx <= 12) return 2;
  if (heightPx >= 40) return 6;
  return Math.round(2 + ((heightPx - 12) * 4) / 28);
}

/**
 * Palette keys whose colour is the darkest shade of a material ramp (style bible §6). They are the only keys a close
 * sprite may use on its silhouette edge. Keys with no palette letter are absent.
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
  night: [20, 30, 70, 0.4],
  dawn: [255, 160, 90, 0.18],
  dusk: [200, 90, 40, 0.2],
  winter: [190, 210, 230, 0.12],
  autumn: [200, 120, 40, 0.1],
} as const satisfies Record<string, readonly [number, number, number, number]>;
/** Relative luminance (WCAG 2.x) of a palette key's colour: the reveal rule compares panes and recesses with it. */
export function luminanceOf(key: string): number {
  const h = PALETTE[key] as string;
  const lin = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
