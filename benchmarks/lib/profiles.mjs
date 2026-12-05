// Emulated device profiles for the round-11 benchmarks. Emulation on this machine, not a physical phone:
// label phone results "emulated (412×823, ×4 CPU)".
export const desktop = { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 };
export const phone = { viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, hasTouch: true, isMobile: true, cpuSlowdown: 4 };
