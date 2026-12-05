import { useEffect, useState } from 'preact/hooks';
import type { Renderer } from '../../rendering/renderer';

/** Settings: Show frame rate. Refreshes once a second; not announced to screen readers (it changes every second). */
export function FrameReadout({ renderer }: { renderer: { current: Renderer | null } }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const tick = () => {
      const s = renderer.current?.stats;
      if (s) setText(`${s.fps().toFixed(1)} fps · p95 ${s.p95().toFixed(1)} ms`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [renderer]);
  return <div class="frame-readout" aria-live="off">{text}</div>;
}
