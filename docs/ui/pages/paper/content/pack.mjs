/** The closure pack of the finished project (closure.get, closure.pack): the sheet its reader gets, and the project's files with their first pages. Every date and every word on a page here is the record's. */
import { env, L, date, keep, money, phone, typed } from '../../../kit/lib/env.mjs';
import { part } from '../../../kit/paper/sheet.mjs';
import { file, fit, labAgreement, letter, page, shelf, short, testSheet, when } from '../../../kit/paper/covers.mjs';
import { delivery } from '../../../kit/paper/draw.mjs';

const ar = () => env.rtl; const LAB = 'Qamar lab results app';
export const W = { signed: (d) => when(L('Signed', 'موقَّع'), d), approved: (d) => when(L('Approved', 'اعتُمد'), d), sent: (d) => when(L('Sent', 'أُرسل'), d), received: (d) => when(L('Received', 'استُلم'), d), copy: (d) => when(L('Signed copy', 'النسخة الموقَّعة'), d), added: (d) => when(L('Added', 'أُضيف'), d), replaced: (d) => when(L('Replaced', 'استُبدل'), d) };
const LETTER = [24, 74, 226, 158]; const SCAN = [20, 18, 190, 133];
/** id: [name, what happened to it, its page]. The names are the project's own; a change request also says what it changed, because a number tells a client nothing. */
export const FILES = {
  pr1: ['Payment request\u00a01', () => W.sent('2026-03-15'), { body: letter.request(1, 'SAR 360,000', '30% on signing', '15 March 2026'), peek: LETTER }],
  cr1: ['CR-1: Show results in Arabic first', () => W.signed('2026-06-09'), { body: letter.change(1, 'Show results in Arabic first.', '9 June 2026'), peek: LETTER }],
  cr1s: ['CR-1, signed by both', () => W.copy('2026-06-09'), { src: 'cr-1-signed.png', peek: SCAN }],
  cr2: ['CR-2: Add a results history screen', () => W.signed('2026-10-22'), { body: letter.change(2, 'Add a results history screen.', '22 October 2026'), peek: LETTER }],
  cert: ['Acceptance certificate', () => W.signed('2026-11-03'), { src: 'acceptance-certificate.png', peek: SCAN }],
  guide: ['User guide', () => W.approved('2026-11-03'), { src: 'user-guide-1.png', peek: [30, 22, 226, 158] }],
  pr2: ['Payment request\u00a02', () => W.sent('2026-11-10'), { body: letter.request(2, 'SAR 840,000', '70% on acceptance of the delivery', '10 November 2026'), peek: LETTER }],
  report: ['Milestone and closure report', () => W.sent('2026-11-26'), { body: letter.report('Milestone and closure<br>report: Go-live', '26 November 2026'), peek: LETTER }],
};
export const MORE = [
  ['letter', 'Hosting approval letter', () => W.received('2026-05-24'), { src: 'hosting-approval-letter.png', peek: [20, 66, 226, 158] }],
  ['agreement', 'Services agreement', () => W.received('2026-03-01'), { body: labAgreement(), peek: [30, 30, 260, 182] }],
  ['photo', 'Go-live day', () => W.added('2026-11-03'), { src: 'go-live-day.jpg', pic: true, peek: [0, 0, 420, 280] }],
  ['charter', 'Project charter', () => W.approved('2026-03-01'), { body: letter.plan('Project charter', ['1 March 2026', '#Purpose', 'Patients of Qamar Health Cluster see their results in one app.', '#Go-live', '30 September 2026, clause 4.3'], LAB), peek: LETTER }],
  ['scope', 'Scope statement', () => W.approved('2026-03-01'), { body: letter.plan('Scope statement', ['1 March 2026', '#In scope', 'A lab results app through which Qamar’s patients see their results, clause 3.1.'], LAB), peek: LETTER }],
  ['base2', 'Schedule baseline 2', () => W.approved('2026-09-14'), { body: letter.plan('Schedule baseline', ['Version 2, 14 September 2026', '#Go-live', '28 October 2026', '#Reason', 'The hosting environment was approved seven weeks late.'], LAB), peek: LETTER }],
];
export const TASKS = [['test', 'Test report.xlsx', 'Test with clinic staff', { body: testSheet(), peek: [30, 34, 250, 176] }], ['shot', 'Results screen.png', 'Design the results screen', { src: 'results-screen.png', peek: [80, 34, 260, 182] }]];
/** The head of a page, as large as its title needs to be read; or the whole page. */
export const cover = (c, w, whole = false) => page(w, whole && !c.pic ? { ...c, peek: undefined } : c);
export const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
/** Rows instead of pages: on a phone, and wherever the words are half again their size. */
export const rowsOf = () => phone() || env.scale >= 1.5;
const inner = () => (env.size === 'tablet' ? 560 : 576);

