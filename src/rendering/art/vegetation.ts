/** Trees, bushes, cacti and crops (veg.*) */
import { S, type SpriteDef, type SpriteSheet } from './types';
import { bodyHeight, castSoft } from './cast';
import { castShadowLen, outlineKeys, SHADOW_SOFT_KEY } from './palette';

const V: SpriteSheet = {};

// ---------------------------------------------------------------- broadleaf trees
V['veg.oak.0'] = S([
  '..hhhh..',
  '.hkkjjg.',
  'hkkjjjig',
  'hkjjjiig',
  'hjjjiihg',
  'gjjiihhg',
  '.gghhgg.',
  '...cb...',
  '...cb...',
  '...cb...',
]);
V['veg.oak.1'] = S([
  '..hhh..',
  '.hkkjg.',
  'hkkjjig',
  'hkjjiig',
  'hjjiihg',
  '.giihg.',
  '..ggg..',
  '...c...',
  '...c...',
]);
V['veg.oak.2'] = S([
  '.hhh.hh.',
  'hkkjhkjg',
  'hkjjjjig',
  'hkjjjiig',
  'hjjjjiig',
  'hjjjiihg',
  'gijiihhg',
  '.ggihgg.',
  '...cb...',
  '...cb...',
  '..ccbb..',
]);
V['veg.birch.0'] = S([
  '.hkkh.',
  'hklkjh',
  'kljjji',
  'kjjjih',
  'hjjiih',
  '.jiih.',
  '..65..',
  '..61..',
  '..15..',
  '..65..',
  '..65..',
]);

// ---------------------------------------------------------------- conifers
V['veg.pine.0'] = S([
  '...h...',
  '..jhg..',
  '..jhg..',
  '.jjhKg.',
  '..jhg..',
  '.jjhKg.',
  'jjhhKKg',
  '.jjhKg.',
  'jjhhKKg',
  'gghhKgg',
  '...c...',
  '...b...',
]);
V['veg.pine.1'] = S([
  '...h...',
  '..jhg..',
  '.jjhKg.',
  '..jhg..',
  '.jjhKg.',
  'jjhhKKg',
  '.jhhKg.',
  'jjhhKKg',
  'gghKKgg',
  '...c...',
  '...b...',
]);
V['veg.pine.2'] = S([
  '..h..',
  '.jhg.',
  '.jhg.',
  'jjhKg',
  '.jhg.',
  'jjhKg',
  'jhhKg',
  'ghKgg',
  '..c..',
  '..b..',
]);
// snow rests on the lit upper-left of each tier
V['veg.snowpine.0'] = S([
  '...7...',
  '..76g..',
  '..jhg..',
  '.6jhKg.',
  '..76g..',
  '.jjhKg.',
  '6jhhKKg',
  '.76hKg.',
  'jjhhKKg',
  '6ghhKgg',
  '...c...',
  '...b...',
]);
V['veg.snowpine.1'] = S([
  '..7..',
  '.76g.',
  '.jhg.',
  '6jhKg',
  '.76g.',
  'jjhKg',
  '6hhKg',
  'ghKgg',
  '..c..',
  '..b..',
]);

// ---------------------------------------------------------------- tropical
V['veg.palm.0'] = S([
  '..jkj..',
  '.jjjiih',
  'jjiiihh',
  'jhibihh',
  'i..d..h',
  '...d...',
  '...c...',
  '...d...',
  '...c...',
  '...d...',
  '..cdc..',
]);
V['veg.palm.1'] = S([
  '.jkj...',
  'jjjiij.',
  'jiiihhh',
  'h.bcb.h',
  '...e...',
  '...d...',
  '...c...',
  '...d...',
  '..cdc..',
]);
// jungle giants: layered leaf clumps with dark gaps, buttress roots
V['veg.jungle.0'] = S([
  '..hjjh..',
  '.hjkjjh.',
  '.jjjjjhg',
  'hjjhhggh',
  'jkjjgjjh',
  'jjjjhjjh',
  'hjjhgjjg',
  'ghhgghhg',
  '.g.cb.g.',
  '...cb...',
  '..ccbb..',
  '.cc..bb.',
]);
V['veg.jungle.1'] = S([
  '.hjh.hh.',
  'hjkjhjjh',
  'jjjjhjjg',
  'hjjhgghg',
  'gghjkjhg',
  'hjjjjjjh',
  'jjjhhjhg',
  'ghhgghgg',
  '...cb...',
  '..ccbb..',
  '.c....b.',
]);
V['veg.jungle.2'] = S([
  '...hjh..',
  '..hjkjh.',
  '.hjjjjhg',
  'hjjhhjhg',
  'jkjgghhh',
  'jjjjhjjg',
  'hjjhhjjg',
  'ghgghhgg',
  '..gcbg..',
  '...cb...',
  '..cc.bb.',
]);
V['veg.mangrove.0'] = S([
  '..hhhh..',
  '.hjjjKh.',
  'hjjjjKKg',
  'hjjjKKgg',
  '.gKKKgg.',
  '...cb...',
  '..cbcb..',
  '.c.bc.b.',
  'c..b.c.b',
  'c.b...cb',
]);

