/**
 * New world (simple start, 2026-12-24): the picture of the world first, three starts, one time slider and one closed
 * "More options". Scenario worlds share the picture; they have goals instead of options. Every choice comes from
 * config/options.ts.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { defaultConfig, MAX_START_ERA, presetByKey, PRESETS, randomSeedString, WORLD_SIZES, type WorldConfig } from '../../config/laws';
import { DEFAULT_OPTIONS, OPTIONS, rollWorld, tidy, toConfig, visibleOptions, worldNameOf, type Options, type StartKey, type Step } from '../../config/options';
import { eraToTier } from '../../civilizations/buildingTypes';
import { handSpriteId } from '../../rendering/art/hand';
import { SCENARIOS, type Scenario } from '../../scenarios/scenarios';
import { ERA_NAMES } from '../../technology/techData';
import { MAP_SHAPES, mapShape, SHAPE_FAMILY_LABELS, type MapShape, type MapShapeFamily } from '../../world/mapShapes';
import { Walker } from '../shared';
import type { MadeMap } from '../worldFactory';
import { ConfirmEra } from './ConfirmEra';
import { loadPrefs } from './SettingsScreen';
import { useWorldMap, WorldPreview } from './WorldPreview';

type Start = (c: WorldConfig, made?: MadeMap) => void;

function StartPicture({ start }: { start: StartKey }) {
  if (start === 'god') return <Walker id={handSpriteId('open', loadPrefs().hand)} scale={2} frames={8} />;
  return <Walker id={start === 'realistic' ? 'p.fa213h.0.basket' : 'p.fa110h.scientist.tablet'} />;
}

/** Who walks along the time slider: dressed for the era it points at. */
const TOOL_OF_TIER = ['spear', 'hoe', 'bag', 'hoe', 'book', 'hammer', 'bag', 'tablet'];
const walkerOf = (era: number) => `p.ma321h.${eraToTier(era)}.${TOOL_OF_TIER[eraToTier(era)]}`;

const FAMILIES = Object.keys(SHAPE_FAMILY_LABELS) as MapShapeFamily[];

function Seg<T extends string | number>({ label, value, of, onPick }: { label: string; value: T; of: [T, string][]; onPick: (v: T) => void }) {
  const id = `opt-${label.toLowerCase()}`;
  return (
    <div class="opt">
      <span id={id}>{label}</span>
      <div class="steps" role="group" aria-labelledby={id}>
        {of.map(([v, name]) => <button key={v} aria-pressed={v === value} onClick={() => onPick(v)}>{name}</button>)}
      </div>
    </div>
  );
}

function Switch({ label, on, set }: { label: string; on: boolean; set: (on: boolean) => void }) {
  return (
    <label class="opt switch">
      {label}
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set((e.target as HTMLInputElement).checked)} />
    </label>
  );
}

