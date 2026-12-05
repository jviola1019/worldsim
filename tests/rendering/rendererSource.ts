/** The draw code of the renderer: renderer.ts and its layers (src/rendering/layers/), for source-level checks. */
import { readFileSync, readdirSync } from 'fs';
import { join } from 'node:path/posix';

export function rendererSource(): string {
  const layers = readdirSync('src/rendering/layers').filter((f) => f.endsWith('.ts')).sort();
  return [readFileSync('src/rendering/renderer.ts', 'utf8'), ...layers.map((f) => readFileSync(join('src/rendering/layers', f), 'utf8'))].join('\n');
}
