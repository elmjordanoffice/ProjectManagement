/** Contract: the points it leaves open, each settled in its place; its dates and the fee they release; the promises that need a date. A brief. */
import { say } from '../../../kit/forms.mjs';
import { say as more } from '../../../kit/roles/forms.mjs';
import { env, L, typed, phone, percent, money, date, clause, annex, days, daysOf } from '../../../kit/lib/env.mjs';
import { rolePage } from '../../../kit/roles/shell.mjs';
import { opening, draw, band, sec, two, dated, about, eitherDay } from '../../../kit/roles/parts.mjs';
import { go, second, act, done, head, src, srcThen, answers } from '../../../kit/parts/controls.mjs';
import { asList, message, drafting, draftsMade } from '../../../kit/parts/panel.mjs';
import { WRITE, LETTERS, MADE } from '../../../kit/roles/letter.mjs';
import { terms } from '../../../kit/roles/draw/terms.mjs';

/** The four points. `as` is the answer in words, for the one line a point becomes once all of them are settled. */
const POINTS = () => [
  { id: 'hosting', name: L('Is Bayan Hosting approved in writing?', 'هل اعتُمدت شركة الاستضافة كتابيًا؟'), short: L('The hosting company', 'شركة الاستضافة'), note: `${L('Needed by 15 March', 'مطلوبة بحلول 15 مارس')} ${src('B.4')}`, items: [['yes', L('Yes, in writing', 'نعم، كتابيًا')], ['no', L('Not yet', 'ليس بعد')]], as: { yes: L('approved in writing', 'اعتُمدت كتابيًا'), no: L('not approved yet', 'لم تُعتمد بعد') } },
  { id: 'testing', name: L('Which date holds for testing?', 'أي الموعدين هو المعتمد للاختبار؟'), short: L('The testing release', 'إصدار الاختبار'), note: `${L(`${percent(30)} of the fee rests on it`, `تتوقف عليه ${percent(30)} من الأتعاب`)} ${src('8.2')}`, items: [['15', date('2027-06-15'), clause('4.3')], ['22', date('2027-06-22'), annex('B.2')]], as: { 15: `${date('2027-06-15')} ${src('4.3')}`, 22: `${date('2027-06-22')} ${src('B.2')}` } },
  { id: 'annex', name: L('Where is Annex A?', 'أين الملحق A؟'), short: L('Annex A', 'الملحق A'), note: `${L('The contract defines the portal by it', 'يعرّف العقد البوابة به')} ${src('1.1')}`, as: { here: L('added today', 'أُضيف اليوم') } },
  { id: 'reports', name: L('How often is a report owed?', 'كل كم يُرفع التقرير؟'), short: L('Reports', 'التقارير'), note: L('The contract gives two rhythms', 'يذكر العقد دوريّتين مختلفتين'), items: [['weeks', L('Every two weeks', 'كل أسبوعين'), clause('6.2')], ['month', L('Monthly', 'شهريًا'), annex('B.3')], ['both', L('Both', 'كلاهما')]], as: { weeks: L('every two weeks', 'كل أسبوعين'), month: L('monthly', 'شهريًا'), both: L('every two weeks, and monthly', 'كل أسبوعين، وشهريًا') } },
];
/**
 * The thirteen promises nothing dates yet, by what would date them: a few have a day in their own words, some wait for something else, some have no day in the words, and two
 * hold always. [id, name, who owes it, words, day].
 */
