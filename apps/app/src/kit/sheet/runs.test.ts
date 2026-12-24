import { describe, expect, it } from 'vitest';
import { placesOf, stretches } from './runs';

const text = 'The release is due on 15 June 2027.';
const at = (words: string) => ({ start: text.indexOf(words), end: text.indexOf(words) + words.length });
const said = (of: ReturnType<typeof stretches>) => of.map((s) => [s.mark?.id ?? null, s.runs.map((r) => (r.hit ? `[${r.text}]` : r.text)).join('|')]);

describe('a clause with marks', () => {
  it('is cut where a mark starts and ends, and loses no letter', () => {
    const cut = stretches(text, [{ id: 'a', ...at('15 June 2027') }]);
    expect(said(cut)).toEqual([[null, 'The release is due on '], ['a', '15 June 2027'], [null, '.']]);
    expect(cut.flatMap((s) => s.runs.map((r) => r.text)).join('')).toBe(text);
  });

  it('keeps one mark on words that two have, and what waits for an answer goes first', () => {
    const cut = stretches(text, [{ id: 'fact', ...at('due on 15 June 2027') }, { id: 'point', asks: true, ...at('15 June 2027') }]);
    expect(said(cut)).toEqual([[null, 'The release is '], ['fact', 'due on '], ['point', '15 June 2027'], [null, '.']]);
  });

  it('keeps a mark whole over words that were looked for', () => {
    const cut = stretches(text, [{ id: 'a', ...at('15 June 2027') }], [{ ...at('June'), on: true }]);
    expect(said(cut)).toEqual([[null, 'The release is due on '], ['a', '15 |[June]| 2027'], [null, '.']]);
  });

  it('passes over a mark that stands outside the words', () => {
    expect(said(stretches('Ten', [{ id: 'a', start: 8, end: 12 }]))).toEqual([[null, 'Ten']]);
  });
});

describe('words looked for in a clause', () => {
  it('are found whatever their case, each once', () => {
    expect(placesOf('Acceptance follows acceptance.', ' acceptance ')).toEqual([{ start: 0, end: 10 }, { start: 19, end: 29 }]);
    expect(placesOf('Acceptance', '  ')).toEqual([]);
  });

  it('are found in Arabic whichever way the letter was typed', () => {
    expect(placesOf('تلتزم الجهة بالإشعار', 'الجهه')).toEqual([{ start: 6, end: 11 }]);
    expect(placesOf('إشعار', 'اشعار')).toHaveLength(1);
  });
});
