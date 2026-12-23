/** A name or a passage, parted round the words that were searched. */
export interface Matched {
  before: string;
  key: string;
  after: string;
}

/** How far ahead of the match a cut passage starts. */
const AHEAD = 32;

/**
 * Where a text holds what was typed; null where it doesn't: found by its number, its owner or another spelling. A
 * text longer than `room` letters is cut round the match, between words, so that every result shows why it is there.
 */
export function matched(text: string, words: string, room = Infinity): Matched | null {
  const typed = words.trim();
  if (!typed) return null;
  const at = new RegExp(typed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu').exec(text);
  if (!at) return null;
  const [key] = at;
  const end = at.index + key.length;
  const whole = { before: text.slice(0, at.index), key, after: text.slice(end) };
  if (text.length <= room) return whole;
  const from = at.index <= AHEAD ? 0 : text.indexOf(' ', at.index - AHEAD) + 1;
  const last = text.lastIndexOf(' ', Math.max(from + room, end));
  const to = text.length <= from + room || last < end ? text.length : last;
  return { before: `${from ? '…' : ''}${text.slice(from, at.index)}`, key, after: `${text.slice(end, to)}${to < text.length ? '…' : ''}` };
}
