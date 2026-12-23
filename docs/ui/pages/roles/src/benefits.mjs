/** Benefits, one of the three views of Scope and quality: what the project was for, before and after, against its targets. Seen here by the project manager of the lab results app, after go-live. A brief. */
import { env, L, typed, phone, date } from '../../../kit/lib/env.mjs';
import { say } from '../../../kit/roles/forms.mjs';
import { WHO } from '../../../kit/roles/data.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, seg, two, dated } from '../../../kit/roles/parts.mjs';
import { second, act, head } from '../../../kit/parts/controls.mjs';
import { asList } from '../../../kit/parts/panel.mjs';
import { tracks } from '../../../kit/roles/draw/benefit.mjs';

const by = (d) => L(`by ${date(d)}`, `حتى ${date(d)}`);
export const ROWS = () => [
  { id: 'B1', name: typed('Fewer calls to clinics asking for results'), state: 'risk', word: L('Short of its target', 'دون المستهدف'), before: 4200, now: 2350, target: 1500, when: L('calls in February', 'مكالمة في فبراير'), by: by('2027-04-30') },
  { id: 'B2', name: typed('Patients see their results sooner'), state: 'done', word: L('Realised', 'تحققت'), before: 4, now: 1.8, target: 2, when: L('days in January', 'يوم في يناير'), by: L('met 31 December', 'تحقق في 31 ديسمبر') },
  { id: 'B3', name: typed('Clinic staff print fewer results'), state: 'none', word: L('Too early to say, 1 value of 3', 'من المبكر الحكم، قيمة واحدة من ثلاث'), before: 9000, now: 7400, target: 2000, when: L('pages in February', 'صفحة في فبراير'), by: L('a month', 'شهريًا') },
];
export default rolePage({
  title: ['Benefits', 'المنافع'], state: () => ({}), frame: () => ({ who: 'hana', project: 'qlr', space: 'plan', sub: 'scope', count: 0, back: ['plan', L('Plan', 'الخطة')] }),
  render: () => `${opening({ name: L('Scope and quality', 'النطاق والجودة'), lines: say('benefits', 'short', { n: 1 }), body: `<div class="bar" style="margin-top:${phone() ? 18 : 32}px">${seg('tab', [['d', L('Deliverables', 'المُخرَجات')], ['c', L('Changes', 'التغييرات')], ['b', L('Benefits', 'المنافع')]], 'b', L('Show', 'عرض'))}<span class="acts">${asList('all', { sm: true })}${second(L('Add a benefit', 'إضافة منفعة'), 'add')}</span></div>${draw('tracks', phone() ? 26 : 32)}` })}
    ${band(two(`<section>${head(L('Next', 'التالي'))}<ul class="rows" style="margin-top:4px">${dated({ at: '2027-04-01', name: L('March’s values can be recorded', 'يمكن تسجيل قيم مارس'), note: L('Calls to clinics, and results printed', 'المكالمات إلى العيادات، والنتائج المطبوعة') })}${dated({ at: '2027-04-30', name: L('The target for calls falls due', 'موعد مستهدف المكالمات'), note: L(`${typed(WHO.omar[1])} answers for it`, `المسؤول عنه ${typed(WHO.omar[1])}`), to: 'benefit.html' })}</ul></section>`, `<section>${head(L('Values', 'القيم'))}<p class="t-body mute" style="margin-top:8px">${L('The last came from Qamar’s call centre report, imported on 4 March.', 'آخرها من تقرير مركز الاتصال لدى العميل، واستُوردت في 4 مارس.')}</p><div class="acts" style="margin-top:12px">${act(L('Import values', 'استيراد القيم'), '#', { sm: true })}${act(L('Full table', 'الجدول الكامل'), '#', { sm: true })}${act(L('Export', 'تصدير'), '#', { sm: true })}</div></section>`, 7))}`,
  draw: { tracks: (w) => tracks(w, ROWS(), { open: (r) => (r.id === 'B1' ? `benefit.html${location.hash.replace(/,?state=[^,]*/, '')}` : '#') }) },
  lists: { all: () => ({ title: L('Three benefits', 'ثلاث منافع'), groups: [['', ROWS().map((r) => ({ name: r.name, note: r.word, end: `${r.before} → ${r.now}`, state: r.state }))]] }) },
  on: { tab: (t) => { if (t !== 'b') location.href = `scope.html${location.hash.replace(/,?state=[^,]*/, '')}`; }, add: () => {} },
});
