/** What the client opens from the link: the same sheet, with nothing round it but the language and the file. */
import { env, L, phone, typed } from '../../../kit/lib/env.mjs';
import { linkFrame } from '../../../kit/paper/frame.mjs';
import { desk, settle, sheet } from '../../../kit/paper/sheet.mjs';
import { act } from '../../../kit/parts/controls.mjs';
import { drawTrack, reportDoc, TITLE } from '../content/report.mjs';

export default {
  title: ['Client progress report', 'تقرير التقدّم إلى العميل'], bare: true, state: (o) => ({ at: o.state ?? 'open', date30: true, clause: true }), draw: { track: drawTrack }, after: () => { settle(); document.title = `${TITLE()} · Sarab Systems`; },
  render(s) {
    if (s.at === 'expired') return `<div class="alone0">${linkFrame({}, desk({ sheet: sheet(`<h1 class="t-title">${L('This link no longer opens', 'لم يعد هذا الرابط يعمل')}</h1><p style="margin-top:12px">${L(`Ask ${typed('Sarab Systems')} for a new one.`, `يمكن طلب رابط جديد من ${typed('Sarab Systems')}.`)}</p>`, { cls: 'short' }) }))}</div>`;
    return `<div class="alone0">${linkFrame({ end: act(L('Download', 'تنزيل'), 'download') }, desk({ sheet: sheet(reportDoc({ approved: true, alone: true, s }), { lang: env.lang, dir: env.rtl ? 'rtl' : 'ltr', label: TITLE() }) }))}</div>`;
  },
};
export { phone };
