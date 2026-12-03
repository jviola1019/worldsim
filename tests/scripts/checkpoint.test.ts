// Round 10 addendum: long scripts checkpoint every 100 years so a container restart cannot lose a run.
import { describe, it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeSim } from '../helpers';
import { saveCheckpoint, loadCheckpoint, checkpointPath } from '../../scripts/lib/checkpoint';

describe('checkpoint', () => {
  it('resumes the identical history', () => {
    const a = makeSim('ck-1', 64);
    a.runYears(30);
    const b = makeSim('ck-1', 64);
    b.runYears(15);
    const path = join(mkdtempSync(join(tmpdir(), 'ck-')), 'world.bin');
    saveCheckpoint(path, b, { lines: ['x'], n: 3 });
    const back = loadCheckpoint<{ lines: string[]; n: number }>(path);
    expect(back).not.toBeNull();
    expect(back!.extra).toEqual({ lines: ['x'], n: 3 });
    back!.sim.runYears(15);
    expect(back!.sim.digest()).toBe(a.digest());
  });

  it('returns null when there is no checkpoint', () => {
    expect(loadCheckpoint(join(tmpdir(), 'no-such-checkpoint.bin'))).toBeNull();
  });

  it('names a checkpoint from the kind and its parts, and the run length is one of them', () => {
    expect(checkpointPath('/d', 'calibrate', ['7', 'slow', '1600y'])).toBe('/d/calibrate-7-slow-1600y.bin');
    expect(checkpointPath('/d', 'calibrate', ['7', 'slow', '1600y'])).not.toBe(checkpointPath('/d', 'calibrate', ['7', 'slow', '1200y']));
  });

  it('is injective: a dash or a slash inside a part cannot fake another run', () => {
    // joined with a bare '-', ['a-b', 'c'] and ['a', 'b-c'] both gave 'a-b-c'; a slash in an argv seed broke the path
    expect(checkpointPath('/d', 'calibrate', ['a-b', 'c'])).not.toBe(checkpointPath('/d', 'calibrate', ['a', 'b-c']));
    const p = checkpointPath('/d', 'calibrate', ['x/y', 'slow']);
    expect(p.startsWith('/d/')).toBe(true);
    expect(p.slice(3).includes('/')).toBe(false);
    expect(checkpointPath('/d', 'calibrate', [1, 2])).not.toBe(checkpointPath('/d', 'calibrate', ['1', '2', '']));
  });

  it('keeps Windows-invalid and shell-special characters out of the file name', () => {
    // encodeURIComponent leaves * ! ' ( ) as they are; * is not a legal Windows file name character
    const p = checkpointPath('/d', 'calibrate', ['a*b!c\'d(e)f', 'g']);
    expect(/[*!'()]/.test(p.slice(3))).toBe(false);
    expect(checkpointPath('/d', 'calibrate', ['a*b'])).not.toBe(checkpointPath('/d', 'calibrate', ['a%2Ab']));
  });

  it('a 200-year checkpoint is not loaded by a 300-year run of the same script', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ck-'));
    const sim = makeSim('ck-2', 64);
    sim.runYears(5);
    saveCheckpoint(checkpointPath(dir, 'events', ['events-1', 96, 10, '200y']), sim, { y: 100 });
    expect(loadCheckpoint(checkpointPath(dir, 'events', ['events-1', 96, 10, '200y']))).not.toBeNull();
    expect(loadCheckpoint(checkpointPath(dir, 'events', ['events-1', 96, 10, '300y']))).toBeNull();
  });
});
