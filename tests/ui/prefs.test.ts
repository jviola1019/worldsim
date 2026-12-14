/** Round 11 Foundations: the Show frame rate preference is a validated boolean, off by default. */
import { describe, it, expect } from 'vitest';
import { sanitizePrefs, DEFAULT_PREFS } from '../../src/ui/screens/SettingsScreen';

describe('showFps preference', () => {
  it('showFps defaults off and only accepts booleans', () => {
    expect(DEFAULT_PREFS.showFps).toBe(false);
    expect(sanitizePrefs({ showFps: 'yes' }).showFps).toBe(false);
    expect(sanitizePrefs({ showFps: true }).showFps).toBe(true);
  });
});

describe('renderer preference', () => {
  it('renderer defaults to auto and an unknown stored value loads as auto', () => {
    expect(DEFAULT_PREFS.renderer).toBe('auto');
    expect(sanitizePrefs({ renderer: 'vulkan' }).renderer).toBe('auto');
    expect(sanitizePrefs({ renderer: 'webgl' }).renderer).toBe('webgl');
    expect(sanitizePrefs({ renderer: 'canvas' }).renderer).toBe('canvas');
  });
});

describe('quality preference', () => {
  it('quality defaults to auto and sanitizes unknown values to auto', () => {
    expect(DEFAULT_PREFS.quality).toBe('auto');
    expect(sanitizePrefs({ quality: 'ultra' }).quality).toBe('auto');
    expect(sanitizePrefs({ quality: 42 }).quality).toBe('auto');
    expect(sanitizePrefs({ quality: 'low' }).quality).toBe('low');
    expect(sanitizePrefs({ quality: 'high' }).quality).toBe('high');
  });
});