const nm = (s) => (ar() ? `<bdi lang="en" class="nm line">${keep(s)}</bdi>` : `<span class="nm">${keep(s)}</span>`);
export const NAME = () => L('Handover and acceptance', 'التسليم والقبول');
/** The opening words. The last sentence asks, so it goes once the answer is in. */
export const OPENING = (asks = true) => [L('You accepted go-live on 3 November\u00a02026.', 'قُبل التشغيل في 3 نوفمبر\u00a02026.'), L('This pack hands over the rest', 'يضم هذا الملف ما بقي تسليمه') + (asks ? L(', and asks you to accept the handover.', '، ويطلب قبولكم للتسليم.') : '.')].join(' ');
/**
 * `mine`: the person preparing it. `s.out` holds the files left out, `s.put` the ones added. `s.cr2` is what was decided about CR-2's signed copy: 'added', or 'without'.
 * `sign` is the client's side of the certificate: nothing, 'writing' while they choose to accept, 'done' once they have.
 */
export const packDoc = ({ mine = false, N, s = {}, notes = {}, sign, ours, alone = false } = {}) => {
  const at = (id, o) => (N && notes[id] ? N.at(id, notes[id], o) : ''); const un = (id) => (N ? N.under(id) : ''); const press = (id) => (mine ? `part:${id}` : null); const out = s.out ?? {}; const rows = rowsOf(); const { n, w } = rows ? { n: 1, w: 64 } : fit(inner(), 124);
  const all = { ...FILES, ...Object.fromEntries(MORE.filter(([id]) => s.put?.[id]).map(([id, ...x]) => [id, x])) };
  const said = (id, note) => (id !== 'cr2' ? note() : s.cr2 === 'added' ? W.copy('2026-10-22') : s.cr2 === 'without' ? `${W.signed('2026-10-22')}<span class="st0 also0">${L('Copy not held', 'لا توجد نسخة موقَّعة')}</span>` : note());
  /* In the order things happened, so an added file finds its own place. */
  const ORDER = ['agreement', 'charter', 'scope', 'pr1', 'letter', 'cr1', 'cr1s', 'base2', 'cr2', 'cert', 'photo', 'guide', 'pr2', 'report'];
  const items = ORDER.filter((id) => all[id] && (mine || !out[id])).map((id) => { const [name, note, c] = all[id]; const words = said(id, note); const spot = id === 'cr2' && notes.cr2 ? N.at('cr2', notes.cr2, { card: !s.cr2 }) : ''; return `<li>${file({ cover: cover(c, w), name, note: short(words, w), pick: mine ? `pick:${id}` : null, picked: !out[id], label: `${name}, ${plain(words)}`, at: spot })}${rows && id === 'cr2' ? un('cr2') : ''}</li>`; });
  const line = (w0, v = '', cls = '') => `<p class="ln0${cls ? ` ${cls}` : ''}"><span>${w0}</span>${v ? `<b>${v}</b>` : ''}</p>`; const ghost = sign === 'writing' ? 'ghost' : sign === 'done' ? 'inked' : '';
  const pay = (what, on, sum) => `<tr><td>${what}<span class="t-note mute" style="display:block">${on}</span><span class="t-note" style="display:block">${L('No payment recorded yet', 'لم تُسجَّل دفعة بعد')}</span></td><td class="amt num">${money(sum)}</td></tr>`;
  const H = alone ? 'h1' : 'h2';
  return `<header class="lhead"><b>${typed('Sarab Systems')}</b><span>${typed(LAB)}</span></header>
    ${at('top')}<${H} class="t-title">${NAME()}</${H}><p class="sub1">${L('Pack 1, 10 March 2027', 'ملف الإغلاق رقم 1 بتاريخ 10 مارس 2027')}<span class="for1">${L('For Qamar Health Cluster', '<bdi lang="en" class="line">Qamar Health Cluster</bdi>')}</span></p>
    <section class="part" style="margin-top:32px">${at('summary', { quiet: true })}<p class="lede">${OPENING(sign !== 'done')}</p>${un('summary')}</section>
    ${part(L('Delivered and accepted', 'ما سُلِّم وقُبل'), `${at('delivered')}<p style="margin-bottom:10px">${nm('Go-live')}</p><div data-draw="delivery" data-lang="${env.lang}"></div>${un('delivered')}`, { n: 1, press: press('delivered') })}
    ${part(L('Handed over', 'الملفات المسلَّمة'), `${at('files', { quiet: true })}${shelf(items, { n, rows })}${rows ? '' : un('cr2')}${un('files')}`, { n: 2 })}
    ${part(L('Payments requested', 'الدفعات المطلوبة'), `${at('paid', { quiet: true })}<table class="ledger"><tbody>${pay(L('30% on signing', '30% عند التوقيع'), L('Requested 15 March 2026, clause 8.1', 'طُلبت في 15 مارس 2026، بموجب البند 8.1'), 360000)}${pay(L('70% on acceptance of the delivery', '70% عند قبول التسليم'), L('Requested 10 November 2026, clause 8.1', 'طُلبت في 10 نوفمبر 2026، بموجب البند 8.1'), 840000)}</tbody><tfoot><tr><td>${L('Requested in all', 'مجموع ما طُلب')}</td><td class="amt num">${money(1200000)}</td></tr></tfoot></table><p class="t-note mute" style="margin-top:10px">${L('If you have paid, tell Hana Aziz and the record is put right.', 'إن سُدِّدت أيٌّ منهما، فيُرجى إبلاغنا لتصحيح السجل.')}</p>${un('paid')}`, { n: 3, press: press('paid') })}
    ${part(L('Still open', 'ما بقي مفتوحًا'), `<p>${L('No work, change request or duty is still open.', 'لم يبقَ عمل أو طلب تغيير أو التزام مفتوحًا.')}</p>`, { n: 4, press: press('open') })}
    ${part(L('Certificate of handover and acceptance', 'شهادة التسليم والقبول'), `${at('cert', { quiet: true })}<p>${L('Qamar Health Cluster accepts what is handed over in this pack, except as noted below.', 'يقبل العميل ما سُلِّم على النحو المبيَّن في هذا الملف، باستثناء ما يُذكر أدناه.')}</p>${sign === 'done' ? `<p style="margin-top:10px">${L('Exceptions: none.', 'الاستثناءات: لا يوجد.')}</p>` : `<div style="margin-top:6px">${line(L('Exceptions', 'الاستثناءات'))}</div>`}
      <div class="lines sigs"><div><h3>${typed('Qamar Health Cluster')}</h3>${sign ? `${line(L('Name', 'الاسم'), typed('Salma Rahman'), ghost)}${line(L('Role', 'الصفة'), L('Director of digital health', 'مديرة الصحة الرقمية'), ghost)}${sign === 'done' ? line(L('Accepted', 'القبول'), L('in Almodeer, 18 March 2027', 'في التطبيق، 18 مارس 2027'), ghost) : line(L('Accepted', 'القبول'))}` : [L('Name', 'الاسم'), L('Role', 'الصفة'), L('Signature', 'التوقيع'), L('Date', 'التاريخ')].map((x) => line(x)).join('')}</div><div><h3>${typed('Sarab Systems')}</h3>${line(L('Name', 'الاسم'), typed('Hana Aziz'))}${line(L('Role', 'الصفة'), L('PMO analyst', 'محللة مكتب المشاريع'))}${ours || sign ? line(L('Approved', 'الاعتماد'), L('in Almodeer, 10 March 2027', 'في التطبيق، 10 مارس 2027')) : `${line(L('Signature', 'التوقيع'))}${line(L('Date', 'التاريخ'))}`}</div></div>
      ${sign === 'done' ? '' : `<p style="margin-top:24px"><b class="b">${L('Please answer by 24 March 2027.', 'يُرجى الرد بحلول 24 مارس 2027.')}</b></p>`}${un('cert')}`, { n: 5, press: press('cert') })}
    <footer class="foot0"><span>${mine ? L('Prepared by Hana Aziz, 10 March\u00a02027', `الإعداد: ${typed('Hana Aziz')}، 10 مارس\u00a02027`) : L('Approved by Hana Aziz, 10 March\u00a02027', `الاعتماد: ${typed('Hana Aziz')}، 10 مارس\u00a02027`)}</span><span>${L('Prepared with Almodeer', 'أُعدّ باستخدام المدير')}</span></footer>`;
};
/** One delivery, from the acceptance record: due under clause 4.3, delivered, accepted. `s.case` draws the short and the long one for the kit's own check. */
export const drawDelivery = (w, s) => { const [due, live, acc] = { short: ['2026-09-30', '2026-10-02', '2026-10-06'], long: ['2026-04-12', '2026-10-29', '2026-11-03'] }[s.case] ?? ['2026-09-30', '2026-10-28', '2026-11-03']; return delivery(w, { from: '2026-03-01', due: { words: L('Due', 'الموعد'), on: due, note: L('Clause 4.3', 'البند 4.3') }, live: { words: L('Live', 'التشغيل'), on: live }, accepted: { words: L('Accepted', 'القبول'), on: acc, note: typed('Salma Rahman') } }); };
export { date };
