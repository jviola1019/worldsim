import { useEffect, useState } from 'preact/hooks';
import type { Renderer } from '../../rendering/renderer';
import { FrameStats, formatFrameReadout } from '../../rendering/frameStats';

/**
 * Settings: Show frame rate. The fps is what the screen presents (rAF deltas, so it cannot exceed the refresh rate);
 * the draw p95 is the renderer's own frame() time. Refreshes once a second; not announced (it changes every second).
 */
export function FrameReadout({ renderer }: { renderer: { current: Renderer | null } }) {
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
      if (s) setText(formatFrameReadout(presented.fps(), s.p95()));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => {
      clearInterval(id);
      cancelAnimationFrame(raf);
    };
  }, [renderer]);
  return <div class="frame-readout" aria-live="off">{text}</div>;
}
