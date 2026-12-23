/**
 * Slips: what was promised, and where it lands. One row a date: the contract's diamond, or two where the contract gives the date twice, a red dashed run as long as the days
 * it is late, and the four corners of where it lands if the rest goes to plan. A date already missed has its solid red up to today. Rows share one axis with today, so the
 * length of every slip can be compared, and the words beside a row can be worked out from it.
 */
import { L, env, day, date, days, daysOf, lateWords, between } from '../../lib/env.mjs';
import { linesOf, heightOf } from '../../lib/measure.mjs';
import { frame, label, scale, hline, vline } from '../../draw/frame.mjs';
import { milestone, bar } from '../../draw/marks.mjs';
import { axis, small, todayLine } from '../../draw/bars.mjs';
import { TODAY } from '../../lib/project.mjs';
import { dashes, either, fromTo, promised, capped, rest } from './shared.mjs';

/** `rows` [{name, due, open, lands, done, note}]. `open` is the other date the contract holds; `note` is one short line where the date needs a word. `basis` false leaves the landings out (what a client sees). */
export function slips(w, all, { today = TODAY, from = '2027-01-08', basis = true, list } = {}) {
  if (!all.length) return ''; const k = env.scale; const phone = w / k < 760; const [rows, more] = capped(all, phone); const wide = w / k >= 900; const labels = []; let svg = ''; let over = '';
  const nameW = phone ? 0 : (wide ? 268 : Math.min(230, w * 0.36)) * k; const endW = phone ? 0 : (wide ? 218 : 194) * k; const last = Math.max(...rows.map((r) => day([r.lands && basis ? r.lands : r.due, r.open ?? r.due].sort().at(-1)))); const start = Math.min(day(from), ...rows.map((r) => day(r.due) - 8));
  const X = scale(start, last + 6, nameW + 4, w - endW - (phone ? 10 : 16)); const top = small() + 12; const T = X.at(day(today)); let y0 = top;
  const parts = rows.map((r) => {
    const land = basis && r.lands ? r.lands : null; const n = land && between(r.due, land); const m = r.open && land ? between(r.open, land) : undefined; const past = r.due < today && !r.done;
    /* A date already past is late by one number today and by another when it lands; both are true, so the second says when. */
    const say = r.done ? `<span class="mute">${L('Done', 'أُنجز')}</span>` : !land ? `<span class="nb">${either(r.due, r.open, phone)}</span>` : n > 0 ? `<b class="b latew">${past && m === undefined ? L(`<span class="nb">${days(n)} late when it lands</span>`, `<span class="nb">متأخر ${daysOf(n)} عند إنجازه</span>`) : lateWords(n, m)}</b>` : `<span class="nb">${lateWords(n, m)}</span>`;
    return { r, land, n, say, when: r.done ? date(r.due, true) : land ? fromTo(r.due, r.open, land) : '', name: `<span class="m5 two t-note" data-lines="4" style="line-height:1.25rem"><bdi lang="en">${r.name}</bdi></span>`, note: r.note ? `<span class="t-small mute" style="display:block">${r.note}</span>` : '' };
  });
  const mids = [];
  parts.forEach(({ r, land, n, say, when, name, note }) => {
    let y;
    if (phone) { const words = `${name}<span class="t-note" style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 14px">${when ? `<span class="mute">${when}</span>` : ''}${say}</span>${note}`; const tall = heightOf(words, w); labels.push(label(0, y0, `<div style="width:${w}px">${words}</div>`, { w })); y = y0 + tall + 14; svg += hline(4, w - 4, y, { line: 'var(--hair)', w: 1 }); y0 = y + 26; }
    else {
      const end = `<span class="t-note" style="display:block">${say}<span class="mute t-small" style="display:block">${when}</span></span>`; const tall = Math.max(44 * k, linesOf(r.name, nameW - 14, { size: 14, weight: 500 }) * 20 * k + (note ? heightOf(note, nameW - 14) : 0) + 8, heightOf(end, endW - 6) + 8); y = y0 + tall / 2;
      labels.push(label(0, y, name + note, { w: nameW - 14, mid: true }), label(w - endW + 6, y, end, { w: endW - 6, mid: true })); y0 += tall;
    }
    mids.push(y); const x = X.at(day(r.due)); const x2 = r.open ? X.at(day(r.open)) : x; if (r.done) { over += milestone('done', x, y, 6.5); return; } const at = land && X.at(day(land));
    if (land && n > 0) { const past = day(r.due) < day(today); if (past) over += bar(x + 4, Math.min(T, at - 10), y, { h: 6, tone: 'var(--late)' }); over += dashes(past ? T + 4 : x2 + 10, at - 10, y, { on: 6, off: 4 }); }
    over += promised(X, r, y) + (land ? milestone(n > 0 ? 'late' : 'forecast', at, y, 7) : '');
  });
  if (more) { labels.push(rest(more, list, y0, w)); y0 += 44 * k; } const base = y0 + (phone ? -4 : 4);
  svg += axis(X, start, last + 6, base, labels, { edge: w - endW, lines: phone ? undefined : top });
  if (phone) { over = mids.map((m) => vline(T, m - 9, m + 9, { line: 'var(--today)', w: 2, cap: 'round' })).join('') + over; labels.push(label(Math.max(30 * k, T), 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid' })); } else svg += todayLine(T, top, base - 4, labels);
  return frame({ w, h: base + small(), svg, over, labels, step: X.per, alt: parts.map(({ r, land }) => `${r.name}: ${either(r.due, r.open)}${land ? `، ${lateWords(between(r.due, land), r.open ? between(r.open, land) : undefined)}` : ''}`).join('. ').replaceAll('،', L(',', '،')) });
}
