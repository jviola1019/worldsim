import { useState } from 'preact/hooks';
import { CATEGORIES, POWERS, POWER_BY_ID, type PowerCategory } from '../../powers/powers';
import { Icon } from '../shared';
import type { WorldSettings } from '../../sim/types';
import { powerAllowed, powerSetOf } from '../../powers/powerSet';
import type { PersonChoice } from '../../population/bands';
import { PICKER, nextSpoken, showsPersonPicker } from './founders';

export function Dock({ settings, noPeople = false, tool, setTool, brushSize, setBrushSize, openLaws, canUndo, onUndo, one, band, onPerson }: { settings: WorldSettings; noPeople?: boolean; tool: string; setTool: (t: string) => void; brushSize: number; setBrushSize: (n: number) => void; openLaws: () => void; canUndo: boolean; onUndo: () => void; one: PersonChoice; band: boolean; onPerson: (c: Partial<PersonChoice> | 'band') => void }) {
  const [cat, setCat] = useState<PowerCategory | null>(null);
  const active = POWER_BY_ID[tool];
  // round 10: only the powers this world allows (Realistic: grounded; god mode: all)
  const allowed = POWERS.filter((p) => powerAllowed(settings, p));
  const tools = cat ? allowed.filter((p) => p.cat === cat) : [];
  const grounded = powerSetOf(settings) === 'grounded';
  const cats = CATEGORIES.filter((c) => (c.id === 'laws' ? !grounded : allowed.some((p) => p.cat === c.id)));
  return (
    <div class="dock">
      {grounded && !cat && (
        <div class="realism-note" role="note">
          {noPeople ? 'No people yet: pick Humans in the Peoples tools and tap dry land near water to place a person.' : 'Realistic: drop in people and animals. Nature does the rest.'}
        </div>
      )}
      {active && (
        <div class="active-tool" role="status">
          <Icon id={active.icon} size={20} />
          {active.label}
          <button aria-label="Stop using this power" onClick={() => setTool('inspect')}>
            <Icon id="ico.close" size={16} />
          </button>
        </div>
      )}
      {showsPersonPicker(tool) && (
        <div class="tool-row founder-picker" role="group" aria-label="Who to place">
          <div class="founder-group" role="radiogroup" aria-labelledby="founder-sex-head">
            <span id="founder-sex-head" class="founder-head">Sex</span>
            {PICKER.sex.map((o) => (
              <label key={o.label} class="founder-opt">
                <input type="radio" name="founder-sex" checked={!band && one.female === o.female} onChange={() => onPerson({ female: o.female })} />
                {o.label}
              </label>
            ))}
          </div>
          <div class="founder-group" role="radiogroup" aria-labelledby="founder-age-head">
            <span id="founder-age-head" class="founder-head">Age</span>
            {PICKER.age.map((o) => (
              <label key={o.age} class="founder-opt">
                <input type="radio" name="founder-age" checked={!band && one.age === o.age} onChange={() => onPerson({ age: o.age })} />
                {o.label}
              </label>
            ))}
          </div>
          <button class="founder-band" aria-pressed={band} onClick={() => onPerson(band ? {} : 'band')}>{PICKER.band}</button>
          <div class="sr-only" aria-live="polite">{nextSpoken(band ? 'band' : one)}</div>
        </div>
      )}
      {cat && (
        <div class="tool-row" role="toolbar" aria-label={CATEGORIES.find((c) => c.id === cat)?.label}>
          <button class="tool" aria-pressed={tool === 'inspect'} onClick={() => setTool('inspect')} title="Inspect: tap anything to learn about it">
            <Icon id="ico.inspect" size={32} />
            <span>Inspect</span>
          </button>
          {tools.map((p) => (
            <button key={p.id} class={'tool' + (p.destructive ? ' destructive' : '')} aria-pressed={tool === p.id} onClick={() => setTool(tool === p.id ? 'inspect' : p.id)} title={p.desc}>
              <Icon id={p.icon} size={32} />
              <span>{p.label}</span>
            </button>
          ))}
          {active?.kind === 'brush' && (
            <label class="brush-row">
              <Icon id="ico.brush_size" size={22} />
              <input type="range" min={0} max={8} step={1} value={brushSize} aria-label="Brush size" onInput={(e) => setBrushSize(Number((e.target as HTMLInputElement).value))} />
            </label>
          )}
          {cat === 'terrain' && (
            <button class="tool" onClick={onUndo} disabled={!canUndo} title="Undo the last terrain edit" style={{ opacity: canUndo ? 1 : 0.4 }}>
              <Icon id="ico.undo" size={32} />
              <span>Undo</span>
            </button>
          )}
        </div>
      )}
      <nav class="cat-row" aria-label="Power categories">
        {cats.map((c) => (
          <button
            key={c.id}
            class="cat"
            aria-pressed={cat === c.id}
            aria-label={c.label}
            title={c.label}
            onClick={() => {
              if (c.id === 'laws') {
                openLaws();
                return;
              }
              setCat(cat === c.id ? null : c.id);
            }}
          >
            <Icon id={c.icon} size={30} />
          </button>
        ))}
      </nav>
    </div>
  );
}
