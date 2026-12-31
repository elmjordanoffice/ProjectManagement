import { directedRuns } from '../render';

/**
 * Words in pieces that each run their own way, for Word and PowerPoint. Neither has a way to hold a piece apart from the line around
 * it, so a piece that runs the other way carries a mark at each end that is no letter of it: its brackets and its full stop then stay
 * with it.
 */
export function heldRuns(text: string, base: 'ltr' | 'rtl'): { text: string; rtl: boolean }[] {
  return directedRuns(text, base).map((part) => {
    if (part.rtl === (base === 'rtl')) return part;
    const mark = part.rtl ? '\u200f' : '\u200e';
    return { text: `${/^[\p{L}\p{N}\u200e\u200f]/u.test(part.text) ? '' : mark}${part.text}${/[\p{L}\p{N}]$/u.test(part.text) ? '' : mark}`, rtl: part.rtl };
  });
}
