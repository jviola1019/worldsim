/**
 * Round 11 Foundations: the rendering layer reads the simulation, it does not drive it. Rendering may take types from
 * the sim, the constant CHUNK, the pure looks pollutionLook and vegLook (a number in, a number out; sim/context) and hash3 (core/rng); any other sim value or any
 * random-number generator is a stateful dependency and fails here.
 *
 * This test checks imports only. It cannot see writes: a render-side write to sim state (such as sim.fx, which the
 * renderer advances in layers/fx.ts) passes it. Those are covered by review, not by this test.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RENDERING = join(__dirname, '..', '..', 'src', 'rendering');
const SIM_ALLOWED = new Set(['CHUNK', 'pollutionLook', 'vegLook']);
const RNG_ALLOWED = new Set(['hash3']);

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? tsFiles(p) : name.endsWith('.ts') ? [p] : [];
  });
}

interface Import { spec: string; typeOnly: boolean; names: string[] | null; raw: string }

/** Every import and re-export in a file: the module, whether the statement is type-only, and its value bindings (null for a side-effect import). */
function importsOf(src: string): Import[] {
  const out: Import[] = [];
  // (1) `import|export [type] <clause> from '<module>'`, (2) side-effect `import '<module>'`, (3) `import('<module>')`
  const re = /(?:import|export)\s+(type\s+)?([^;'"]*?)\s*from\s*'([^']+)'|import\s*'([^']+)'|import\(\s*'([^']+)'\s*\)/g;
  for (const m of src.matchAll(re)) {
    if (m[4] !== undefined || m[5] !== undefined) {
      out.push({ spec: m[4] ?? m[5], typeOnly: false, names: null, raw: m[0] });
      continue;
    }
    const clause = m[2];
    const brace = clause.match(/\{([^}]*)\}/);
    const elements = brace ? brace[1].split(',').map((s) => s.trim()).filter(Boolean) : [];
    const values = elements.filter((e) => !/^type\s/.test(e)).map((e) => e.split(/\s+as\s+/)[0]);
    // a default or namespace binding is never allowed; `import { type X }` is type-only
    const names = [...(brace ? [] : clause.trim() ? ['default'] : []), ...(clause.includes('*') ? ['*'] : []), ...values];
    const typeOnly = !!m[1] || (elements.length > 0 && values.length === 0);
    out.push({ spec: m[3], typeOnly, names, raw: m[0] });
  }
  return out;
}

/** Violations of the boundary in one file (empty when the file is clean). */
function violations(file: string): string[] {
  const src = readFileSync(file, 'utf8');
  const bad: string[] = [];
  for (const imp of importsOf(src)) {
    const sim = /^(\.\.\/)+sim(\/|$)/.test(imp.spec);
    const rng = /^(\.\.\/)+core\/rng$/.test(imp.spec);
    if (!sim && !rng) continue;
    if (imp.typeOnly) continue;
    if (imp.names === null) { bad.push(`${imp.raw.trim()} (side effect or dynamic import)`); continue; }
    if (imp.names.some((n) => (sim ? !SIM_ALLOWED.has(n) : !RNG_ALLOWED.has(n)))) bad.push(imp.raw.replace(/\s+/g, ' ').trim());
  }
  return bad;
}

describe('rendering boundary', () => {
  it('rendering never imports stateful sim APIs', () => {
    const files = tsFiles(RENDERING);
    expect(files.length).toBeGreaterThan(10);
    const found = files.flatMap((f) => violations(f).map((v) => `${relative(RENDERING, f)}: ${v}`));
    expect(found).toEqual([]);
  });
});
