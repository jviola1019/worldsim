import { writeFileSync } from 'fs';
import { hexToRgb } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/palette.ts';
import { encodePng } from 'file:///C:/Users/jviol/Downloads/worldsim/tools/png.ts';
import { drawText, FONT_H, textWidth } from 'file:///C:/Users/jviol/Downloads/worldsim/tools/pixel-font.ts';
const RED: [number, number, number] = [255, 110, 110], WHITE: [number, number, number] = [240, 240, 240], GREEN: [number, number, number] = [150, 235, 150];
const cells: { hex: string; lines: [string, [number, number, number]][] }[] = [
  { hex: '#143864', lines: [['CURRENT', WHITE], ['143864', WHITE], ['DE 18.97 PASSES', GREEN]] },
  { hex: '#1c3490', lines: [['BLUE', WHITE], ['1C3490', WHITE], ['DE 15.02 PASSES', GREEN], ['MARGIN 0.02', WHITE]] },
  { hex: '#1d368d', lines: [['BLUE', WHITE], ['1D368D', WHITE], ['DE 15.39 PASSES', GREEN], ['HIGHEST BLUE', WHITE]] },
  { hex: '#247878', lines: [['TEAL GREY', WHITE], ['247878', WHITE], ['DE 15.34 PASSES', GREEN], ['287878 SAME', WHITE], ['DE 0.35 APART', WHITE]] },
  { hex: '#243478', lines: [['DEEP BLUE', WHITE], ['243478', WHITE], ['DE 17.45 PASSES', GREEN], ['DARKER L 0.31', WHITE]] },
  { hex: '#1d4f8c', lines: [['OLD', WHITE], ['1D4F8C', WHITE], ['DE 12.00 FAILS', RED], ['REFERENCE', WHITE]] },
  { hex: '#04fcfc', lines: [['NEON', WHITE], ['04FCFC', WHITE], ['DE 17.31 PASSES', GREEN], ['REJECTED', RED], ['NOT WATER', RED]] },
];
const S = 2, CW = 200, GAP = 10, HEAD = 40, SW = 170, TXT = 6 * S + 8;
const TXT_H = 6 * TXT + 20;
const W = cells.length * CW + (cells.length + 1) * GAP, H = HEAD + SW + TXT_H + GAP;
const px = new Uint8Array(W * H * 4);
const fill = (x0: number, y0: number, w: number, h: number, rgb: [number, number, number]) => {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const o = (y * W + x) * 4; px[o] = rgb[0]; px[o + 1] = rgb[1]; px[o + 2] = rgb[2]; px[o + 3] = 255; }
};
fill(0, 0, W, H, [28, 28, 32]);
drawText(px, W, H, 'OCEAN GATE FIX 5  DE = CIEDE2000 TO NEAREST NATION  PASS = DE 15 OR MORE', GAP, 14, S, WHITE);
cells.forEach((c, i) => {
  const x0 = GAP + i * (CW + GAP);
  const rgb = hexToRgb(c.hex) as [number, number, number];
  fill(x0, HEAD, CW, SW, rgb);
  if (c.hex === '#04fcfc') { fill(x0, HEAD, CW, 4, RED); fill(x0, HEAD + SW - 4, CW, 4, RED); }
  c.lines.forEach(([t, col], j) => {
    drawText(px, W, H, t, x0 + Math.floor((CW - textWidth(t) * S) / 2), HEAD + SW + 10 + j * TXT, S, col);
  });
});
writeFileSync('C:/Users/jviol/Downloads/worldsim/docs/images/art/style/palette/ocean-swatch-gate-fix5.png', encodePng(W, H, px));
console.log('written', W, H);