// ---------------------------------------------------------------- dry lands
V['veg.acacia.0'] = S([
  '.hjjjjh.',
  'hjjjiiih',
  'giihhhhg',
  '.gc..bg.',
  '..c.b...',
  '...cb...',
  '...c....',
  '...c....',
  '...c....',
]);
V['veg.shrub_dry.0'] = S([
  '..dB..',
  '.BYdB.',
  'dYBcYd',
  '.cBdc.',
  '..cc..',
]);
V['veg.cactus.0'] = S([
  '..kh..',
  '..jh.i',
  'k.jh.i',
  'j.jh.h',
  'j.jhih',
  'jjjh..',
  '..jh..',
  '..jh..',
  '..jh..',
]);
V['veg.cactus.1'] = S([
  '..n..',
  '.kjh.',
  'kjjih',
  'jjjih',
  'jjiih',
  '.hhh.',
]);
V['veg.deadtree.0'] = S([
  'c...c..',
  '.c.c..c',
  '.ccc.c.',
  '..ccc..',
  'c.cc...',
  '.ccc...',
  '..cc...',
  '..cc...',
  '..cc...',
  '.cccc..',
]);

// ---------------------------------------------------------------- small plants
V['veg.bush.0'] = S([
  '.hkjh.',
  'hkjjig',
  'hjjiig',
  'gjiihg',
  '.gggg.',
]);
V['veg.bush.1'] = S([
  '.hjjh.',
  'hjnjig',
  'hjjinh',
  'gniiig',
  '.gggg.',
]);
V['veg.reeds.0'] = S([
  '.c...',
  '.c.c.',
  '.Y.cY',
  'YY.YY',
  'YYYYY',
  'YYYiY',
  'iYiYi',
]);
V['veg.flowers.0'] = S([
  'n.7.o',
  'j.i.j',
  'ijiji',
]);
V['veg.stump.0'] = S([
  '.ded.',
  'cedec',
  'cdccb',
  '.bcb.',
]);

// ---------------------------------------------------------------- alien / fantasy flora
V['veg.alien.0'] = S([
  '.QQQQ.',
  'QHGQQP',
  'QQQGPp',
  'pPPPpp',
  '..Pp..',
  '..Qp..',
  '..Pp..',
  '.QPpp.',
  'P.Ppp.',
]);
V['veg.alien.1'] = S([
  '.HH..',
  'HGGG.',
  'GGGGp',
  '.GGp.',
  '..Q..',
  'Q.Q..',
  'QQQ.Q',
  '.QpQp',
  '..Qp.',
  '..Qp.',
]);
V['veg.alien.2'] = S([
  'G...G..',
  'Q..QH.Q',
  'Q.QQ.QQ',
  'QQQp.Qp',
  '.QpQQp.',
  '.QpQQp.',
  '..ppQp.',
  '..pQQ..',
]);
V['veg.corrupt.0'] = S([
  'r.p..p.',
  '.pQp.p.',
  '..pQp.r',
  'p..Qp1.',
  '.p.Q1..',
  '..pQ1..',
  '...Q1..',
  '..pQ1..',
  '..Q1...',
  '..Q1p..',
  '.pQQQp.',
]);
V['veg.crystal.0'] = S([
  '...H...',
  '..H6...',
  '.QH6.H.',
  '.QHQ.6Q',
  'H.QPQ6P',
  '6QQPQPp',
  'QQPpPPp',
  'QPPppPp',
  '.pp.pp.',
]);


