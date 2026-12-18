/** Trees, bushes, cacti and crops (veg.*) */
import { S, type SpriteDef, type SpriteSheet } from './types';
import { bodyHeight } from './cast';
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
  '..ihg..',
  '..ihg..',
  '.iihKg.',
  '..ihg..',
  '.iihKg.',
  'iihhKKg',
  '.iihKg.',
  'iihhKKg',
  'gghhKgg',
  '...c...',
  '...b...',
]);
V['veg.pine.1'] = S([
  '...h...',
  '..ihg..',
  '.iihKg.',
  '..ihg..',
  '.iihKg.',
  'iihhKKg',
  '.ihhKg.',
  'iihhKKg',
  'gghKKgg',
  '...c...',
  '...b...',
]);
V['veg.pine.2'] = S([
  '..h..',
  '.ihg.',
  '.ihg.',
  'iihKg',
  '.ihg.',
  'iihKg',
  'ihhKg',
  'ghKgg',
  '..c..',
  '..b..',
]);
// snow rests on the lit upper-left of each tier
V['veg.snowpine.0'] = S([
  '...7...',
  '..76g..',
  '..ihg..',
  '.6ihKg.',
  '..76g..',
  '.iihKg.',
  '6ihhKKg',
  '.76hKg.',
  'iihhKKg',
  '6ghhKgg',
  '...c...',
  '...b...',
]);
V['veg.snowpine.1'] = S([
  '..7..',
  '.76g.',
  '.ihg.',
  '6ihKg',
  '.76g.',
  'iihKg',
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
  '..hiih..',
  '.hjkjih.',
  '.ijjiihg',
  'hjihhggh',
  'jkjigijh',
  'ijiihjih',
  'hiihgiig',
  'ghhgghhg',
  '.g.cb.g.',
  '...cb...',
  '..ccbb..',
  '.cc..bb.',
]);
V['veg.jungle.1'] = S([
  '.hih.hh.',
  'hjkihjih',
  'ijjihiig',
  'hiihgghg',
  'gghjkihg',
  'hjiijiih',
  'ijihhihg',
  'ghhgghgg',
  '...cb...',
  '..ccbb..',
  '.c....b.',
]);
V['veg.jungle.2'] = S([
  '...hih..',
  '..hjkih.',
  '.hjjiihg',
  'hjihhihg',
  'jkigghhh',
  'ijiihjig',
  'hiihhiig',
  'ghgghhgg',
  '..gcbg..',
  '...cb...',
  '..cc.bb.',
]);
V['veg.mangrove.0'] = S([
  '..hhhh..',
  '.hiiiKh.',
  'hijiiKKg',
  'hiiiKKgg',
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
  '..dC..',
  '.CYdC.',
  'dYCcYd',
  '.cCdc.',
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
  'c...b..',
  '.c.b..b',
  '.cbc.b.',
  '..cbb..',
  'b.cb...',
  '.bcb...',
  '..cb...',
  '..cb...',
  '..cb...',
  '.bcbb..',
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
  'YX.YX',
  'XXXYX',
  'XXXiX',
  'iXiXi',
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
  '..P..',
  'Q.P..',
  'QPP.Q',
  '.PpPp',
  '..Pp.',
  '..Pp.',
]);
V['veg.alien.2'] = S([
  'G...G..',
  'Q..QH.Q',
  'P.QP.QP',
  'PQPp.Pp',
  '.PpPQp.',
  '.PpPPp.',
  '..ppPp.',
  '..pPP..',
]);
V['veg.corrupt.0'] = S([
  'r.p..p.',
  '.pPp.p.',
  '..pPp.r',
  'p..Pp1.',
  '.p.P1..',
  '..pP1..',
  '...P1..',
  '..pP1..',
  '..P1...',
  '..P1p..',
  '.pPPPp.',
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
  'veg.birch.0': [['j', 'k', 'i'], ['6', '7', '5']],
  'veg.pine.0': [['i', 'j', 'h'], ['c', 'd', 'b']],
  'veg.pine.1': [['i', 'j', 'h'], ['c', 'd', 'b']],
  'veg.pine.2': [['i', 'j', 'h'], ['c', 'd', 'b']],
  'veg.snowpine.0': [['i', 'j', 'h'], ['6', '7', '5'], ['c', 'd', 'b']],
  'veg.snowpine.1': [['i', 'j', 'h'], ['6', '7', '5'], ['c', 'd', 'b']],
  'veg.palm.0': [['j', 'k', 'i'], ['c', 'd', 'b'], ['d', 'e', 'c']],
  'veg.palm.1': [['j', 'k', 'i'], ['d', 'e', 'c'], ['c', 'd', 'b']],
  'veg.jungle.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.jungle.1': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.jungle.2': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.mangrove.0': [['i', 'j', 'h'], ['c', 'd', 'b']],
  'veg.acacia.0': [['j', 'k', 'i'], ['c', 'd', 'b']],
  'veg.shrub_dry.0': [['Y', 'ʄ', 'X'], ['c', 'd', 'b'], ['d', 'e', 'c']],
  'veg.cactus.0': [['j', 'k', 'i']],
  'veg.cactus.1': [['j', 'k', 'i']],
  'veg.deadtree.0': [['c', 'd', 'b']],
  'veg.bush.0': [['j', 'k', 'i']],
  'veg.bush.1': [['j', 'k', 'i']],
  'veg.reeds.0': [['X', 'Y', 'ʂ'], ['c', 'd', 'b']],
  'veg.flowers.0': [['j', 'k', 'i']],
  'veg.stump.0': [['d', 'e', 'c'], ['c', 'd', 'b']],
  'veg.alien.0': [['Q', 'Ж', 'P'], ['P', 'Q', 'p']],
  'veg.alien.1': [['Q', 'Ж', 'P'], ['P', 'Q', 'p']],
  'veg.alien.2': [['Q', 'Ж', 'P'], ['P', 'Q', 'p']],
  'veg.corrupt.0': [['P', 'Q', 'p']],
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

for (const id of Object.keys(V)) V[id] = shadeVeg(id, V[id]);

export const VEGETATION_SPRITES: SpriteSheet = V;
