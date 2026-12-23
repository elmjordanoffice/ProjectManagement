/**
 * A day someone just gave: from the date that was missed, over today, to the four corners of the day they now expect. It is their own estimate, so it is ink and never red,
 * and what can start after it stands at its end. The run is drawn once, when the answer is sent.
 */
import { L, env, day, date, shortDate } from '../../lib/env.mjs';
import { widthOf, heightOf } from '../../lib/measure.mjs';
import { frame, label, vline, hline } from '../../draw/frame.mjs';
import { ticks, milestone, stoneAt } from '../../draw/marks.mjs';
import { small, note } from '../../draw/bars.mjs';
import { inside, MOST, dashes } from './shared.mjs';

/** `on` the day given, `words` how sure, `then` {on, words}: what may follow it. */
export function given(w, { today, on, words, then }) {
  if (!on) return ''; const k = env.scale; const n = day(on) - day(today); const y = small() + note() + 26; const said = `${date(on)}${L(', ', '، ')}${words}`; const nw = widthOf(said, { size: 16, weight: 600 }) + 8; const phone = w / k < 560; const thenW = phone ? w : Math.min(360 * k, w * 0.46); const line = phone ? w - 16 : w - thenW - 190;
  const pitch = Math.max(3, Math.min(22, (line - 40) / Math.max(1, n))); const T = 3; const X = Math.min(line - 8, T + 8 + n * pitch + 14); const labels = []; let svg = vline(T, y - 26, y + 4, { line: 'var(--today)', w: 2, cap: 'round' });
  if (n > 0) svg += n > MOST ? dashes(T + 8, X - 12, y - 8, { line: 'var(--ink)', w: 3 }) : ticks(day(today), n, T + 8, y, { pitch, kind: 'plan', off: true, tone: 'var(--ink)' }); svg += milestone('forecast', X, y - 9, 7.5);
  labels.push(label(0, 0, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k }), inside(X, y + 6, `<b class="t-body b nb">${said}</b>`, said, w, { size: 16, weight: 600 }));
  if (!then) return frame({ w, h: y + 6 + 24 * k, svg, labels, step: pitch }); const html = `<span class="t-note" style="display:block"><b class="b">${then.name}</b></span><span class="t-note mute" style="display:block">${then.words}</span>`;
  if (phone) { const top = y + 6 + 24 * k + 14; svg += stoneAt('open', 8, top + 11 * k, 1); labels.push(label(26, top, html, { w: w - 26 })); return frame({ w, h: top + heightOf(html, w - 26), svg, labels, step: pitch }); }
  const x = Math.min(w - thenW - 24, Math.max(X + 150, X + nw / 2 + 40)); svg += hline(X + 14, x - 12, y - 9, { line: 'var(--planned)', w: 1.5 }) + stoneAt('open', x + 4, y - 4, 1.2); labels.push(label(x + 24, y - 9 - 10 * k, html, { w: w - x - 24 }));
  return frame({ w, h: Math.max(y + 6 + 24 * k, y - 19 * k + heightOf(html, w - x - 24)), svg, labels, step: pitch, alt: L(`From today to ${shortDate(on)}`, `من اليوم إلى ${shortDate(on)}`) });
}
/**
 * A length the contract gives and no date yet: so many working days from whatever starts them, days off lower, to the diamond of the answer. It stands on no calendar, and its
 * two ends are named, not dated.
 */
export function term(w, { n, from, to }) {
  const k = env.scale; const span = n + Math.floor((n - 1) / 5) * 2; const start = day('2027-03-14'); const y = 26; const fw = widthOf(from, { size: 14, weight: 500 }) + 8; const pitch = Math.min(18, (w - 40) / span); const X = 2 + span * pitch + 16; const tw = widthOf(to, { size: 14, weight: 600 }) + 8; const beside = X + 18 + tw <= w; const labels = [];
  const svg = vline(2, y - 25, y + 3, { line: 'var(--ink)', w: 2, cap: 'round' }) + ticks(start, span, 10, y, { pitch, kind: 'plan', off: true, tone: 'var(--ink)' }) + milestone('open', X + 4, y - 9, 7);
  labels.push(label(0, y + 8, `<span class="t-note m5">${from}</span>`, { w: Math.min(w, fw) })); const below = y + 8 + (fw + 12 > (beside ? 0 : Math.max(0, w - tw)) && !beside ? note() : 0);
  labels.push(beside ? label(X + 18, y - 9 - note() / 2, `<b class="t-note b">${to}</b>`, { w: tw }) : label(Math.max(0, Math.min(w - tw, X + 4 - tw / 2)), below, `<b class="t-note b">${to}</b>`, { w: tw }));
  return frame({ w, h: (beside ? y + 8 : below) + note(), svg, labels, step: pitch });
}
