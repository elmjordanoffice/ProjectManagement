/**
 * A sum's digits, and the last of them, which matter less and are drawn fainter: "3,908" and ",654". What comes after a
 * decimal mark counts as the last. A number of one group is all said at one strength.
 */
export function figureParts(value: string): { strong: string; faint: string } {
  const [, strong, faint] = /^(.*\d)(\.\d+)$/.exec(value) ?? /^(.*\d)([,،٬\u00a0\u202f ]\d{3})$/.exec(value) ?? [];
  return strong && faint ? { strong, faint } : { strong: value, faint: '' };
}

/** How wide a figure is, in its own size: a digit is never wider than 0.6 of it, nor a mark between them than 0.3. */
export const figureWidth = (value: string): number => [...value].reduce((sum, letter) => sum + (/\p{Nd}/u.test(letter) ? 0.6 : 0.3), 0);
