/**
 * Today before it has arrived, for somebody who has not opened it here before: the greeting in its real words, then the page's own frame at its own heights, in the light tone of a thing
 * that is not there yet. Two faces with their days up to today, who is next in the chain, the place of the one action, and the questions on their grey ground. A phone holds the card in the
 * hand. The heights are Today's, so nothing moves when it comes (`check.mjs` measures the two against each other).
 */
import { L, env, phone, weekday, date } from '../lib/env.mjs';
import { act, second } from '../parts/controls.mjs';
import { TODAY } from '../lib/project.mjs';
import { frame, rect, path, vline, label } from '../draw/frame.mjs';

const T = 'var(--fill)'; const bar1 = (x, y, w, h = 10) => rect(x, y - h / 2, w, h, h / 2, { fill: T }); const dot1 = (x, y, r = 24) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${T}"/>`;
const days1 = (x, y, n, step, h = 22) => Array.from({ length: n }, (_, i) => vline(x + i * step, y - h / 2, y + h / 2, { line: T, w: 2 })).join('');
const link = (d) => path(d, { line: 'var(--hair)', w: 1.5 });
/** The chain, held. Today is a day everybody knows, so its line stands already. */
export function held(w) {
  const k = env.scale; let svg = ''; const labels = [];
  if (phone()) { const H = 388 * k; const row = (y, a, b, strip) => dot1(20, y, 20) + bar1(56, y - 9, Math.min(a, w - 60)) + bar1(56, y + 13, b) + (strip ? days1(57, y + 59, 24, 6) : ''); svg = link(`M20 48V97M20 153V202M20 258V266M20 314V326`) + row(20, 146, 128, true) + row(125, 126, 158, true) + row(230, 214, 176) + row(286, 206, 190) + Array.from({ length: 11 }, (_, i) => rect(2 + i * 21, 330, 16, 9, 4.5, { fill: T })).join(''); return frame({ w, h: H, svg, labels }); }
  const H = (env.rtl ? 293 : 284) * k; const t = Math.round(w * 0.478); const y1 = 26; const y2 = 142; const at = [0.586, 0.76].map((n) => Math.round(w * n));
  svg += link(`M${t + 13} ${y1}H${w - 114}`) + link(`M${t + 13} ${y2}H${w - 114}`);
  for (const [y, a, b] of [[y1, 138, 134], [y2, 112, 148]]) svg += dot1(24, y) + bar1(62, y - 12, a) + bar1(62, y + 10, b) + bar1(62, y + 30, 168, 8) + days1(t - 146, y, 24, 6) + bar1(t - 201, y + 29, 196, 8);
  at.forEach((x) => { svg += `<circle cx="${x + 24}" cy="${y2}" r="34" fill="var(--paper-here,var(--paper))"/>` + dot1(x + 24, y2) + bar1(x, y2 + 46, 116) + bar1(x, y2 + 68, 92) + bar1(x, y2 + 89, 128, 8); });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) svg += rect(w - 102 + c * 21, y2 - 25 + r * 17, 16, 9, 4.5, { fill: T });
  svg += vline(t, 8, y2 + 17, { line: 'var(--today)', w: 2, cap: 'round' }); labels.push(label(t, -14, `<span class="t-small todayw b">${L('Today', 'اليوم')}</span>`, { w: 60 * k, a: 'mid' }));
  return frame({ w, h: H, svg, labels });
}
const sk = (w, h, r = h / 2) => `<i class="sk" style="width:${w};height:${h}px;border-radius:${r}px"></i>`;
const lead2 = () => `<span class="ld1">${sk('78%', phone() ? 26 : 42, 10)}</span><span class="ld1">${sk('64%', phone() ? 26 : 42, 10)}</span>`;
/** After ten seconds the place of the one action holds the one thing that can be done. */
const longer = () => `<span class="t-note mute" role="status">${L('This is taking longer than usual.', 'يستغرق التحميل وقتًا أطول من المعتاد.')}</span>`;
export const today1 = (slow) => {
  const name = `<h1 class="sr" tabindex="-1">${L('Today, loading', 'اليوم، جارٍ التحميل')}</h1>`;
  if (phone()) return `<div class="desk hold1" aria-busy="true"><div class="mcount" style="padding-inline:20px"><span class="t-note m5">${L('Good morning, Layla', 'صباح الخير')}</span></div><div class="deck" style="overflow:hidden"><article class="leaf"><div class="t-lead ld0">${name}<span aria-hidden="true">${lead2()}</span></div><div class="card"><div><div data-draw="held"></div></div><div class="foot">${slow ? second(L('Try again', 'إعادة المحاولة'), 'none', { wide: true }) : sk('100%', 50, 25)}<div class="acts" style="min-height:44px">${slow ? longer() : ''}</div></div></div></article><article class="leaf" aria-hidden="true"><div class="t-lead ld0"></div><div class="card"></div></article></div></div>`;
  const q = (n) => `<div style="min-height:${n}px"><div class="ld2">${sk('56%', 14)}${sk('78%', 10)}</div>${n > 180 ? sk('100%', 96, 14) : sk('38%', 44, 22)}</div>`;
  return `<section class="wrap hold1" aria-busy="true"><div class="in"><header class="mast"><span class="t-body b">${L('Good morning, Layla', 'صباح الخير')}</span><span class="t-body mute">${weekday(TODAY)} ${date(TODAY)}</span></header><div class="t-lead ld0">${name}<span aria-hidden="true">${lead2()}</span></div><div data-draw="held" style="margin-top:${env.rtl ? 24 : 32}px"></div><div class="acts" style="margin-top:24px">${slow ? `${second(L('Try again', 'إعادة المحاولة'), 'none')}${longer()}` : sk('186px', 44, 22)}</div></div></section>
  <section class="wrap band hold1" style="margin-top:${env.rtl ? 40 : 48}px" aria-hidden="true"><div class="in"><header class="asks"><div class="who" style="gap:16px">${sk('64px', 64, 32)}<div>${sk('320px', 22, 8)}<i style="display:block;height:12px"></i>${sk('400px', 10)}</div></div></header><div class="qs" style="margin-top:32px">${[202, 202, 144, 144].map(q).join('')}</div></div></section>`;
};
export { act };
