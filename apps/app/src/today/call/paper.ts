import { callDayWords, isolate, type Locale } from '@almodeer/i18n';
import type { StyleWeight } from '@almodeer/tokens';

/** What leaves a brief, on paper or as text: what is asked and answered on a call, and what each side owes. No lateness, no forecast, and nothing that is the manager's alone. */
export interface CallPaper {
  title: string;
  day: string;
  who: string;
  questions: { title: string; from: readonly string[]; answer: string | null }[];
  /** `day` is what a row stands on: its date, or the clause of what has none. Either it or the note may be empty. */
  lists: { title: string; rows: { day: string; name: string; note: string }[] }[];
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The marks that keep a name's direction inside a page have no place in a letter or a note. */
const plain = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '').replaceAll('\u00a0', ' ');
/** A record's name ends without the full stop that a register keeps, where another sentence follows it. */
const named = (s: string) => s.replace(/\.$/, '');
const joined = (locale: Locale, from: readonly string[]) => from.join(locale === 'ar' ? '؛ ' : '; ');

export function callText(locale: Locale, of: CallPaper): string {
  const w = callDayWords(locale, '');
  const questions = of.questions.map((q, i) => `${i + 1}. ${q.title}${q.from.length ? ` (${joined(locale, q.from)})` : ''}${q.answer ? ` ${w.answered(q.answer)}.` : ''}`);
  const lists = of.lists.flatMap((list) => ['', list.title, ...list.rows.map((row) => `${row.day ? `${row.day}  ` : ''}${named(row.name)}.${row.note ? ` ${row.note}` : ''}`)]);
  return plain([of.title, of.day, ...(of.who ? [of.who] : []), ...(questions.length ? ['', ...questions] : []), ...lists].join('\n'));
}

/** An A4 page in the reader's language and direction. `family` names the letters the app has loaded, a file a weight, which a printed page borrows (lib/print.ts). */
export function callHtml(locale: Locale, of: CallPaper, family: (script: Locale, weight: StyleWeight) => string): string {
  const w = callDayWords(locale, '');
  const ar = locale === 'ar';
  const face = (weight: StyleWeight) => `font-family: ${family(locale, weight)}; font-weight: normal;`;
  const line = (words: string, as = '') => `<p${as ? ` class="${as}"` : ''} dir="auto">${escape(words)}</p>`;
  const questions = of.questions
    .map((q, i) => `<li><span class="n">${i + 1}</span><div>${line(q.title)}${q.from.length ? `<p class="mute">${escape(joined(locale, q.from))}</p>` : ''}${q.answer ? `<p class="b">${escape(w.answered(isolate(q.answer)))}</p>` : ''}</div></li>`)
    .join('');
  const lists = of.lists
    .map((list) => `<h2>${escape(list.title)}</h2><ul class="days">${list.rows.map((row) => `<li><span class="b">${escape(row.day)}</span><div>${line(named(row.name))}${row.note ? `<p class="mute">${escape(row.note)}</p>` : ''}</div></li>`).join('')}</ul>`)
    .join('');
  return `<!doctype html>
<html lang="${locale}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8">
<title>${escape(of.title)}</title>
<style>
@page { size: A4; margin: 17mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #1D1D1F; background: #FFFFFF; ${face('400')} font-size: 11pt; line-height: ${ar ? 1.75 : 1.5}; }
h1, h2 { ${face('600')} margin: 0; }
h1 { font-size: 20pt; line-height: 1.3; }
h2 { font-size: 13pt; margin-top: 26pt; padding-bottom: 5pt; border-bottom: 0.75pt solid #D2D2D7; break-after: avoid; }
p { margin: 0; text-align: ${ar ? 'right' : 'left'}; }
ol, ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; gap: 12pt; padding: 8pt 0; border-bottom: 0.75pt solid #D2D2D7; break-inside: avoid; }
li:last-child { border-bottom: 0; }
li > div { flex: 1; }
.n { width: 18pt; }
.days li > .b { width: 96pt; }
.b { ${face('600')} }
.mute { color: #6E6E73; }
</style>
</head>
<body>
<h1>${escape(of.title)}</h1>
<p>${escape(of.day)}</p>
${of.who ? line(of.who) : ''}
${questions ? `<h2>${escape(w.questions)}</h2><ol>${questions}</ol>` : ''}
${lists}
</body>
</html>`;
}
