/**
 * Finish lines: several projects on one axis, so the one that ends after its contract is seen without reading. Solid has happened, the contract is a diamond with its date
 * beside it, the forecast is dashed and lands on four corners: red past the contract, ink inside it. A project that went live after its date keeps the red of the days it
 * took, because they happened. A project that couldn't be read has its name and nothing drawn: an old line would say something nobody knows today.
 */
import { L, env, day, iso, date, days, daysOf, byDays, between, typed, month } from '../../lib/env.mjs';
import { widthOf, heightOf } from '../../lib/measure.mjs';
import { frame, label, scale, vline, hline } from '../../draw/frame.mjs';
import { bar, milestone, stones } from '../../draw/marks.mjs';
import { small, note, todayLine } from '../../draw/bars.mjs';
import { act } from '../../parts/controls.mjs';
import { TODAY } from '../../lib/project.mjs';
import { dashes, capped, rest } from './shared.mjs';

/** One project's line, for the bars: 16 high, no words. A finished project is solid to the day it went live. */
export function miniLine(w, p, { today = TODAY } = {}) {
  const end = p.done ?? (p.likely > p.contract ? p.likely : p.contract); const X = scale(day(p.start), day(end), 1, w - 7); const c = X.at(day(p.contract)); const t = X.at(day(p.done ?? today)); const l = p.likely && X.at(day(p.likely));
  const inner = p.done ? bar(1, t, 8, { h: 4 }) + milestone('open', c, 8, 5) + milestone('done', t, 8, 5) : `${hline(t, c - 6, 8, { line: 'var(--planned)', w: 1.5 })}${l > c ? dashes(c + 8, l + 5, 8, { w: 2.5, on: 5, off: 4 }) : ''}${bar(1, t, 8, { h: 4 })}${milestone('open', c, 8, 5)}${l && l < c ? milestone('forecast', l, 8, 4.5) : ''}`;
  return `<svg width="${w}" height="16" viewBox="0 0 ${w} 16" class="${env.rtl ? 'turned' : ''}" aria-hidden="true"><g style="--paper-here:var(--paper)">${inner}</g></svg>`;
}

/** An axis longer than a year: a tick each quarter, its month, and the year where a year begins or the drawing does. With large text every second quarter is named, or every fourth, always evenly. */
export const quarters = (X, from, to, y, labels, { lines, edge = Infinity } = {}) => {
  let svg = ''; const d = new Date(`${iso(from).slice(0, 7)}-01T00:00Z`); const all = [];
  for (; ;) { const n = day(d.toISOString().slice(0, 10)); if (n > to) break; const m = d.getUTCMonth(); if (n >= from && m % 3 === 0) all.push([n, m, d.getUTCFullYear()]); d.setUTCMonth(m + 1); }
  const words = ([, m, yr], i) => (m === 0 || i === 0 ? `${month(m)} ${yr}` : month(m)); const wide = (q, i) => widthOf(words(q, i), { size: 13 }) + 12;
  const fits = (each) => all.every(([n], i) => i % each || i + each >= all.length || X.at(n) + 5 + wide(all[i], i) <= X.at(all[i + each][0])); const each = [1, 2, 4].find(fits) ?? 8;
  all.forEach((q, i) => { const x = X.at(q[0]); if (i % each) return; const own = words(q, i); if (x + 5 + wide(q, i) - 10 > edge) return; svg += vline(x, y + 3, y + 15 * env.scale, { line: 'var(--planned)', w: 1 }); if (lines !== undefined) svg += vline(x, lines, y + 3, { line: 'var(--hair)', w: 1 }); labels.push(label(x + 5, y, `<span class="t-small mute nb">${own}</span>`, { w: wide(q, i), silent: true })); });
  return svg;
};

/** What a project's line says at its end: where it lands, and how that stands to its contract. */
const landing = (p, guest) => {
  if (p.lost) return ['', '']; if (p.done) { const n = between(p.contract, p.done); return [L(`Live ${date(p.done, true)}`, `بدأ التشغيل ${date(p.done)}`), n > 0 ? `<b class="b latew nb">${L(`${days(n)} late`, `متأخرًا ${daysOf(n)}`)}</b>` : L('in time', 'في موعده')]; }
  if (guest || !p.likely) return [L(`${date(p.contract)} in the contract`, `${date(p.contract)} في العقد`), ''];
  const n = between(p.contract, p.likely); return [`${n > 0 ? `<span class="latew">${date(p.likely)}</span>` : date(p.likely)}`, `${n > 0 ? `<b class="b latew nb">${L(`${days(n)} late`, `متأخر ${daysOf(n)}`)}</b>` : n < 0 ? `<span class="nb">${L(`${days(-n)} before its contract date`, `قبل موعد العقد ${byDays(-n)}`)}</span>` : L('on its contract date', 'في موعد العقد')} <span class="mute nb">${L('at the pace so far', 'بالوتيرة الحالية')}</span>`];
};
export const STATUS = { risk: () => L('At risk', 'معرّض للخطر'), late: () => L('Off track', 'خارج المسار'), done: () => L('On track', 'في المسار الصحيح') };
const TONE = { risk: 'riskw m5', late: 'latew m5' };