const we = () => L('We owe it', 'علينا'); const they = () => L('They owe it', 'على العميل');
const RHYTHM = (k, own) => (k === own || k === 'both' ? L('Its first day to choose', 'يلزم اختيار أول يوم') : k ? L('Not asked for in the answer', 'خارج الدوريّة المعتمدة') : L('Waits for the rhythm above', 'بانتظار حسم دوريّة التقرير'));
const HELD = (s) => {
  const said = s.said ?? {}; const at = (id) => !s.dated?.[id];
  return {
    words: [['sponsor', 'Name a project sponsor and a single point of contact', they(), L('5 working days after the start', 'بعد البدء بـ5 أيام عمل'), '2027-01-17', ['5.1']], ['access', 'Give access to test environments of the hospital information system', they(), L('20 working days after the start', 'بعد البدء بـ20 يوم عمل'), '2027-02-07', ['5.2']], ['design', 'Solution design document', we(), L('45 days after the start', 'بعد البدء بـ45 يومًا'), '2027-02-24', ['4.2']]],
    waits: [...(said.testing ? [] : [['', 'Release for user acceptance testing', we(), L('Waits for the date above', 'بانتظار حسم الموعد')]]), ['', 'Send the Client a written progress report', we(), RHYTHM(said.reports, 'weeks')], ['', 'Report progress to the steering committee', we(), RHYTHM(said.reports, 'month')], ['', 'Provide anonymised test data for user acceptance testing', they(), L('10 working days before testing', 'قبل الاختبار بـ10 أيام عمل')], ['', 'Review each deliverable and accept it or list its defects in writing', they(), L('10 working days from each delivery', 'خلال 10 أيام عمل من كل تسليم')]],
    bare: ['Production release', 'Training materials', 'Operations handbook'].map((n) => ['', n, we(), L('No day in the words', 'لا موعد في النص')]),
    always: [['', 'Notify the Client of any personal data breach', we(), L('Always, within 24 hours', 'دائمًا، خلال 24 ساعة')], ['', 'Keep the other party’s confidential information secret', L('Both owe it', 'على الطرفين'), L('Always, and for five years after', 'دائمًا، ولخمس سنوات بعد الانتهاء')]],
    open: at,
  };
};
const KINDS = () => ({ words: L('A day follows from the words', 'يُفهم الموعد من النص'), waits: L('Waits for something else', 'بانتظار أمر آخر'), bare: L('No day in the words', 'لا موعد في النص'), always: L('Holds always', 'سارٍ دائمًا') });
const undated = (s) => { const h = HELD(s); return h.words.filter(([id]) => h.open(id)).length + h.waits.length + h.bare.length + h.always.length; };
/** A promise with a day in its words: the day it would have, what gives it, and one press that takes it. */
const taking = (s) => `<ul class="rows" style="margin-top:4px">${HELD(s).words.map(([id, n, who, w, day, from]) => dated({ at: day, name: typed(n), note: `${who} · ${w} ${from.map((c) => src(c)).join(' ')}`, to: null, end: phone() && !s.which && !s.dated?.[id] ? '' : `<span class="acts">${s.dated?.[id] ? done(L('Dated', 'اعتُمد'), `undate:${id}`, `keep:${id}`) : act(L('Use this day', 'اعتماد هذا الموعد') + about(n), `keep:${id}`, { sm: true })}</span>` })).join('')}</ul>`;
const rest = (s, k) => `<section><h3 class="t-note b">${KINDS()[k]}</h3><ul>${HELD(s)[k].map(([, n, who, w]) => `<li><span class="two" data-lines="4">${typed(n)}</span><span class="mute">${k === 'bare' ? who : w}</span></li>`).join('')}</ul></section>`;
/** The dates on the line. The contract gives testing two; once one is agreed the other goes out where it stood. */
const marks = (s) => {
  const t = s.said.testing;
  return [
    { id: 'signed', name: L('Signature', 'التوقيع'), due: '2026-12-08', done: true, words: L('fee not requested yet', 'لم تُطلب دفعته بعد') }, { id: 'kick', name: typed('Project kick-off'), due: '2027-01-17', done: true },
    { id: 'design', name: typed('Solution design accepted'), due: '2027-03-07' }, { id: 'integration', name: typed('Integration complete'), due: '2027-04-30' }, { id: 'host', name: typed('Production environment ready'), due: '2027-05-15' },
    { id: 'release', name: typed('Release for user acceptance testing'), due: t === '22' ? '2027-06-22' : '2027-06-15', open: t ? undefined : '2027-06-22', left: s.chose && t ? (t === '22' ? '2027-06-15' : '2027-06-22') : undefined },
    { id: 'uat', name: typed('User acceptance testing complete'), due: '2027-08-03' }, { id: 'live', name: typed('Go-live'), due: '2027-08-31' }, { id: 'end', name: L('Warranty ends', 'نهاية الضمان'), due: '2028-08-31', words: L('12 months after', 'بعد 12 شهرًا'), far: true },
  ];
};
const parts = () => [{ of: 'signed', share: 10, name: L('on signature', 'عند التوقيع') }, { of: 'design', share: 20, name: L('design accepted', 'قبول التصميم') }, { of: 'release', share: 30, name: L('testing release accepted', 'قبول إصدار الاختبار') }, { of: 'live', share: 30, name: L('go-live', 'التشغيل') }, { of: 'end', share: 10, name: L('warranty ends', 'نهاية الضمان') }];
const point = (s) => (p) => `<li><div><h2 class="t-name">${p.name}</h2><p class="t-note mute">${p.note}</p></div>${p.items ? answers(`say.${p.id}`, p.items, s.said[p.id], { label: p.name }) : `<div class="acts">${s.said[p.id] ? done(L('File added today', 'أُضيف الملف اليوم'), 'unfile', 'file') : second(L('Add the file', 'إضافة الملف'), 'file')}</div>`}</li>`;
/** Once all four have their answers each is one line, and the dates and the fee rise to the first screen. */
const settled = (s) => `<ul class="agreed" style="margin-top:${phone() ? 20 : 28}px">${POINTS().map((p) => `<li><span class="t-body"><b class="b">${p.short}</b> ${p.as[s.said[p.id]]}</span>${act(L('Change', 'تغيير') + about(p.short), `again:${p.id}`, { sm: true })}</li>`).join('')}</ul>`;

