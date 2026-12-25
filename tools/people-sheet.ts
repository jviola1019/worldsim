/**
 * Contact sheet of the people drawn from parts (art/people.ts), for review by eye.
 *   npx tsx tools/people-sheet.ts <out.png> [frames|ages|bodies]
 * frames: every frame of some looks; ages: a woman and a man in each building age, work and rank; bodies: ages of life, skin, hair, peoples.
 */
import { writeFileSync } from 'node:fs';
import { personDef, personId, OUTFITS, type Body, type Outfit, type Tool } from '../src/rendering/art/people';
import { rasterizeSprite } from '../src/rendering/art/raster';
import { hexToRgb, teamShades } from '../src/rendering/art/palette';
import { drawText } from './pixel-font';
import { encodePng } from './png';

const [out = 'tools/output/people.png', what = 'ages'] = process.argv.slice(2);
type Cell = { id: string; frame: number; team: string };
type Line = { label: string; cells: Cell[] };
const body = (o: Partial<Body>): Body => ({ sex: 'f', age: 'adult', skin: 0, hair: 1, style: 0, kin: 'human', ...o });
const TEAMS = ['#3a7bd5', '#d5443a', '#3fa34d', '#e0a526', '#8a4fc4'];
const cell = (b: Partial<Body>, o: Outfit, t: Tool = '', frame = 4, team = TEAMS[0]): Cell => ({ id: personId(body(b), o, t), frame, team });
const lines: Line[] = [];
if (what === 'frames') {
  const looks: [string, Partial<Body>, Outfit, Tool][] = [['gatherer', {}, '0', 'basket'], ['hunter', { sex: 'm', skin: 1, style: 1 }, '0', 'spear'], ['farmer', { sex: 'm' }, '3', 'hoe'], ['farmer', { style: 2, hair: 2 }, '3', 'hoe'], ['smith', { sex: 'm', skin: 2, hair: 0, style: 2 }, 'smith', 'hammer'], ['miner', { sex: 'm', skin: 1 }, 'miner', 'pick'], ['legion', { sex: 'm' }, 'legion', 'sword'], ['musket', { sex: 'm' }, 'musket', 'musket'], ['modern', { hair: 3 }, '6', 'bag'], ['future', { sex: 'm', skin: 1 }, '7', ''], ['robot', { sex: 'm', skin: 4 }, '7', 'hammer'], ['elder', { age: 'elder', sex: 'm' }, '1', ''], ['child', { age: 'child' }, '3', '']];
  for (const [label, b, o, t] of looks) lines.push({ label, cells: Array.from({ length: 11 }, (_, f) => cell(b, o, t, f)) });
} else if (what === 'bodies') {
  for (const sex of ['f', 'm'] as const) {
    lines.push({ label: sex === 'f' ? 'women' : 'men', cells: (['child', 'young', 'adult', 'elder'] as const).flatMap((age) => [0, 1, 2].map((s) => cell({ sex, age, style: s, hair: s + 1 }, '1'))) });
    lines.push({ label: 'skin, hair', cells: [0, 1, 2, 3].flatMap((skin) => [0, 2, 3].map((hair) => cell({ sex, skin, hair, style: (skin + hair) % 4 }, '6'))) });
  }
  for (const kin of ['sylvan', 'delver', 'grakk'] as const) lines.push({ label: kin, cells: (['f', 'm'] as const).flatMap((sex) => [cell({ kin, sex, hair: 3 }, '0', 'basket'), cell({ kin, sex, skin: 1, hair: 4, style: 2 }, '3', 'hoe'), cell({ kin, sex, skin: 2 }, 'warrior', 'spear'), cell({ kin, sex, age: 'child' }, '1'), cell({ kin, sex, age: 'elder' }, '1'), cell({ kin, sex }, 'ruler', 'staff')]) });
} else {
  const tools: Tool[][] = [['basket', 'spear'], ['basket', 'hoe'], ['', 'book'], ['basket', 'hoe'], ['', 'book'], ['bag', 'bag'], ['bag', ''], ['tablet', '']];
  lines.push({ label: 'ages', cells: tools.slice(0, 4).flatMap((t, o) => (['f', 'm'] as const).flatMap((sex, k) => [cell({ sex, skin: o % 3, hair: (o + k) % 5, style: (o + k * 2) % 4 }, String(o) as Outfit, t[k]), cell({ sex, age: 'young', skin: (o + 1) % 4, hair: (o + k + 2) % 5, style: (o + 1) % 4 }, String(o) as Outfit)])) });
  lines.push({ label: 'ages', cells: tools.slice(4).flatMap((t, o) => (['f', 'm'] as const).flatMap((sex, k) => [cell({ sex, skin: o % 3, hair: (o + k) % 5, style: (o + k * 2) % 4 }, String(o + 4) as Outfit, t[k]), cell({ sex, age: 'young', skin: (o + 1) % 4, hair: (o + k + 2) % 5, style: (o + 1) % 4 }, String(o + 4) as Outfit)])) });
  const kit: Partial<Record<Outfit, Tool>> = { ruler: 'staff', priest: 'staff', miner: 'pick', smith: 'hammer', builder: 'hammer', scholar: 'book', scientist: 'tablet', warrior: 'spear', legion: 'sword', musket: 'musket', soldier: 'rifle', guard: 'rifle', general: 'sword' };
  const rest = OUTFITS.filter((o) => !/^\d$/.test(o));
  for (let i = 0; i < rest.length; i += 7) lines.push({ label: rest.slice(i, i + 7).join(' '), cells: rest.slice(i, i + 7).flatMap((o, k) => (['f', 'm'] as const).map((sex) => cell({ sex, skin: k % 4, hair: k % 5, style: k % 4 }, o, kit[o] ?? '', 4, TEAMS[k % 5]))) });
}

const S = 6, CW = 15 * S, CH = 18 * S, LH = 18;
const cols = Math.max(...lines.map((l) => l.cells.length)), WPX = cols * CW + 12, HPX = lines.length * (CH + LH) + 8;
const px = new Uint8Array(WPX * HPX * 4);
const [gr, gg, gb] = hexToRgb('#8f9c5c');
for (let i = 0; i < px.length; i += 4) { px[i] = gr; px[i + 1] = gg; px[i + 2] = gb; px[i + 3] = 255; }
lines.forEach((l, n) => {
  const y0 = 4 + n * (CH + LH);
  drawText(px, WPX, HPX, l.label, 6, y0 + 2, 2, [250, 244, 228]);
  l.cells.forEach((c, k) => {
    const d = personDef(c.id)!, img = rasterizeSprite(d, teamShades(c.team));
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
      const i = (y * img.width + c.frame * d.w + x) * 4, a = img.data[i + 3] / 255;
      if (!a) continue;
      for (let q = 0; q < S * S; q++) { const o = ((y0 + LH + y * S + Math.floor(q / S)) * WPX + 6 + k * CW + x * S + (q % S)) * 4; for (let ch = 0; ch < 3; ch++) px[o + ch] = Math.round(px[o + ch] * (1 - a) + img.data[i + ch] * a); }
    }
  });
});
writeFileSync(out, encodePng(WPX, HPX, px));
console.log(out, WPX, HPX);
