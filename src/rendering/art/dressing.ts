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
  'dress.fence.farmland': { rows: ['..a..', '.aca.', 'accca', '.aca.', '.aca.', '..a..'], faces: [['c', 'd', 'b']] },
  // paving: a flagstone patch 5 x 3 (stone), and cobbles with stone joints
  'dress.paving.classical': { rows: ['ΣΣΣΣΣ', 'ΣtttΣ', 'ΣΣΣΣΣ'], faces: [['t', 'u', 's']] },
  'dress.paving.medieval': { rows: ['ΣΣΣΣΣ', 'ΣtstΣ', 'ΣΣΣΣΣ'], faces: [['t', 'u', 's']] },
  // a banner on a timber pole: a team-coloured pennant, 4 x 9
  'dress.banner.medieval': { rows: ['aaaa', 'aTTa', 'aTTa', 'aTa.', 'a...', 'a...', 'a...', 'a...', 'aaa.'], faces: [TEAM] },
  // gas lamp: a glass lantern with a flame on a concrete column, 3 x 11
  'dress.lamp.industrial': { rows: ['ΨΨΨ', 'ΨoΨ', 'Ψ)Ψ', 'ΠΠΠ', '.Π.', '.Π.', '.Π.', '.Π.', '.Π.', '.Π.', 'ΠΠΠ'], faces: [[')', ',', '(']] },
  // LED street lamp: a slim glass head on a concrete column, 2 x 10
  'dress.lamp.modern': { rows: ['ΨΨ', 'Ψ)', 'ΨΨ', 'ΠΠ', 'Π.', 'Π.', 'Π.', 'Π.', 'Π.', 'ΠΠ'], faces: [[')', ',', '(']] },
  // a bright terracotta board on a concrete post, 7 x 7
  'dress.sign.modern': { rows: ['ΞΞΞΞΞΞΞ', 'Ξ%f%f%Ξ', 'Ξ%%%%%Ξ', 'ΞΞΞΞΞΞΞ', '...Π...', '...Π...', '..ΠΠΠ..'], faces: [['%', '^', '#']] },
  // a glass board with a neon tube (accent G, glow H) on a concrete post, 7 x 7
  'dress.sign.digital': { rows: ['ΨΨΨΨΨΨΨ', 'Ψ)GGG)Ψ', 'Ψ)GHG)Ψ', 'Ψ)GGG)Ψ', 'ΨΨΨΨΨΨΨ', '...Π...', '...Π...'], faces: [[')', ',', '(']] },
  // a planter box of concrete under a green crown, 5 x 5
  'dress.planter.modern': { rows: ['.hhh.', 'hjjjh', 'ΠΠΠΠΠ', 'Π]]]Π', 'ΠΠΠΠΠ'], faces: [['j', 'k', 'i'], [']', '{', '[']] },
  // a vertical garden on a glass base, 3 x 8
  'dress.planter.digital': { rows: ['.h.', 'hjh', 'hjh', 'hjh', 'ΨΨΨ', 'Ψ)Ψ', 'Ψ(Ψ', 'ΨΨΨ'], faces: [['j', 'k', 'i'], [')', ',', '(']] },
  // a solar panel (slate) on a concrete post, 5 x 7
  'dress.solar.digital': { rows: ['ΘΘΘΘΘ', 'Θ~~~Θ', 'Θ~~~Θ', 'ΘΘΘΘΘ', '..Π..', '..Π..', '.ΠΠΠ.'], faces: [['~', '@', '_']] },
  // a white crystal planter with glow tufts (accent H), 5 x 4
  'dress.planter.future': { rows: ['H.H.H', 'ΣtttΣ', 'ΣtttΣ', 'ΣΣΣΣΣ'], faces: [['t', 'u', 's']] },
};

/** Declared shading faces per dressing sprite id (a test checks each is drawn in its sprite, and its lit and dark steps). */
export const DRESS_FACES: Readonly<Record<string, readonly VegFace[]>> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, r.faces]));
/** The hand-drawn rows before shading. */
export const DRESS_RAW: Readonly<Record<string, readonly string[]>> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, r.rows]));

/** The dressing sprites: shaded with the see-through cast, like the nature kit. */
const D: SpriteSheet = {};
for (const [id, { rows, faces }] of Object.entries(RAW)) D[id] = shadeFaces(S(rows), faces, 'shifted');
export const DRESSING_SPRITES: SpriteSheet = D;