// ---------------------------------------------------------------- more shapes in the leaf and forest greens (art review)
/** Redraws rows written in the lime letters (j face, k lit, i dark, h and g outline) in another green. */
const LEAF = { j: 'Ł', k: 'ł', i: 'Ɣ', h: 'h', g: 'h' } as const;
const FOREST = { j: 'Ƙ', k: 'ƙ', i: 'Ļ', h: 'g', g: 'g', K: 'Ļ' } as const;
const inGreen = (tone: Readonly<Record<string, string>>, rows: string[]) => S(rows.map((r) => [...r].map((c) => tone[c] ?? c).join('')));
// a tall oval crown
V['veg.oak.3'] = inGreen(LEAF, [
  '..hh..',
  '.hjjh.',
  '.hjjg.',
  'hjjjjg',
  'hjjjjg',
  'hjjijg',
  'hjjjjg',
  'hjjjjg',
  '.gjjg.',
  '..gg..',
  '..cb..',
  '..cb..',
]);
// a wide, low, spreading crown
V['veg.oak.4'] = inGreen(FOREST, [
  '...hhh....',
  '.hhkkjhhh.',
  'hkkjjhkjjg',
  'hkjjijjjig',
  'hjjjjiijig',
  '.gghggihg.',
  '....cb.gg.',
  '....cb....',
  '...ccbb...',
]);
// two thin white stems under a split crown
V['veg.birch.1'] = inGreen(LEAF, [
  '.hh....',
  'hkkh.h.',
  'hkjjhkh',
  'hjjihjg',
  '.hjjjig',
  '.giigg.',
  '..6.65.',
  '..5.6..',
  '..616..',
  '...65..',
  '...65..',
]);
// a broad dark spruce
V['veg.pine.3'] = inGreen(FOREST, [
  '....h....',
  '...hjg...',
  '..hkjig..',
  '...hjg...',
  '..hkjig..',
  '.hkjjjig.',
  '..hkjig..',
  '.hkjjjig.',
  'hkjjjjjig',
  'gghgggggg',
  '....c....',
  '....b....',
]);
// a bare-stemmed pine with its crown at the top
V['veg.pine.4'] = inGreen(FOREST, [
  '..hhh..',
  '.hkkjg.',
  'hkjjjig',
  'gjjiiig',
  '.gggcg.',
  '...cb..',
  '..hhb..',
  '.hkjg..',
  '..ggb..',
  '...cb..',
  '...cb..',
]);
// a wide double bush
V['veg.bush.2'] = inGreen(LEAF, [
  '..hh.....',
  '.hkjh.hh.',
  'hkjjihkjg',
  'hjjiijjig',
  '.gggggggg',
]);
// a small dark one
V['veg.bush.3'] = inGreen(FOREST, [
  '.hh..',
  'hkjg.',
  'hjjjg',
  'gjiig',
  '.ggg.',
]);

/**
 * Each vegetation sprite's shaded faces (style pass layer 1b, slice 4): [face key, lit key, dark key]. The face is a
 * canopy or trunk material; lit is one ramp step up (light from the top left) and dark one step down (the bottom right).
 * Keys are read from RAMPS, so a declaration that names the wrong step fails the test.
 */
export type VegFace = readonly [face: string, lit: string, dark: string];
export const VEG_FACES: Readonly<Record<string, readonly VegFace[]>> = {
  'veg.oak.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.oak.1': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.oak.2': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.oak.3': [['Ł', 'ł', 'Ɣ'], ['c', 'd', 'b']],
  'veg.oak.4': [['Ƙ', 'ƙ', 'Ļ'], ['c', 'd', 'b']],
  'veg.birch.0': [['j', 'k', 'i'], ['6', '7', '5']],
  'veg.birch.1': [['Ł', 'ł', 'Ɣ'], ['6', '7', '5']],
  'veg.pine.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.pine.1': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.pine.2': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.pine.3': [['Ƙ', 'ƙ', 'Ļ'], ['c', 'd', 'b']],
  'veg.pine.4': [['Ƙ', 'ƙ', 'Ļ'], ['c', 'd', 'b']],
  'veg.snowpine.0': [['j', 'k', 'i'], ['6', '7', '5'], ['c', 'd', 'b']],
  'veg.snowpine.1': [['j', 'k', 'i'], ['6', '7', '5'], ['c', 'd', 'b']],
  'veg.palm.0': [['j', 'k', 'i'], ['c', 'd', 'b'], ['d', 'e', 'c']],
  'veg.palm.1': [['j', 'k', 'i'], ['d', 'e', 'c'], ['c', 'd', 'b']],
  'veg.jungle.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.jungle.1': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.jungle.2': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.mangrove.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.acacia.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.shrub_dry.0': [['Y', 'ʄ', 'X'], ['c', 'd', 'b'], ['d', 'e', 'c'], ['B', 'A', 'C']],
  'veg.cactus.0': [['j', 'k', 'i']],
  'veg.cactus.1': [['j', 'k', 'i']],
  'veg.deadtree.0': [['c', 'd', 'b']],
  'veg.bush.0': [['j', 'k', 'i']],
  'veg.bush.1': [['j', 'k', 'i']],
  'veg.bush.2': [['Ł', 'ł', 'Ɣ']],
  'veg.bush.3': [['Ƙ', 'ƙ', 'Ļ']],
  'veg.reeds.0': [['Y', 'ʄ', 'X'], ['c', 'd', 'b']],
  'veg.flowers.0': [['j', 'k', 'i']],
  'veg.stump.0': [['d', 'e', 'c'], ['c', 'd', 'b']],
  'veg.alien.0': [['Q', 'Ж', 'P']],
  'veg.alien.1': [['Q', 'Ж', 'P']],
  'veg.alien.2': [['Q', 'Ж', 'P']],
  'veg.corrupt.0': [['Q', 'Ж', 'P']],
  'veg.crystal.0': [['Q', 'Ж', 'P'], ['6', '7', '5']],
};

