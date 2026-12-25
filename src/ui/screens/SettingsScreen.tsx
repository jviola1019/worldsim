import { useState } from 'preact/hooks';
import { currentDevice, setDeviceName, DEVICE_NAME_MAX } from '../../persistence/device';
import { QUALITY_PREFS, type QualityPref } from '../../rendering/quality';
import { HAND_COLOURS, handSpriteId, type HandColour } from '../../rendering/art/hand';
import { Sprite } from '../shared';
import { RENDERER_PREFS, type RendererPref } from '../../rendering/gl/pick';

export interface Prefs {
  sound: boolean;
  labels: boolean;
  autosaveMinutes: number;
  tutorialSeen: boolean;
  newspaper: boolean;
  /** Reduce motion: no UI transitions, map ambience frozen (also follows the OS setting). */
  reduceMotion: boolean;
  /** Show the frame-rate readout (fps and p95 frame time) under the top bar. */
  showFps: boolean;
  /** Graphics quality: Auto follows the frame budget (quality.ts), High and Low are forced. */
  quality: QualityPref;
  /** Renderer backend: Auto uses WebGL on real GPUs (rendering/gl/pick.ts), WebGL and Canvas force one. */
  renderer: RendererPref;
  /** The colour of the god hand. */
  hand: HandColour;
}

const KEY = 'epoch-prefs';
const HAND_NAMES: Record<HandColour, string> = { gold: 'Gold', white: 'White', sky: 'Sky blue', violet: 'Violet', mint: 'Mint' };

export const DEFAULT_PREFS: Readonly<Prefs> = { sound: true, labels: true, autosaveMinutes: 3, tutorialSeen: false, newspaper: true, reduceMotion: false, showFps: false, quality: 'auto', renderer: 'auto', hand: 'gold' };
export const AUTOSAVE_CHOICES = [0, 1, 3, 10] as const;

/**
 * Stored preferences are untrusted (another script on the origin, an extension or a hand edit
 * can change them): keep only known keys of the right type, so a bad value can neither crash
 * the game nor add unexpected properties.
 */
export function sanitizePrefs(raw: unknown): Prefs {
  const p: Prefs = { ...DEFAULT_PREFS };
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return p;
  const r = raw as Record<string, unknown>;
  for (const k of ['sound', 'labels', 'tutorialSeen', 'newspaper', 'reduceMotion', 'showFps'] as const) {
    if (Object.prototype.hasOwnProperty.call(r, k) && typeof r[k] === 'boolean') p[k] = r[k] as boolean;
  }
  const q = r.quality;
  if ((QUALITY_PREFS as readonly unknown[]).includes(q)) p.quality = q as QualityPref;
  const rd = r.renderer;
  if ((RENDERER_PREFS as readonly unknown[]).includes(rd)) p.renderer = rd as RendererPref;
  if ((HAND_COLOURS as readonly unknown[]).includes(r.hand)) p.hand = r.hand as HandColour;
  const m = r.autosaveMinutes;
  if (Object.prototype.hasOwnProperty.call(r, 'autosaveMinutes') && (AUTOSAVE_CHOICES as readonly unknown[]).includes(m)) p.autosaveMinutes = m as number;
  return p;
}

export function loadPrefs(): Prefs {
  try {
    const text = localStorage.getItem(KEY);
    return sanitizePrefs(text && text.length <= 4096 ? JSON.parse(text) : null);
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(p: Prefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: preferences last for this session only */
  }
}

export function SettingsScreen({ back, prefs, setPrefs }: { back: () => void; prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const update = (patch: Partial<Prefs>) => {
    const p = { ...prefs, ...patch };
    setPrefs(p);
    savePrefs(p);
  };
  return (
    <main class="screen">
      <div class="page">
        <div class="back-row">
          <button class="btn small" onClick={back}>Back</button>
          <h1>Settings</h1>
        </div>
        <section class="fieldset">
          <label class="toggle">
            Sound effects
            <input type="checkbox" checked={prefs.sound} onChange={(e) => update({ sound: (e.target as HTMLInputElement).checked })} />
          </label>
          <div class="field">
            <span id="hand-colour">Your hand</span>
            <div class="hand-colours" role="group" aria-labelledby="hand-colour">
              {HAND_COLOURS.map((c) => (
                <button key={c} aria-pressed={prefs.hand === c} aria-label={HAND_NAMES[c]} onClick={() => update({ hand: c })}>
                  <Sprite id={handSpriteId('open', c)} scale={2} />
                </button>
              ))}
            </div>
          </div>
          <label class="toggle">
            Settlement & nation names on the map
            <input type="checkbox" checked={prefs.labels} onChange={(e) => update({ labels: (e.target as HTMLInputElement).checked })} />
          </label>
          <label class="toggle">
            Reduce motion
            <input type="checkbox" checked={prefs.reduceMotion} onChange={(e) => update({ reduceMotion: (e.target as HTMLInputElement).checked })} />
          </label>
          <label class="toggle">
            Show frame rate
            <input type="checkbox" checked={prefs.showFps} onChange={(e) => update({ showFps: (e.target as HTMLInputElement).checked })} />
          </label>
          <div class="field">
            <label for="graphics-quality">Graphics quality</label>
            <select id="graphics-quality" value={prefs.quality} onChange={(e) => update({ quality: (e.target as HTMLSelectElement).value as QualityPref })}>
              <option value="auto">Auto</option>
              <option value="high">High</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div class="field">
            <label for="graphics-renderer">Renderer</label>
            <select id="graphics-renderer" value={prefs.renderer} onChange={(e) => update({ renderer: (e.target as HTMLSelectElement).value as RendererPref })}>
              <option value="auto">Auto</option>
              <option value="webgl">WebGL</option>
              <option value="canvas">Canvas</option>
            </select>
          </div>
          <label class="toggle">
            Headlines for major events
            <input type="checkbox" checked={prefs.newspaper} onChange={(e) => update({ newspaper: (e.target as HTMLInputElement).checked })} />
          </label>
          <div class="field">
            <label>Autosave every</label>
            <div class="seg">
              {AUTOSAVE_CHOICES.map((m) => (
                <button key={m} aria-pressed={prefs.autosaveMinutes === m} onClick={() => update({ autosaveMinutes: m })}>
                  {m === 0 ? 'Off' : `${m} min`}
                </button>
              ))}
            </div>
          </div>
          <button class="btn small" onClick={() => update({ tutorialSeen: false })}>Show the introduction again</button>
        </section>
        <DeviceName />
        <p class="footnote">EPOCH stores worlds in this browser only. Each save notes the device it was made on. Use “Export” in the game menu to move a world to another device.</p>
      </div>
    </main>
  );
}

/** Round 9: this device's name, shown on every save made here (the device id itself stays private). */
function DeviceName() {
  const [name, setName] = useState(currentDevice().name);
  return (
    <section class="fieldset">
      <div class="field">
        <label for="device-name">This device's name on saves</label>
        <input id="device-name" class="text" type="text" maxLength={DEVICE_NAME_MAX} value={name} onChange={(e) => setName(setDeviceName((e.target as HTMLInputElement).value).name)} />
      </div>
    </section>
  );
}
