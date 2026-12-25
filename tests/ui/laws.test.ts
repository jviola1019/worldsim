/** World laws: every law says in one short line what it does, and no control changes the shared balance numbers. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { defaultLaws, LAWS } from '../../src/config/laws';

describe('world laws', () => {
  it('every law has a name and one line of at most 70 letters', () => {
    expect(Object.keys(LAWS).sort()).toEqual(Object.keys(defaultLaws()).sort());
    for (const [k, l] of Object.entries(LAWS)) {
      expect(l.label.length, k).toBeGreaterThan(2);
      expect(l.line.length, `${k}: ${l.line}`).toBeLessThanOrEqual(70);
      expect(l.line, k).toMatch(/^[A-Z].*\.$/);
    }
    expect(new Set(Object.values(LAWS).map((l) => l.label)).size).toBe(Object.keys(LAWS).length);
  });

  it('nothing in the UI writes to BALANCE: same seed and choices, same world, whatever was opened before', () => {
    const files = readdirSync('src/ui', { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(20);
    for (const f of files) expect(readFileSync(join('src/ui', f), 'utf8'), f).not.toMatch(/BALANCE(\s+as\s+\w+\))?\s*(\.\w+|\[[^\]]+\])\s*[-+*/]?=[^=]/);
  });
});
