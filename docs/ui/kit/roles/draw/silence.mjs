/**
 * Silence: a tick for every day since the last word, one line for today and the day the word is needed. The ticks are ink: nobody has been late by not writing, and what
 * the silence holds up is said in words beside it. Past forty-five days nobody counts ticks, so it becomes one bar with its months marked. Every drawing of this kind stands
 * on the same line at the same height, so two silences beside each other share their Today and their ground.
 */
import { L, env, phone, day, date } from '../../lib/env.mjs';
import { widthOf } from '../../lib/measure.mjs';
import { frame, label, vline } from '../../draw/frame.mjs';
import { ticks, milestone, bar } from '../../draw/marks.mjs';
import { small, note } from '../../draw/bars.mjs';
import { TODAY } from '../../lib/project.mjs';
import { lost, MOST, inside } from './shared.mjs';

/** `since` the last word, or null when there was none; `need` the day it is needed by, which may be ahead; `start` the first tick when there was no word. */
export function silence(w, { since, need, start, today = TODAY, words }) {
  if (!need && !since) return ''; const k = env.scale; const a = day(since ?? start ?? today); const t = day(today); const n = need ? day(need) : t; const ahead = n > t; const needed = L(`Needed ${date(need, true)}`, `مطلوب ${date(need)}`); const nw = widthOf(needed, { size: 14, weight: 600 }) + 8;
  const total = Math.max(1, Math.max(t, n) - Math.min(a, n)); const from = Math.min(a, n); const tail = ahead ? nw + 44 : 6; const pitch = Math.min(16, (w - tail - 4) / total); const X = (d) => 2 + (d - from) * pitch; const beside = ahead && X(n) + 34 + nw <= w; const y = phone() && beside ? small() + 31 : small() + note() + 36; const labels = []; let svg = '';
  if (t > a) svg += lost(since ?? start ?? today, t - a, X(a), y, { pitch, tone: 'var(--ink)' });
  if (ahead) {
    svg += n - t > MOST ? bar(X(t) + 8, X(n), y - 7, { kind: 'plan', h: 8 }) : ticks(t, n - t, X(t) + 8, y, { pitch, kind: 'plan', off: true });
    /* Where the words don't fit beside the diamond they stand over it. */
    svg += milestone('open', X(n) + 18, y - 9, 7); labels.push(X(n) + 34 + nw <= w ? label(X(n) + 34, y - 9 - note() / 2, `<b class="t-note b nb">${needed}</b>`, { w: nw }) : inside(X(n) + 18, small() + 4, `<b class="t-note b nb">${needed}</b>`, needed, w, { size: 14, weight: 600 }));
  } else if (need) { const x = X(n) - pitch / 2; svg += vline(x, small() + note() + 12, y + 3, { line: 'var(--ink)', w: 1.25 }) + milestone('open', x, small() + note() + 8, 6); labels.push(inside(x, small() - 2, `<b class="t-note b nb">${needed}</b>`, needed, w, { size: 14, weight: 600 })); }
  svg += vline(X(t) + 1, y - 27, y + 4, { line: 'var(--today)', w: 2, cap: 'round' });
  /* Today stands over its own line, one line lower than the date needed, so the two never touch. */
  const word = L('Today', 'اليوم'); labels.push(inside(X(t) + 1, 0, `<span class="t-small todayw b">${word}</span>`, word, w, { size: 13, weight: 600 }));
  const under = y + (ahead ? Math.max(8, note() / 2 - 7) : 8); if (words) labels.push(label(0, under, `<span class="t-note mute">${words}</span>`, { w })); return frame({ w, h: words ? under + note() : y + 5, svg, labels, step: pitch, alt: words ? words.replace(/<[^>]+>/g, '') : undefined });
}

/** The same days in one row of a list whose column ends at Today: they run up to its edge, where the column's own line is Today. On a phone, where there is no column, the row draws its own. */
export function quiet(w, { since, today = TODAY, own = false }) {
  if (!since) return ''; const n = day(today) - day(since); const pitch = Math.min(7, (w - 8) / Math.max(1, n)); const end = own ? n * pitch + 6 : w - 2; const x = own ? 0 : w - 2 - 4 - n * pitch;
  return frame({ w, h: 24, svg: lost(since, n, x, 21, { pitch, tone: 'var(--ink)' }) + (own ? vline(end, 0, 24, { line: 'var(--today)', w: 2, cap: 'round' }) : ''), labels: [], step: pitch, alt: L(`${n} days up to today`, `${n} يومًا حتى اليوم`) });
}