const start = () => ({ hosting: 'yes', testing: '22', annex: 'here', reports: 'both' }); const left = (s) => POINTS().filter((p) => !s.said[p.id]).length; const answered = (s) => !left(s) && !s.again;
export default rolePage({
  title: ['Contract', 'العقد'], state: (o) => ({ said: o.state === 'settled' ? start() : {}, sure: o.state === 'settled', dated: {}, drafted: o.state === 'drafted' ? { questions: true } : {} }), frame: (s) => ({ who: 'layla', space: 'plan', sub: 'contract', count: left(s) ? 4 : 3, back: ['plan', L('Plan', 'الخطة')] }),
  render: (s) => {
    const n = left(s); const kept = HELD(s).words.filter(([id]) => HELD(s).open(id)).length; const none = undated(s); const read = act(L('Read the contract', 'قراءة العقد'), '#');
    const ask = `<div class="acts" style="margin-top:${phone() ? 20 : 24}px">${n ? message(s, 'questions', WRITE(), go) : ''}${read}</div>`;
    const points = answered(s) ? settled(s) : `<ul class="points" style="margin-top:${phone() ? 24 : 32}px">${POINTS().map(point(s)).join('')}</ul>${!n ? `<div class="acts" style="margin-top:16px">${second(L('Done', 'تم'), 'again:')}</div>` : ''}`;
    const facts4 = [[L('The client', 'العميل'), typed('Qamar Health Cluster'), ''], [L('The fee', 'الأتعاب'), money(4800000), src('8.1')], [L('Value added tax', 'ضريبة القيمة المضافة'), L('on top of the fee', 'تُضاف إلى الأتعاب'), src('8.1')], [L('Paid within', 'السداد خلال'), L('45 days of each invoice', '45 يومًا من كل فاتورة'), src('8.3')]];
    const more4 = `${act(L('Add a date from a clause', 'إضافة موعد من بند'), '#')}${act(L('Open the 33 facts', 'فتح المعلومات الـ33'), '#')}`;
    return `${opening({ name: L('Contract', 'العقد'), end: L('33 facts read and checked', '33 معلومة مقروءة ومراجَعة'), lines: n ? say('contract', 'settle', { n }) : more('signed', 'clear'), body: phone() && n ? ask + points : points + ask })}
    ${band(`<section>${head(L('Dates, and the fee they release', 'المواعيد وما يُستحق عندها من الأتعاب'), asList('dates'))}${draw('terms', phone() ? 18 : 28)}<div style="margin-top:${phone() ? 36 : 26}px">${two(`<section>${head(L('Before the first payment request', 'قبل أول طلب دفعة'), '', { sub: true })}<ul class="groups" style="gap:0;margin-top:8px">${facts4.map(([a, v, c]) => `<li style="font-size:1rem;line-height:1.5rem"><span class="mute">${a}</span><span><b class="m5">${v}</b> ${c}</span></li>`).join('')}</ul><div class="acts" style="margin-top:14px">${s.sure ? done(L('Confirmed today', 'أُكّدت اليوم'), 'unsure', 'sure') : second(L('Confirm these four', 'تأكيد المعلومات الأربع'), 'sure')}${act(L('Change one', 'تغيير إحداها'), '#')}</div></section>`, `<section>${head(L('If go-live is late', 'إذا تأخر التشغيل'), '', { sub: true })}<p class="t-body" style="margin-top:12px">${L(`${percent(0.5)} of the fee for each week after ${date('2027-08-31')} ${src('9.1')}, up to ${percent(10)} ${srcThen('9.2', '.')}`, `${percent(0.5)} من الأتعاب عن كل أسبوع بعد ${date('2027-08-31')} ${src('9.1')}، بحد أقصى ${percent(10)} ${srcThen('9.2', '.')}`)}</p><p class="t-note mute" style="margin-top:8px">${s.sure ? L(`That is ${money(24000)} a week, and at most ${money(480000)}. Only for a delay that is ours.`, `أي ${money(24000)} أسبوعيًا، و${money(480000)} على الأكثر. عن التأخير الذي نتسبب به فقط.`) : L('Only for a delay that is ours. No sum is given before the fee is confirmed.', 'عن التأخير الذي نتسبب به فقط. ولا يُذكر مبلغ قبل تأكيد الأتعاب.')}</p></section>`, 7)}</div></section>`)}
    ${sec(`<section>${head(L(`${none} promises have no date yet`, `${none} التزامًا تعاقديًا بلا موعد بعد`), phone() ? '' : more4)}<div style="margin-top:${phone() ? 14 : 22}px">${two(`<section><h3 class="t-note b">${KINDS().words}</h3>${taking(s)}${kept > 1 ? `<div class="acts" style="margin-top:14px">${second(kept === 3 ? L('Use all three', 'اعتماد المواعيد الثلاثة') : L('Use both', 'اعتماد الموعدين'), 'keep:all')}${phone() && !s.which ? act(L('Choose which', 'اختيار بعضها'), 'which') : ''}</div>` : ''}</section>${phone() ? '' : `<div class="groups" style="margin-top:26px">${rest(s, 'bare')}</div>`}`, phone() ? '' : `<div class="groups">${['waits', 'always'].map((k) => rest(s, k)).join('')}</div>`, 6)}</div>${phone() ? `<div class="acts" style="margin-top:20px">${act(L(`See all ${none}`, 'عرضها كلها'), 'list:undated')}${more4}</div>` : ''}</section>`)}`;
  },
  draw: { terms: (w, s) => terms(w, { marks: marks(s), parts: parts() }) },
  mine: (s) => draftsMade(s, MADE),
  lists: {
    dates: (s) => ({ title: L('Dates in the contract', 'المواعيد في العقد'), note: L('Working days are Sunday to Thursday. No holiday is entered.', 'أيام العمل من الأحد إلى الخميس. ولا عطلات مُدخلة.'), groups: [['', marks(s).filter((m) => !['signed', 'end'].includes(m.id)).map((m) => ({ name: m.name, note: { kick: L('Done', 'أُنجز'), design: L(`${days(3)} late, reminders began`, `متأخر ${daysOf(3)}، وبدأ التذكير`), integration: L('Reminder from 22 April', 'التذكير من 22 أبريل'), host: L('Bayan Hosting owes it', 'على شركة الاستضافة'), release: s.said.testing === '22' ? L('Reminder from 15 June', 'التذكير من 15 يونيو') : L('Reminder from 8 June', 'التذكير من 8 يونيو'), uat: L('Reminder from 27 July', 'التذكير من 27 يوليو'), live: L('Reminder from 24 August', 'التذكير من 24 أغسطس') }[m.id], end: m.open ? eitherDay() : date(m.due, true), state: m.done ? 'done' : m.id === 'design' ? 'late' : 'open' }))]] }),
    undated: (s) => ({ title: L('Promises with no date', 'التزامات بلا موعد'), groups: ['words', 'waits', 'bare', 'always'].map((k) => [KINDS()[k], HELD(s)[k].filter(([id]) => HELD(s).open(id)).map(([, n, who, w, day]) => ({ name: typed(n), note: `${who} · ${w}`, end: day ? date(day, true) : '', state: 'open' }))]) }),
  },
  on: {
    ...drafting(LETTERS), ...Object.fromEntries(['hosting', 'testing', 'reports'].map((id) => [`say.${id}`, (v, a) => { a.state.said = { ...a.state.said, [id]: a.state.said[id] === v ? null : v }; a.state.chose = id === 'testing'; a.render(); a.state.chose = false; }])),
    file: (_, a) => { a.state.said = { ...a.state.said, annex: 'here' }; a.render(); }, unfile: (_, a) => { a.state.said = { ...a.state.said, annex: null }; a.render(); }, again: (id, a) => { a.state.again = id || null; a.render(); },
    sure: (_, a) => { a.state.sure = true; a.render(); }, unsure: (_, a) => { a.state.sure = false; a.render(); }, keep: (id, a) => { a.state.dated = id === 'all' ? { design: true, sponsor: true, access: true } : { ...a.state.dated, [id]: true }; a.render(); }, which: (_, a) => { a.state.which = true; a.render(); }, undate: (id, a) => { a.state.dated = { ...a.state.dated, [id]: false }; a.render(); },
  },
});
