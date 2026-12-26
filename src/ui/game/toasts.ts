/** Messages over the map: one at a time, and a message that comes again while it is showing only stays longer. */
import { readingMs } from '../../history/newsStrip';

export interface Toast { id: number; text: string; warn: boolean; until: number }

/** The least time a message stays; a long one stays as long as it takes to read. */
export const TOAST_MS = 3200;
export const toastMs = (text: string): number => readingMs(text, TOAST_MS);

export function pushToast(shown: readonly Toast[], text: string, warn: boolean, now: number): Toast[] {
  const same = shown.find((t) => t.text === text && t.warn === warn);
  return [{ id: same?.id ?? (shown[0]?.id ?? 0) + 1, text, warn, until: now + toastMs(text) }];
}
