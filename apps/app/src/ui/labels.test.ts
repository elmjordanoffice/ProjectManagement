import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BOX = /<(View|Animated\.View|Text|Animated\.Text|Svg)\b/g;
const LABEL = /\b(aria-label|accessibilityLabel|aria-labelledby)=/;
/** What gives a label something to name: a role, or props from elsewhere. `heard.label` is a phone app's alone (src/kit/Heard.tsx). */
const NAMED = /\b(role|accessibilityRole)=|\{\.\.\.|=\{heard\.label\}/;

/** An opening tag from where it starts: up to the `>` outside its braces and strings. */
function tagAt(text: string, from: number): string {
  let depth = 0;
  let quote = '';
  for (let i = from; i < text.length; i++) {
    const c = text[i]!;
    if (quote) quote = c === quote ? '' : quote;
    else if (depth === 0 && (c === '"' || c === "'")) quote = c;
    else if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0 && text[i - 1] !== '=') return text.slice(from, i);
  }
  return text.slice(from);
}

/** The boxes of a page's text that have a label and nothing for it to name, by their lines. */
export function unnamed(text: string): number[] {
  return [...text.matchAll(BOX)].flatMap((m) => {
    const tag = tagAt(text, m.index);
    // Drawn by a phone's app alone, where one that is `accessible` is an element of its own.
    const phoneOnly = /\baccessibilityLabel=/.test(tag) && /\baccessible\b/.test(tag);
    return LABEL.test(tag) && !NAMED.test(tag) && !phoneOnly ? [text.slice(0, m.index).split('\n').length] : [];
  });
}

it('finds a box with a label and no role, however its tag is written', () => {
  expect(unnamed('<View\n  onLayout={(e) => set(e)}\n  aria-label="Dates"\n>')).toEqual([1]);
  expect(unnamed('\n<Text style={x > 1 ? a : b} aria-label={words}>')).toEqual([2]);
  expect(unnamed('<View role="img" aria-label="Dates"><Text>1</Text></View>')).toEqual([]);
  expect(unnamed('<View {...named} aria-label="Dates" />')).toEqual([]);
  expect(unnamed('<View accessible accessibilityLabel={words}>')).toEqual([]);
});

it('no box of the app has a label that a screen reader would pass over for want of a role', () => {
  const files = ['app', 'src'].flatMap((dir) => readdirSync(path.join(APP, dir), { recursive: true, encoding: 'utf8' }).map((file) => path.join(dir, file)));
  const wrong = files.filter((file) => file.endsWith('.tsx')).flatMap((file) => unnamed(readFileSync(path.join(APP, file), 'utf8')).map((line) => `${file}:${line}`));
  expect(wrong).toEqual([]);
});