/**
 * The shared shading pass (style pass layer 1b, slice 4), applied to each sprite's hand-drawn rows. Light is from the top left:
 * a face cell with no face above or left is lit; one with no face below or right is dark. The contact row (the lowest row
 * with a non-outline body cell) is dark on its face cells, so the ground line reads. Then the round see-through cast: a
 * dithered ellipse, soft key on the empty cells only, that reaches castShadowLen(bodyHeight) px down and right of the body.
 * The sprite grows by that length; its anchor stays on the body's bottom centre, so the body does not move on its tile.
 */
function shadeVeg(id: string, def: SpriteDef): SpriteDef {
  const faces = VEG_FACES[id];
  if (!faces) throw new Error(`no shading declaration for ${id}`);
  return shadeFaces(def, faces);
}

/** The shading pass for any sprite with declared faces (vegetation and the nature kit share it). */
export function shadeFaces(def: SpriteDef, faces: readonly VegFace[], castMode: 'round' | 'shifted' = 'round'): SpriteDef {
  const src = def.frames[0].map((r) => [...r]);
  const H = src.length, W = def.w;
  const at = (x: number, y: number) => (y >= 0 && y < H && x >= 0 && x < W ? src[y][x] ?? '.' : '.');
  const outline = outlineKeys();
  const byFace = new Map(faces.map(([f, lit, dark]) => [f, { lit, dark }]));
  let contact = -1;
  src.forEach((r, y) => { if (r.some((c) => c !== '.' && !outline.has(c))) contact = y; });
  const out = src.map((r) => [...r]);
  src.forEach((row, y) => row.forEach((c, x) => {
    const f = byFace.get(c);
    if (!f) return;
    if (y === contact) out[y][x] = outline.has(f.dark) ? c : f.dark;
    else if (at(x, y - 1) !== c || at(x - 1, y) !== c) out[y][x] = f.lit;
    else if (at(x, y + 1) !== c || at(x + 1, y) !== c) out[y][x] = f.dark;
  }));
  // 'shifted' (the nature kit, lint-clean): the body shifted down and right by castShadowLen, soft minus body (castSoft)
  if (castMode === 'shifted') return S(castSoft(out.map((r) => r.join(''))));
  // the cast: the body's box (top-left of the grown grid), the ellipse inscribed in [x0, x1+L] x [y1+1-L/2, y1+L]
  const L = castShadowLen(bodyHeight(def.frames[0]));
  let x0 = W, x1 = -1, y1 = -1;
  src.forEach((row, y) => row.forEach((c, x) => { if (c !== '.') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }));
  const bx0 = x0, bx1 = x1 + L, by0 = y1 + 1 - Math.floor(L / 2), by1 = y1 + L;
  const cx = (bx0 + bx1 + 1) / 2, rx = (bx1 - bx0 + 1) / 2, cy = (by0 + by1 + 1) / 2, ry = (by1 - by0 + 1) / 2;
  const rows: string[] = [];
  for (let y = 0; y < H + L; y++) {
    let r = '';
    for (let x = 0; x < W + L; x++) {
      const c = x < W && y < H ? out[y][x] : '.';
      if (c !== '.') { r += c; continue; }
      const inside = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
      r += inside && (x + y) % 2 === 0 ? SHADOW_SOFT_KEY : '.';
    }
    rows.push(r);
  }
  return S(rows, { ax: def.ax ?? Math.floor(W / 2), ay: def.ay ?? H - 1 });
}

/** The hand-drawn rows before the shading pass (tests check each face key is drawn in its body). */
export const VEG_RAW: Readonly<Record<string, readonly string[]>> = Object.fromEntries(Object.entries(V).map(([id, d]) => [id, d.frames[0]]));

for (const id of Object.keys(V)) V[id] = shadeVeg(id, V[id]);

export const VEGETATION_SPRITES: SpriteSheet = V;

const VARIANTS = new Map<string, number>();
for (const id of Object.keys(V)) { const kind = id.split('.')[1]; VARIANTS.set(kind, (VARIANTS.get(kind) ?? 0) + 1); }
/** How many drawings a plant kind has (veg.<kind>.0 to n-1): the close and mid tiers pick one by tile hash. */
export const vegVariants = (kind: string): number => VARIANTS.get(kind) ?? 1;
