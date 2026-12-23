/**
 * Everything past its date, against one line for today: a tick a day. The order is the order they hold each other up: first what the most waits for, then, under their own
 * heading, those that are late behind it. It is never the order of the days, because a staircase of days beside faces ranks people. At the end of each row: what would move
 * it. On a phone the ticks stand under the name. Once one of them is past forty-five days late they are all bars with their months marked, at one scale.
 */
import { L, env, day, between, days, daysOf, shortDate } from '../../lib/env.mjs';
import { widthOf, heightOf } from '../../lib/measure.mjs';
import { frame, label, vline } from '../../draw/frame.mjs';
import { ticks, face, bar } from '../../draw/marks.mjs';
import { small, note, months } from '../../draw/bars.mjs';
import { TODAY } from '../../lib/project.mjs';
import { MOST, capped, rest, lost } from './shared.mjs';

/** These rows are commitments, and in Arabic a commitment is «متأخر». */
const lateBy = (n) => L(`${days(n)} late`, `متأخر ${daysOf(n)}`);
/** `rows` [{who, name, note, due, end}] or {head}: a heading over the rows that follow. `end` is what would move it, in words. */
export function lates(w, all, { today = TODAY, list } = {}) {
  const phone = w / env.scale < 700; const real = all.filter((r) => !r.head); if (!real.length) return ''; const [kept, more] = capped(real, phone); const rows = all.filter((r) => r.head || kept.includes(r)); const k = env.scale; const labels = []; let svg = ''; const most = Math.max(1, ...kept.map((r) => between(r.due, today))); const long = most > MOST; const lateW = widthOf(lateBy(most), { size: 14, weight: 600 }) + 14;
  const run = (r, x, y, pitch) => { const n = between(r.due, today); if (!long) return ticks(day(r.due), n, x, y, { pitch, tone: 'var(--late)' }); return bar(x, x + n * pitch, y - 8, { tone: 'var(--late)', h: 8 }) + months(day(r.due), day(today)).map(([d]) => vline(x + (d - day(r.due)) * pitch, y - 12, y - 4, { line: 'var(--paper-here,var(--paper))', w: 1.5 })).join(''); };
  const alt = kept.map((r) => `${r.name.replace(/<[^>]+>/g, '')}${L(', ', '، ')}${lateBy(between(r.due, today))}`).join('. ');
  if (phone) {
    let y = 0; const at = k > 1.2 ? 60 : 56; const wide = w - at - lateW - 8; const stacked = wide < 90; const pitch = Math.min(6, (stacked ? w - at - 4 : wide) / most);
    rows.forEach((r) => {
      if (r.head) { labels.push(label(0, y + 8, `<h2 class="t-name">${r.head}</h2>`, { w })); y += 8 + heightOf(`<h2 class="t-name">${r.head}</h2>`, w) + 14; return; }
      const n = between(r.due, today); const words = `<span class="nm two" data-lines="4" style="display:block">${r.name}</span><span class="t-note mute" style="display:block">${r.note}${r.end ? ` · <span${r.can ? ' class="m5 nb" style="color:var(--ink)"' : ''}>${r.end}</span>` : ''}</span>`; const h = heightOf(words, w - at); labels.push(label(0, y, face(r.who[0], r.who[2], 'phone'), { w: 44 }), label(at, y, words, { w: w - at })); const base = Math.max(22, note()); y += h + 6; svg += run(r, at, y + base, pitch);
      const own = `<b class="t-note b latew nb">${lateBy(n)}</b>`; if (stacked) { labels.push(label(at, y + base + 4, own, { w: lateW })); y += note(); } else labels.push(label(at + n * pitch + 8, y + base - note(), own, { w: lateW })); y += base + 24;
    });
    if (more) { labels.push(rest(more, list, y - 14, w)); y += 40 * k; } return frame({ w, h: y - 18, svg, labels, step: pitch, alt });
  }
  const wide = w / k >= 940; const nameW = (wide ? 420 : 280) * k; const endW = (wide ? 220 : 180) * k; const pitch = Math.min(6, (w - nameW - endW - lateW - 24) / most); const T = Math.min(w - endW - 24, nameW + lateW + Math.max(most * pitch, (w - nameW - lateW - endW - 24) * 0.72)); const top = small() + 12; let y = top;
  rows.forEach((r) => {
    if (r.head) { const h = `<h2 class="t-note mute">${r.head}</h2>`; labels.push(label(62, y + 2, h, { w: nameW + lateW - 78 })); y += heightOf(h, nameW) + 14; return; }
    const n = between(r.due, today); const name = `<span class="nm two" data-lines="4" style="font-size:1rem;line-height:1.375rem">${r.name}</span><span class="t-note mute" style="display:block">${r.note}</span>`; const end = `<span class="t-note${r.can ? ' b' : ' mute'}" style="display:block">${r.end}</span>`; const tall = heightOf(name, nameW - 78); const m = y + 11 * k;
    /* The name, its lateness and what would move it stand on one line: the first line's middle is the middle of the face and of the ticks. */
    svg += run(r, T - n * pitch, m + 11, pitch); labels.push(label(0, m - 24, face(r.who[0], r.who[2], 'medium'), { w: 48 }), label(62, m - 11 * k, name, { w: nameW - 78 }), label(T - n * pitch - 10, m - note() / 2, `<b class="t-note b latew nb">${lateBy(n)}</b>`, { w: lateW, a: 'end' }), label(T + 24, m - note() / 2, end, { w: endW - 12 })); y += Math.max(48, tall) + 18;
  });
  const foot = y - 18; if (more) { labels.push(rest(more, list, y - 8, w)); y += 40 * k; }
  svg += vline(T + 2, small() + 6, foot + 2, { line: 'var(--today)', w: 2, cap: 'round' }); labels.push(label(T + 2, 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid' })); return frame({ w, h: y - 14, svg, labels, step: pitch, alt });
}
export const dueWords = (due) => L(`due ${shortDate(due)}`, `موعده ${shortDate(due)}`);
/** The same in small, for one row of a list: who, the days gone by at one scale, and how many. It has no line for today, because every run ends there. */
export function pair(w, rows, today = TODAY) {
  if (!rows.length) return ''; const k = env.scale; const phone = w / k < 560; const at = 44; const most = Math.max(...rows.map((r) => between(r.due, today))); const lateW = widthOf(lateBy(most), { size: 14, weight: 600 }) + 12; const pitch = Math.min(phone ? 4 : 5, (w - at - (phone && k > 1.4 ? 0 : lateW)) / Math.max(1, most)); const labels = []; let svg = ''; let y = 0;
  rows.forEach((r) => {
    const n = between(r.due, today); const end = at + n * pitch + 10; const late = `<b class="t-note b latew nb">${lateBy(n)}</b>`; labels.push(label(0, y, face(r.who[0], r.who[2], 'small'), { w: 32 }));
    if (!phone) { svg += lost(r.due, n, at, y + 26, { pitch, months: false }); labels.push(label(end, y + 16 - note() / 2, late, { w: lateW }), label(end + lateW, y + 16 - note() / 2, `<span class="t-note mute">${r.name}</span>`, { w: w - end - lateW })); y += 40; return; }
    const name = `<span class="t-note mute">${r.name}</span>`; const h = heightOf(name, w - at); const under = k > 1.4; labels.push(label(at, y, name, { w: w - at })); y += h; svg += lost(r.due, n, at, y + 20, { pitch, months: false }); labels.push(label(under ? at : end, under ? y + 24 : y + 2, late, { w: lateW })); y += under ? 24 + note() + 12 : 36;
  });
  return frame({ w, h: y - 8, svg, labels, step: pitch, alt: rows.map((r) => `${r.name.replace(/<[^>]+>/g, '')}${L(', ', '، ')}${lateBy(between(r.due, today))}`).join('. ') });
}
