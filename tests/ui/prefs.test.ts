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
