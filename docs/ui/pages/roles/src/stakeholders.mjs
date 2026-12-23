/** Stakeholders: a row for each party with what the contract asks us to tell them, the days since their last word, and the next message; then how to deal with each person. Managers only. A brief. */
import { say } from '../../../kit/forms.mjs';
import { env, L, typed, phone, date, between, days, daysOf } from '../../../kit/lib/env.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { WHO, PARTY, ROLES } from '../../../kit/roles/data.mjs';
import { rolePage, href } from '../../../kit/roles/shell.mjs';
import { opening, band, two, about } from '../../../kit/roles/parts.mjs';
import { go, act, done, head, srcThen } from '../../../kit/parts/controls.mjs';
import { face } from '../../../kit/draw/marks.mjs';
import { icon } from '../../../kit/lib/html.mjs';
import { quiet } from '../../../kit/roles/draw/silence.mjs';
import { standing, WAYS, wayOf } from '../../../kit/roles/draw/standing.mjs';

/** [who, influence, interest], as a manager set them in the register: 1 to 3. */
const PLACED = [['salma', 3, 3], ['rami', 2, 3], ['khalid', 2, 1]];
const UNPLACED = ['yousef', 'sami', 'tariq', 'dana', 'lina', 'hana', 'omar'];
const first = (k) => WHO[k][1].split(' ')[0];
const nextIs = (words, end = '') => `<div class="nx"><p class="t-body b">${words}</p>${end ? `<div class="acts">${end}</div>` : ''}</div>`;

/** The parties, those without a message first. What is owed is the contract's; the last word is the last check-in anyone there gave. Nothing is drawn after Today until a message has a day. */
const PARTIES = (s) => [
  { id: 'qamar', name: typed(PARTY.qamar), since: '2027-02-17', owed: `${L(`A written report every two weeks ${srcThen('6.2', ',')} and progress to the steering committee every month ${srcThen('B.3', '.')}`, `تقرير مكتوب كل أسبوعين ${srcThen('6.2', '،')} وعرض للتقدم على اللجنة التوجيهية كل شهر ${srcThen('B.3', '.')}`)}`, settle: act(L('Settle which one holds', 'حسم أيهما المعتمد'), href('contract'), { sm: true }),
    next: nextIs(L('No message planned', 'لا رسالة مخططة'), go(L('Plan a message', 'تخطيط رسالة') + about(L('to Qamar Health Cluster', 'إلى Qamar Health Cluster')), 'plan', { sm: true, wide: phone() })) },
  { id: 'bayan', name: typed(PARTY.bayan), since: '2027-03-03', owed: L('The contract asks for no report to them. They have the production environment to deliver.', 'لا يطلب العقد تقريرًا لهم، وعليهم تسليم بيئة الإنتاج.'),
    next: s.bayan ? `<div class="nx"><div class="acts" style="margin-top:0">${done(L('None needed', 'لا حاجة إلى رسالة'), 'undismiss', 'dismiss')}</div></div>` : nextIs(L('No message planned', 'لا رسالة مخططة'), `${act(L('None needed', 'لا حاجة إليها') + about(L('for Bayan Hosting', 'إلى Bayan Hosting')), 'dismiss', { sm: true })}${act(L('Plan one', 'تخطيط رسالة') + about(L('to Bayan Hosting', 'إلى Bayan Hosting')), 'plan', { sm: true })}`) },
  { id: 'team', name: L('Delivery team', 'فريق التسليم'), since: null, owed: L('A stand-up every day, from Yousef Karim', `اجتماع يومي، من ${typed('Yousef Karim')}`),
    next: nextIs(L('Daily, no first date yet', 'يوميًا، بلا موعد أول بعد'), act(L('Set the first day', 'تحديد اليوم الأول') + about(L('of the stand-up', 'للاجتماع اليومي')), 'plan', { sm: true })) },
];
const ago = (d) => { const n = between(d, TODAY); return L(`${days(n)} since ${date(d)}`, `${daysOf(n)} منذ ${date(d)}`); };
const heardFrom = (r) => (r.since ? `<div class="hd7"><div data-draw="quiet" data-since="${r.since}"></div><p class="t-note mute">${phone() ? L(`Last word ${date(r.since)}, ${days(between(r.since, TODAY))} ago`, `آخر خبر ${date(r.since)}، قبل ${daysOf(between(r.since, TODAY))}`) : ago(r.since)}</p></div>` : '<div class="hd7 no"></div>');
const parties = (s) => `<div class="told">${phone() ? '' : `<div class="tdh t-small mute"><span>${L('What they are owed', 'ما يحق لهم معرفته')}</span><span class="tdn"><span>${L('Since their last word', 'منذ آخر خبر منهم')}</span><b class="todayw">${L('Today', 'اليوم')}</b></span><span>${L('Next message', 'الرسالة التالية')}</span></div>`}${PARTIES(s).map((r) => `<section><div><h2 class="nm">${r.name}</h2><p class="t-note mute" style="margin-top:2px">${r.owed}</p>${r.settle ? `<div class="acts" style="margin-top:4px">${r.settle}</div>` : ''}</div>${heardFrom(r)}${r.next}</section>`).join('')}</div>`;

