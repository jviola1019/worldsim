/**
 * Street dressing sprites (style pass layer 3b): small outlined props that sit down the centre of a city street, one id per
 * kind and era group (dress.<kind>.<group>, see DRESS_BY_GROUP in cityBlocks.ts). Hand-drawn rows, shaded by the shared pass
 * (shadeFaces, the see-through cast): each material's face is lit one ramp step up and shaded one down, the outline is the
 * material's darkest step, and no sprite uses a neutral (0-7) or a Greek effect alias as a face. Accents (neon, flame,
 * crystal glow) are not faces and are not shaded.
 */
import { S, type SpriteSheet } from './types';
import { shadeFaces, type VegFace } from './vegetation';

const TEAM: VegFace = ['T', 'V', 'U']; // the nation colour (team keys are recoloured by the atlas, not a ramp)

/** Raw rows and their faces, per sprite id. Outline and accent keys are read from the rows themselves. */
const RAW: Record<string, { rows: string[]; faces: VegFace[] }> = {
  // timber post and rail, 5 x 6 (a post on a rail, so it reads across or along a street)
  'dress.fence.farmland': { rows: ['.a.', '.a.', 'aca', '.a.', '.a.', 'aca'], faces: [['c', 'd', 'b']] },
  // paving: a flagstone patch 5 x 3 (stone), and cobbles with stone joints
  'dress.paving.classical': { rows: ['ΣΣΣ', 'ttt', 'ΣΣΣ'], faces: [['t', 'u', 's']] },
  'dress.paving.medieval': { rows: ['ΣΣΣ', 'tst', 'ΣΣΣ'], faces: [['t', 'u', 's']] },
  // a banner on a timber pole: a team-coloured pennant, 4 x 9
  'dress.banner.medieval': { rows: ['aaa', 'aTT', 'aTT', 'aTa', 'a..', 'a..', 'a..', 'a..', 'aaa'], faces: [TEAM] },
  // gas lamp: a glass lantern with a flame on a concrete column, 3 x 11
  'dress.lamp.industrial': { rows: ['ΨΨΨ', 'ΨoΨ', 'Ψ)Ψ', 'ΠΠΠ', '.Π.', '.Π.', '.Π.', '.Π.', '.Π.', '.Π.', 'ΠΠΠ'], faces: [[')', ',', '(']] },
  // LED street lamp: a slim glass head on a concrete column, 2 x 10
  'dress.lamp.modern': { rows: ['ΨΨ', 'Ψ)', 'ΨΨ', 'ΠΠ', 'Π.', 'Π.', 'Π.', 'Π.', 'Π.', 'ΠΠ'], faces: [[')', ',', '(']] },
  // a bright terracotta board on a concrete post, 7 x 7
  'dress.sign.modern': { rows: ['ΞΞΞ', '%%%', 'ΞΞΞ', '.Π.', '.Π.', '.Π.'], faces: [['%', '^', '#']] },
  // a glass board with a neon tube (accent G, glow H) on a concrete post, 7 x 7
  'dress.sign.digital': { rows: ['ΨΨΨ', ')G)', 'ΨΨΨ', '.Π.', '.Π.', '.Π.'], faces: [[')', ',', '(']] },
  // a planter box of concrete under a green crown, 5 x 5
  'dress.planter.modern': { rows: ['hjh', 'hih', 'ΠΠΠ', 'Π]Π', 'ΠΠΠ'], faces: [['j', 'k', 'i'], [']', '{', '[']] },
  // a vertical garden on a glass base, 3 x 8
  'dress.planter.digital': { rows: ['.h.', 'hjh', 'hjh', 'hih', 'ΨΨΨ', 'Ψ)Ψ', 'Ψ(Ψ', 'ΨΨΨ'], faces: [['j', 'k', 'i'], [')', ',', '(']] },
  // a solar panel (slate) on a concrete post, 5 x 7
  'dress.solar.digital': { rows: ['ΘΘΘ', 'Θ~Θ', 'Θ_Θ', 'ΘΘΘ', '.Π.', '.Π.', 'ΠΠΠ'], faces: [['~', '@', '_']] },
  // a white crystal planter with glow tufts (accent H), 5 x 4
  'dress.planter.future': { rows: ['H.H', 'tst', 'ΣtΣ', 'ΣΣΣ'], faces: [['t', 'u', 's']] },
};

/** Declared shading faces per dressing sprite id (a test checks each is drawn in its sprite, and its lit and dark steps). */
export const DRESS_FACES: Readonly<Record<string, readonly VegFace[]>> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, r.faces]));
/** The hand-drawn rows before shading. */
export const DRESS_RAW: Readonly<Record<string, readonly string[]>> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, r.rows]));

/** The dressing sprites: shaded with the see-through cast, like the nature kit. */
const D: SpriteSheet = {};
// The anchor is the bottom row at column floor(body width / 2) (the cast falls past it): that column lands on the street's centre line.
for (const [id, { rows, faces }] of Object.entries(RAW)) {
  const bw = Math.max(...rows.map((r) => [...r].reduce((m, c, x) => (c !== '.' ? x + 1 : m), 0)));
  D[id] = { ...shadeFaces(S(rows), faces, 'shifted'), ax: Math.floor(bw / 2), ay: rows.length - 1 };
}
export const DRESSING_SPRITES: SpriteSheet = D;
