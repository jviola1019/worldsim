/** Round 11 WebGL: the renderer preference and the pure backend picker (no WebGL in node). */
import { describe, it, expect } from 'vitest';
import { RENDERER_PREFS, isSoftwareRenderer, pickBackend } from '../../src/rendering/gl/pick';

const HW = { webgl2: true, rendererName: 'ANGLE (NVIDIA, GeForce RTX 3060 Direct3D11)' };
const SWIFT = { webgl2: true, rendererName: 'Google SwiftShader' };
const LLVM = { webgl2: true, rendererName: 'llvmpipe (LLVM 15.0.7, 256 bits)' };
const NO_GL = { webgl2: false, rendererName: null };

describe('renderer preference', () => {
  it('offers Auto, WebGL and Canvas', () => {
    expect([...RENDERER_PREFS]).toEqual(['auto', 'webgl', 'canvas']);
  });
});

describe('isSoftwareRenderer', () => {
  it('flags SwiftShader and llvmpipe, case-insensitively, and not hardware', () => {
    expect(isSoftwareRenderer('Google SwiftShader')).toBe(true);
    expect(isSoftwareRenderer('llvmpipe (LLVM 15)')).toBe(true);
    expect(isSoftwareRenderer('SWIFTSHADER')).toBe(true);
    expect(isSoftwareRenderer(HW.rendererName)).toBe(false);
    expect(isSoftwareRenderer(null)).toBe(false);
  });
});

describe('pickBackend', () => {
  it('auto uses WebGL on hardware with WebGL2', () => {
    expect(pickBackend('auto', HW)).toBe('webgl');
  });
  it('auto falls back to Canvas on software renderers', () => {
    expect(pickBackend('auto', SWIFT)).toBe('canvas');
    expect(pickBackend('auto', LLVM)).toBe('canvas');
  });
  it('auto falls back to Canvas without WebGL2', () => {
    expect(pickBackend('auto', NO_GL)).toBe('canvas');
  });
  it('webgl without WebGL2 falls back to Canvas', () => {
    expect(pickBackend('webgl', NO_GL)).toBe('canvas');
  });
  it('webgl on a software renderer is honoured (the user asked for it)', () => {
    expect(pickBackend('webgl', SWIFT)).toBe('webgl');
  });
  it('canvas is always Canvas', () => {
    expect(pickBackend('canvas', HW)).toBe('canvas');
  });
});
