import { useState } from 'preact/hooks';
import type { PowerSet } from '../../sim/types';

const STEPS = [
  { title: 'Welcome, watcher', text: 'This world runs on its own. Peoples forage, settle, invent, trade, worship and fight without you. Press play and watch.' },
  { title: 'Move around', text: 'Drag with one finger to move the map and pinch to zoom. On a computer, drag and use the mouse wheel.' },
  { title: 'Learn anything', text: 'Tap a settlement, nation, army or animal to inspect it. Every number you see comes from the simulation.' },
  { title: 'Shape the world', text: 'Open a category in the bottom bar and pick a power. Brushes paint with one finger; two fingers still move the map.' },
  { title: 'Follow the story', text: 'The history book records wars, inventions, revolutions and the measured reasons behind them. Save often — or branch a timeline to try another fate.' },
];

/** The steps for this world's start: Realistic begins empty (place the first people); Observer has no powers. */
export function tutorialSteps(set: PowerSet): { title: string; text: string }[] {
  if (set === 'none') return STEPS.filter((st) => st.title !== 'Shape the world');
  if (set === 'grounded')
    return STEPS.map((st) =>
      st.title === 'Welcome, watcher'
        ? { title: 'Welcome', text: 'This world starts empty: land, plants and wild animals. Open Peoples, pick Humans and tap dry land near water to place the first people. Then press play and watch them settle, invent and spread on their own.' }
        : st.title === 'Shape the world'
          ? { title: 'Place life', text: 'The bottom bar holds what you can place: people and real animals. Land tools and disasters belong to God mode.' }
          : st,
    );
  return STEPS;
}

export function Tutorial({ done, set }: { done: () => void; set: PowerSet }) {
  const [k, setK] = useState(0);
  const steps = tutorialSteps(set);
  const s = steps[k];
  return (
    <div class="tutorial" role="dialog" aria-modal="true" aria-labelledby="tut-title">
      <h2 id="tut-title">{s.title}</h2>
      <p>{s.text}</p>
      <div class="row" style={{ justifyContent: 'space-between' }}>
        <button class="btn small" onClick={done}>Skip</button>
        <span class="muted">{k + 1} / {steps.length}</span>
        <button class="btn small primary" onClick={() => (k + 1 < steps.length ? setK(k + 1) : done())}>
          {k + 1 < steps.length ? 'Next' : 'Start watching'}
        </button>
      </div>
    </div>
  );
}
