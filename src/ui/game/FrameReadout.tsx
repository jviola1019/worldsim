import { useEffect, useState } from 'preact/hooks';
import type { Renderer } from '../../rendering/renderer';
import { FrameStats, formatFrameReadout } from '../../rendering/frameStats';
import type { QualityPref } from '../../rendering/quality';

/**
 * Settings: Show frame rate. The fps is what the screen presents (rAF deltas, so it cannot exceed the refresh rate);
 * the draw p50 and p95 are the renderer's own frame() times, the renderer names what draws, and the graphics quality is shown as text (Low, or Low (auto)).
 * Refreshes once a second; not announced (it changes every second).
 */
export function FrameReadout({ renderer, mode }: { renderer: { current: Renderer | null }; mode: QualityPref }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const presented = new FrameStats();
    let last = -1;
    let raf = 0;
    const onFrame = (t: number) => {
      if (last >= 0) presented.push(t - last);
      last = t;
      raf = requestAnimationFrame(onFrame);
    };
    raf = requestAnimationFrame(onFrame);
    const tick = () => {
      const s = renderer.current?.stats;
      const q = renderer.current?.quality;
      if (s) setText(`${formatFrameReadout(presented.fps(), s.p50(), s.p95(), renderer.current?.backend ?? 'canvas')} · quality ${q === 'low' ? 'Low' : 'High'}${mode === 'auto' ? ' (auto)' : ''}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      cancelAnimationFrame(raf);
    };
  }, [renderer, mode]);
  return <div class="frame-readout" aria-live="off">{text}</div>;
}
