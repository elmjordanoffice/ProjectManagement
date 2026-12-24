/**
 * A sum's digits, and the last of them, which matter less and are drawn fainter: "3,908" and ",654". What comes after a
 * decimal mark counts as the last. A number of one group is all said at one strength.
 */
export function figureParts(value: string): { strong: string; faint: string } {
  const [, strong, faint] = /^(.*\d)(\.\d+)$/.exec(value) ?? /^(.*\d)([,،٬\u00a0\u202f ]\d{3})$/.exec(value) ?? [];
  return strong && faint ? { strong, faint } : { strong: value, faint: '' };
}