const ways = () => `<ul class="rows" style="margin-top:4px">${PLACED.map(([k, inf, int]) => `<li><a class="row" href="#">${face(WHO[k][0], WHO[k][2], 'medium')}<span class="grow"><span class="nm" style="display:block">${typed(WHO[k][1])}</span><span class="t-note mute" style="display:block">${ROLES()[k]}</span>${env.scale > 1.2 ? `<b class="t-note b" style="display:block">${WAYS()[wayOf(inf, int)]}</b>` : ''}</span>${env.scale > 1.2 ? '' : `<b class="t-note b" style="flex:none;text-align:end">${WAYS()[wayOf(inf, int)]}</b>`}</a></li>`).join('')}</ul>`;
const placed = (s) => `<section>${head(L('How to deal with each person', 'كيفية التعامل مع كل شخص'), act(s.map ? L('Show as a list', 'عرضها كقائمة') : L('Show on the map', 'عرضها على الخريطة'), 'map', { sm: true }))}${s.map ? '<div data-draw="field" style="margin-top:16px;max-width:480px"></div>' : ways()}</section>`;
const waiting = () => `<section>${head(L('Seven to place', 'سبعة بلا موقع بعد'))}<p class="t-note mute" style="margin-top:4px">${L('Our own side. How much each can move the project, and how much each cares about it.', 'من فريقنا. مدى تأثير كل شخص في المشروع، ومدى اهتمامه به.')}</p><div class="faces seven">${UNPLACED.map((k) => `<button class="fbtn" data-do="place:${k}">${face(WHO[k][0], WHO[k][2], 'medium')}<span class="t-small"><bdi lang="en">${first(k)}</bdi><span class="sr">${L(', place this person', '، تحديد الموقع')}</span></span></button>`).join('')}</div><div class="acts" style="margin-top:12px">${act(L('Add a person or group', 'إضافة شخص أو جهة'), '#', { sm: true })}${act(L('Full table', 'الجدول الكامل'), '#', { sm: true })}${act(L('Export', 'تصدير'), '#', { sm: true })}</div></section>`;

export default rolePage({
  title: ['Stakeholders', 'أصحاب المصلحة'], state: (o) => ({ bayan: o.state === 'dismissed', map: o.state === 'map' }),
  frame: () => ({ who: 'layla', space: 'plan', sub: 'stakeholders', count: 4, back: ['plan', L('Plan', 'الخطة')] }),
  render: (s) => `${opening({ name: L('Stakeholders', 'أصحاب المصلحة'), end: `<span class="who" style="gap:8px;display:inline-flex">${icon('LockSimple', { size: 16 })}${L('Managers only', 'للمديرين فقط')}</span>`, lines: say('stakeholders', 'unreached', { n: s.bayan ? 1 : 2 }), body: `<div style="margin-top:${phone() ? 16 : 36}px">${parties(s)}</div><div class="acts" style="margin-top:${phone() ? 18 : 16}px">${act(L('Add another message', 'إضافة رسالة أخرى'), '#', { sm: true })}${act(L('Communication plan', 'خطة التواصل'), '#', { sm: true })}</div>` })}
    ${band(two(placed(s), waiting(), 7, 48))}`,
  draw: {
    quiet: (w, s, d) => quiet(w, { since: d.since, own: phone() }),
    field: (w) => standing(w, PLACED.map(([k, influence, interest]) => ({ influence, interest, first: first(k), face: face(WHO[k][0], WHO[k][2], 'medium') }))),
  },
  on: { plan: () => {}, place: () => {}, map: (_, a) => { a.state.map = !a.state.map; a.render(); }, dismiss: (_, a) => { a.state.bayan = true; a.render(); a.tell(L('No message needed for Bayan', 'لا رسالة لازمة لشركة الاستضافة')); }, undismiss: (_, a) => { a.state.bayan = false; a.render(); } },
});