/** `rows` are projects, worst first. `open(id)` gives the address of each; `note(p)` is what stands under a name; `list` opens the rest past eight. */
export function finishes(w, all, { today = TODAY, open = () => '#', note: under = () => '', guest = false, list } = {}) {
  if (!all.length) return ''; const k = env.scale; const small0 = w / k < 700; const [rows, more] = capped(all, small0); const wide = w / k >= 940; const labels = []; let svg = ''; let over = ''; const known = rows.filter((p) => !p.lost); const ends = (p) => [p.contract, p.done ?? p.likely ?? p.contract].sort().at(-1);
  const from = known.length ? Math.min(...known.map((p) => day(p.start))) : day(today) - 1; const to = known.length ? Math.max(...known.map((p) => day(ends(p)))) + 12 : day(today) + 1;
  const nameW = small0 ? 0 : (wide ? 250 : 200) * k; const endW = small0 ? 0 : (wide ? 250 : 200) * k; const X = scale(from, to, nameW + (small0 ? 2 : 8), w - endW - (small0 ? 8 : 20)); const top = small() + 14; const T = X.at(day(today));
  const words = rows.map((p) => landing(p, guest)); let y = top; const mids = []; const s = small();
  rows.forEach((p, i) => {
    const state = guest || p.lost ? '' : `<span class="t-note st2">${stones([p.done ? 'done' : p.state])}<span${TONE[p.state] && !p.done ? ` class="${TONE[p.state]}"` : ''}>${p.done ? L('Went live', 'بدأ التشغيل') : STATUS[p.state]()}</span></span>`;
    const name = `<a class="nm two hit" data-lines="4" href="${open(p)}" style="font-size:1rem;line-height:1.375rem">${typed(p.name)}</a>`; const extra = under(p);
    if (p.lost) {
      const gone = `${name}<span style="display:flex;flex-wrap:wrap;align-items:center;gap:0 18px" role="alert"><span class="t-note m5">${L('Couldn’t be loaded', 'تعذّر تحميله')}</span>${act(L('Try again', 'إعادة المحاولة'), 'reload', { sm: true })}</span>`;
      const at = small0 ? y : y + 8 * k; labels.push(label(0, at, gone, { w: small0 ? w : w * 0.6 })); y = at + heightOf(gone, small0 ? w : w * 0.6) + (small0 ? 26 : 14); return;
    }
    const a = X.at(day(p.start)); const c = X.at(day(p.contract)); const t = X.at(day(p.done ?? today)); const l = p.likely && X.at(day(p.likely)); let mid;
    /* The contract's own date stands under its diamond: the axis gives quarters, and a date is promised to a day. */
    const due = date(p.contract, true); const dueW = widthOf(due, { size: 13 }) + 10; const dueAt = Math.min(w - (small0 ? 0 : endW) - dueW / 2, Math.max(dueW / 2, c));
    if (small0) {
      const head = `${name}${state}`; const said = `<span class="t-note" style="display:block"><b class="b">${words[i][0]}</b>${words[i][1] ? ` · ${words[i][1]}` : ''}</span>`; const headH = heightOf(head, w); mid = y + headH + 16;
      labels.push(label(0, y, head, { w }), label(dueAt, mid + 9, `<span class="t-small mute nb"><span class="sr">${L('Contract', 'العقد')} </span>${due}</span>`, { w: dueW, a: 'mid' }), label(0, mid + 11 + s, said, { w })); y = mid + 11 + s + heightOf(said, w) + 24;
    } else {
      mid = y + 34 * k; const left = `${name}<span style="display:block;margin-top:2px">${state}</span>${extra ? `<span class="t-note mute" style="display:block">${extra}</span>` : ''}`; const right = `<span class="t-name" style="display:block">${words[i][0]}</span><span class="t-note" style="display:block">${words[i][1]}</span>`;
      labels.push(label(0, mid - 26 * k, left, { w: nameW - 16 }), label(dueAt, mid + 10, `<span class="t-small mute nb"><span class="sr">${L('Contract', 'العقد')} </span>${due}</span>`, { w: dueW, a: 'mid' }), label(w - endW + 4, mid - 26 * k, right, { w: endW - 4 }));
      y = mid - 26 * k + Math.max(heightOf(left, nameW - 16), heightOf(right, endW - 4), 26 * k + 10 + s) + 14 * k;
    }
    mids.push(mid);
    if (p.done) { const n = t > c; over += bar(a, n ? c : t, mid, { h: 8 }) + (n ? bar(c, t, mid, { h: 8, tone: 'var(--late)' }) : '') + milestone('open', c, mid, 6.5) + milestone('done', t, mid, 6.5); return; }
    const near = l && Math.abs(l - c) < 15 ? 5 : 6.5; svg += hline(t, (l && l < c && !guest ? l : c) - 9, mid, { line: 'var(--planned)', w: 1.5 }); if (l && l > c && !guest) svg += dashes(c + 11, l - 11, mid, { w: 4, on: 7, off: 5 });
    over += bar(a, t, mid, { h: 8 }) + milestone('open', c, mid, near) + (l && !guest ? milestone(l > c ? 'late' : 'forecast', l, mid, near) : '');
  });
  if (more) { labels.push(rest(more, list, y - 6, w)); y += 44 * k; } const base = y - (small0 ? 8 : 4);
  if (!known.length) return frame({ w, h: base, svg, over, labels, alt: rows.map((p) => p.name).join('. ') });
  svg += quarters(X, from, to, base, labels, { lines: small0 ? undefined : top - 6, edge: small0 ? w : w - endW });
  if (small0) { svg += mids.map((m) => vline(T, m - 11, m + 11, { line: 'var(--today)', w: 2, cap: 'round' })).join(''); labels.push(label(Math.max(30 * k, T), 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid' })); } else svg += todayLine(T, top - 6, base - 4, labels);
  const said = rows.map((p, i) => (p.lost ? '' : `${p.name}: ${words[i].join(' ').replace(/<[^>]+>/g, '')}`)).filter(Boolean).join('. ');
  return frame({ w, h: base + small(), svg, over, labels, step: X.per, alt: said });
}

/** One project alone, on a page already named after it: its line, the contract's date and the day it lands, each said on its own mark. */
export function finish(w, p, { today = TODAY } = {}) {
  if (!p) return ''; const k = env.scale; const phone = w / k < 560; const X = scale(day(p.start), day(p.likely > p.contract ? p.likely : p.contract), 2, w - (phone ? 10 : 230 * k)); const labels = []; const y = small() + 26; const c = X.at(day(p.contract)); const t = X.at(day(today)); const l = X.at(day(p.likely)); const late = l > c; const n = between(p.contract, p.likely);
  const over = bar(2, t, y, { h: 10 }) + milestone('open', c, y, 8) + milestone(late ? 'late' : 'forecast', l, y, 9) + vline(t, y - 16, y + 16, { line: 'var(--today)', w: 2, cap: 'round' });
  const svg = hline(t, c - 11, y, { line: 'var(--planned)', w: 1.5 }) + (late ? dashes(c + 13, l - 13, y, { w: 6, on: 9, off: 6 }) : '');
  const big = `<span class="t-title${late ? ' latew' : ''}" style="display:block">${date(p.likely)}</span><span class="t-note" style="display:block">${late ? `<b class="b latew nb">${L(`${days(n)} late`, `متأخر ${daysOf(n)}`)}</b> ` : ''}${L('at the pace so far', 'بالوتيرة الحالية')}</span>`;
  /* With large letters the day it began and the contract's day no longer fit beside each other: the start takes the line below. */
  const began = L(`Began ${date(p.start)}`, `بدأ ${date(p.start)}`); const dueW = Math.max(widthOf(date(p.contract), { weight: 600 }), widthOf(L('in the contract', 'في العقد'))) + 12; const beganW = widthOf(began) + 12; const dueAt = Math.min(w - dueW / 2, c); const clash = beganW > dueAt - dueW / 2 - 8;
  labels.push(label(Math.max(30 * k, t), 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid' }), label(dueAt, y + 18, `<b class="t-note b" style="display:block">${date(p.contract)}</b><span class="t-note mute">${L('in the contract', 'في العقد')}</span>`, { w: dueW, a: 'mid' }));
  let h = y + 20 + 2 * note(); if (clash) h += 6; labels.push(label(0, clash ? h : y + 18, `<span class="t-note mute">${began}</span>`, { w: beganW })); if (clash) h += note();
  if (phone) { labels.push(label(w, h + 8, big, { w: w - 4, a: 'end' })); h += 8 + heightOf(big, w - 4); } else labels.push(label(l + 24, y - 26 * k, big, { w: 206 * k }));
  return frame({ w, h, svg, over, labels, step: X.per });
}
