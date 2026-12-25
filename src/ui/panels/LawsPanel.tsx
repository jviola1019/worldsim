import { godMode } from '../../powers/powerSet';
import { useState } from 'preact/hooks';
import type { Simulation } from '../../sim/simulation';
import { LAWS } from '../../config/laws';
import type { WorldLaws } from '../../sim/types';
import { Icon } from '../shared';

export function LawsPanel({ sim, close }: { sim: Simulation; close: () => void }) {
  const [, force] = useState(0);
  const laws = sim.w.laws;
  const set = (patch: Partial<WorldLaws>) => {
    Object.assign(laws, patch);
    force((x) => x + 1);
  };
  const switches = (Object.keys(LAWS) as (keyof WorldLaws)[]).filter((k) => typeof laws[k] === 'boolean' && !(k === 'horrors' && !godMode(sim.w.meta.settings)));
  return (
    <aside class="sheet" aria-label="World laws">
      <div class="sheet-head">
        <Icon id="ico.cat_laws" size={28} />
        <h2>World laws</h2>
        <button class="icon-btn" aria-label="Close" onClick={close}><Icon id="ico.close" size={24} /></button>
      </div>
      <div class="sheet-body" tabIndex={0}>
        <section class="fieldset laws">
          {switches.map((k) => (
            <label class="opt switch" key={k}>
              <span id={`law-${k}`}>{LAWS[k].label}</span>
              <input type="checkbox" role="switch" checked={laws[k] as boolean} aria-labelledby={`law-${k}`} aria-describedby={`line-${k}`} onChange={() => set({ [k]: !laws[k] })} />
              <small id={`line-${k}`}>{LAWS[k].line}</small>
            </label>
          ))}
          <div class="field">
            <label for="law-research">{LAWS.researchSpeed.label}: {laws.researchSpeed.toFixed(2)}×</label>
            <input id="law-research" type="range" min={0.1} max={5} step={0.05} value={laws.researchSpeed} aria-describedby="line-research" onInput={(e) => set({ researchSpeed: Number((e.target as HTMLInputElement).value) })} />
            <small id="line-research">{LAWS.researchSpeed.line}</small>
          </div>
          <div class="field">
            <label for="law-popcap">{LAWS.populationCap.label}: {laws.populationCap ? laws.populationCap.toLocaleString('en-US') : 'no limit'}</label>
            <input id="law-popcap" type="range" min={0} max={10} step={1} value={laws.populationCap ? Math.log10(laws.populationCap) : 0} aria-valuetext={laws.populationCap ? laws.populationCap.toLocaleString('en-US') : 'no limit'} aria-describedby="line-popcap" onInput={(e) => { const v = Number((e.target as HTMLInputElement).value); set({ populationCap: v === 0 ? 0 : 10 ** v }); }} />
            <small id="line-popcap">{LAWS.populationCap.line}</small>
          </div>
        </section>
      </div>
    </aside>
  );
}
