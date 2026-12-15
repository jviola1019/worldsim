/**
 * A draw that throws must not stop the rest of the frame loop (HUD refresh, autosave): the error is swallowed,
 * the first one is reported (later ones would repeat it every frame), and the next frame tries to draw again.
 */
export function frameGuard(report: (err: unknown) => void): (draw: () => void) => void {
  let reported = false;
  return (draw) => {
    try {
      draw();
    } catch (err) {
      if (!reported) {
        reported = true;
        report(err);
      }
    }
  };
}
