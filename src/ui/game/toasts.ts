/** Messages over the map: one at a time, and a message that comes again while it is showing only stays longer. */
export interface Toast { id: number; text: string; warn: boolean; until: number }

export const TOAST_MS = 3200;

export function pushToast(shown: readonly Toast[], text: string, warn: boolean, now: number): Toast[] {
  const same = shown.find((t) => t.text === text && t.warn === warn);
  return [{ id: same?.id ?? (shown[0]?.id ?? 0) + 1, text, warn, until: now + TOAST_MS }];
}