function MoreOptions({ o, set }: { o: Options; set: (p: Partial<Options>) => void }) {
  const shown = visibleOptions(o);
  const size = WORLD_SIZES.find((s) => s.key === o.size)!;
  return (
    <details class="more" data-testid="more-options">
      <summary>More options <span>{size.label} · {mapShape(o.land).name}</span></summary>
      <Seg label="Size" value={o.size} of={WORLD_SIZES.map((s) => [s.key, s.label] as [Options['size'], string])} onPick={(v) => set({ size: v })} />
      {o.size === 'huge' && <p class="footnote">Best on a computer: a phone may get slow and warm.</p>}
      <div class="opt">
        <label for="wland">Land</label>
        <select id="wland" value={o.land} aria-describedby="land-line" onChange={(e) => set({ land: (e.target as HTMLSelectElement).value as MapShape })}>
          {FAMILIES.map((fam) => (
            <optgroup key={fam} label={SHAPE_FAMILY_LABELS[fam]}>
              {MAP_SHAPES.filter((s) => s.family === fam).map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      <p class="footnote" id="land-line">{mapShape(o.land).description}</p>
      {OPTIONS.filter((x) => shown.includes(x.key)).map((x) => (
        <Seg key={x.key} label={x.label} value={o[x.key]} of={x.steps.map((s, i) => [(i - 1) as Step, s] as [Step, string])} onPick={(v) => set({ [x.key]: v })} />
      ))}
      <Switch label="After a collapse" on={o.collapse} set={(collapse) => set({ collapse })} />
      {o.start === 'god' && <Switch label="Fantasy peoples" on={o.fantasy || o.alien} set={(fantasy) => set({ fantasy, alien: fantasy && o.alien })} />}
      {o.start === 'god' && <Switch label="Alien planet" on={o.alien} set={(alien) => set({ alien })} />}
      <div class="opt">
        <label for="wname">Name</label>
        <input id="wname" type="text" value={o.name} placeholder={worldNameOf(o.seed)} maxLength={40} onInput={(e) => set({ name: (e.target as HTMLInputElement).value })} />
      </div>
      <div class="opt">
        <label for="wseed">Seed</label>
        <input id="wseed" type="text" value={o.seed} maxLength={64} spellcheck={false} autocapitalize="off" aria-describedby="seed-line" onInput={(e) => set({ seed: (e.target as HTMLInputElement).value })} />
      </div>
      <p class="footnote" id="seed-line">The same seed and choices always make the same world.</p>
    </details>
  );
}

function EraSlider({ era, min, onEra }: { era: number; min: number; onEra: (e: number) => void }) {
  return (
    <section class="era-card">
      <div class="field-row"><label for="wera">Begin in</label><span class="era-now">{ERA_NAMES[era]}</span></div>
      <div class="era-lane" aria-hidden="true"><span style={{ left: `${((era - min) / (MAX_START_ERA - min)) * 100}%` }}><Walker id={walkerOf(era)} scale={2} /></span></div>
      <input id="wera" type="range" min={min} max={MAX_START_ERA} step={1} value={era} aria-valuetext={ERA_NAMES[era]} onInput={(e) => onEra(Number((e.target as HTMLInputElement).value))} />
      <div class="era-ends" aria-hidden="true"><span>{min > 1 ? ERA_NAMES[min] : 'First tribes'}</span><span>Atomic age</span></div>
    </section>
  );
}

export function NewWorldScreen({ back, start }: { back: () => void; start: Start }) {
  const [o, setO] = useState<Options>(() => ({ ...DEFAULT_OPTIONS, seed: randomSeedString() }));
  const [asking, setAsking] = useState(false);
  const createRef = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  useEffect(() => {
    // the era dialog closed without starting: focus goes back to "Create world"
    if (asking) asked.current = true;
    else if (asked.current) { asked.current = false; createRef.current?.focus(); }
  }, [asking]);
  const set = (p: Partial<Options>) => setO((was) => tidy({ ...was, ...p }));
  const cfg = toConfig(o);
  const { map, busy } = useWorldMap(cfg);
  const go = () => start(cfg, map);
  return (
    <main class="screen">
      <div class="page new-world">
        <div class="back-row"><button class="btn small" onClick={back}>Back</button><h1>New world</h1></div>
        <WorldPreview map={map} busy={busy} name={cfg.name} onRoll={() => setO(rollWorld)} />
        <div class="starts" role="group" aria-label="Choose a start" data-testid="starts">
          {PRESETS.map((s) => (
            <button key={s.key} class="start-card" aria-pressed={o.start === s.key} onClick={() => set({ start: s.key })}>
              <StartPicture start={s.key} />
              <strong>{s.name}</strong>
            </button>
          ))}
        </div>
        <p class="start-line" aria-live="polite">{presetByKey(o.start)!.description}</p>
        <EraSlider era={o.era} min={o.collapse ? 2 : 1} onEra={(era) => set({ era })} />
        <MoreOptions o={o} set={set} />
        <div class="sticky-actions"><button ref={createRef} class="btn primary" onClick={() => (o.era > 1 ? setAsking(true) : go())}>Create world</button></div>
      </div>
      {asking && <ConfirmEra era={o.era} onCancel={() => setAsking(false)} onConfirm={() => { asked.current = false; setAsking(false); go(); }} />}
    </main>
  );
}

/** What moves on a scenario's card. */
const SCENARIO_ART: Record<string, { id: string; frames?: number; scale?: number }> = {
  cradles: { id: 'p.fa321h.1.hoe' }, islands: { id: 'veh.galley', frames: 2 }, standoff: { id: 'p.ma110h.guard.rifle' },
  space_race: { id: 'veh.rocket', frames: 2 }, fantasy: { id: 'mon.dragon', frames: 2 },
};

export const scenarioConfig = (s: Scenario, seed: string): WorldConfig => {
  const c = defaultConfig();
  c.gen.seed = seed;
  c.name = worldNameOf(seed);
  s.apply(c);
  return c;
};

/** Five ready-made stories. No time slider and no options here: they could put the goals out of reach. */
export function ScenarioScreen({ back, start }: { back: () => void; start: Start }) {
  const [pick, setPick] = useState(SCENARIOS[0]);
  const [seed, setSeed] = useState(randomSeedString);
  const cfg = scenarioConfig(pick, seed);
  const { map, busy } = useWorldMap(cfg);
  return (
    <main class="screen">
      <div class="page new-world">
        <div class="back-row"><button class="btn small" onClick={back}>Back</button><h1>Scenario worlds</h1></div>
        <WorldPreview map={map} busy={busy} name={cfg.name} onRoll={() => setSeed(randomSeedString())} />
        <div class="scenarios" role="group" aria-label="Choose a scenario">
          {SCENARIOS.map((s) => {
            const art = SCENARIO_ART[s.key];
            return (
              <button key={s.key} class="scenario" aria-pressed={s === pick} onClick={() => setPick(s)}>
                <span class="scenario-art"><Walker id={art.id} frames={art.frames} scale={art.scale} /></span>
                <strong>{s.name}</strong>
                <span>{s.description}</span>
                <ul>{s.objectives.map((g) => <li key={g.id}>{g.label}</li>)}</ul>
              </button>
            );
          })}
        </div>
        <div class="sticky-actions"><button class="btn primary" onClick={() => start(cfg, map)}>Create world</button></div>
      </div>
    </main>
  );
}
