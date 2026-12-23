/**
 * The client progress report as a sheet. One function draws it for the person who approves it and for the person who reads it, so the two can't differ: `mine` only adds
 * the pens, the dotted lines and the places notes stand at. The words are the app's own (reports.get, the report's blocks), and each date is said once: in the drawing.
 */
import { env, L, bare, byDays, date, days, daysOf, keep, phone, typed } from '../../../kit/lib/env.mjs';
import { apart, part } from '../../../kit/paper/sheet.mjs';
import { track } from '../../../kit/paper/draw.mjs';
import { ticks } from '../../../kit/draw/marks.mjs';

/** Draws in the report's language, whatever the page round it speaks. */
export const inLang = (lang, f) => { const was = [env.lang, env.rtl]; env.lang = lang; env.rtl = lang === 'ar'; try { return f(); } finally { [env.lang, env.rtl] = was; } };
export const DAY = '2027-03-10';
const nm = (s) => (env.rtl ? `<bdi lang="en" class="nm line">${keep(s)}</bdi>` : `<span class="nm">${keep(s)}</span>`);
/** A figure that has a source: on the draft it opens; for the reader it is plain words. */
const fig = (mine, key, words, on) => (mine ? `<button class="fig${on ? ' on' : ''}" data-at="fig-${key}" data-do="fig:${key}" data-key="fig:${key}">${words}</button>` : words);
/** One thing between the two sides: its name, what it waits for, and where it is written. Its dates are in the drawing below. */
const row = (name, words, from) => `<li>${nm(name)}<span class="t-note">${words}</span><span class="t-note mute">${from}</span></li>`;
export const annexOf = (m) => L(`Annex B, ${m}`, `الملحق\u00a0<bdi>B</bdi>، <bdi>${m}</bdi>`);

/** The two risks this project has confirmed, as a client would read them. Neither is marked safe to share. */
export const RISKS = () => [
  ['R1', 'The production environment is late because hosting is not approved.', L('Possible, major impact', 'ممكن، وأثره كبير')],
  ['R2', 'Integration slips while test environments are unavailable.', L('Possible, moderate impact', 'ممكن، وأثره متوسط')],
];
/** What the summary says, in the report's language. The second sentence is offered once the new date is on the sheet. */
export const SUMMARY = () => [L('The solution design is still being written. It hasn’t reached you for review yet, so its acceptance is late.', 'ما زال تصميم الحل قيد الكتابة. ولم يصلكم للمراجعة بعد، ولذلك تأخّر قبوله.'), L(`Integration, the next milestone, is now expected ${days(30)} after its date if the rest goes to plan.`, `ويُتوقَّع اكتمال التكامل، وهو المَعلَم التالي، بعد موعده ${byDays(30)} إذا سار باقي العمل وفق الخطة.`)];

export const TITLE = () => L('Client progress report', 'تقرير التقدّم إلى العميل');
export const reportDoc = ({ mine = false, N, s = {}, approved = false, alone = false } = {}) => {
  const at = (id, html = '', o) => (N ? N.at(id, html, o) : ''); const un = (id) => (N ? N.under(id) : ''); const press = (id) => (mine ? `part:${id}` : null); const [first, second] = SUMMARY();
  const you = part(L('What we need from you', 'ما نحتاجه منكم'), `${at('review', s.notes?.review)}<ul class="plain">${row('Client review of the design', L(`${fig(mine, 'review', '10 working days', s.fig === 'review')}, once we send you the design`, `${fig(mine, 'review', '10 أيام عمل', s.fig === 'review')} بعد أن نرسل إليكم التصميم`), L('Clause 7.1', 'البند 7.1'))}</ul>${phone() ? un('review') : ''}`, { press: press('you') });
  const we = part(L('What we owe you', 'ما علينا تجاهكم'), `<ul class="plain">${row('Solution design accepted', L('We finish the document and the prototype first, then you review them', 'نُنهي الوثيقة والنموذج أولًا، ثم تراجعونهما'), annexOf('M2'))}${row('Integration complete', L('The portal works with your hospital information system', 'عمل البوابة مع نظام معلومات المستشفى'), annexOf('M3'))}</ul>`, { press: press('we') });
  const shared = RISKS().filter(([id]) => s.shared === id);
  return `<header class="lhead"><b>${typed('Sarab Systems')}</b><span>${typed('Qamar patient portal')}</span></header>
    ${at('figures', s.notes?.figures, { quiet: true })}<${alone ? 'h1' : 'h2'} class="t-title">${TITLE()}</${alone ? 'h1' : 'h2'}><p class="sub1">${L('10 January to 10 March 2027', 'من 10 يناير إلى 10 مارس 2027')}<span class="for1">${L('For Qamar Health Cluster', '<bdi lang="en" class="line">Qamar Health Cluster</bdi>')}</span></p>
    <section class="part" style="margin-top:32px">${at('summary', s.notes?.summary, { quiet: true })}<p class="lede">${first}</p>${s.clause ? `<p class="lede2">${second}</p>` : ''}${un('summary')}</section>
    <div class="duo">${you}${we}</div>${un('review')}
    ${part(L('Milestones', 'المعالم'), `<div data-draw="track" data-lang="${env.lang}"></div>${un('integration')}`, { press: press('milestones') })}
    ${shared.length ? part(L('Top risks', 'أهم المخاطر'), `<ul class="plain">${shared.map(([, name, how]) => `<li>${nm(name)}<span class="t-note mute">${how}</span></li>`).join('')}</ul>`, { press: press('risks') }) : ''}
    ${s.empty === false ? at('risks', s.notes?.risks) + un('risks') : `<section class="part">${at('risks', s.notes?.risks)}<p class="mute">${L('No change requests, open issues, deliveries or payments this period.', 'لا جديد في هذه المدة في: طلبات التغيير، المشكلات المفتوحة، التسليمات والدفعات.')}</p>${un('risks')}</section>`}
    <footer class="foot0"><span>${approved ? L('Approved by Layla Haddad, 10 March\u00a02027', `الاعتماد: ${typed('Layla Haddad')}، 10 مارس\u00a02027`) : L('Prepared by Layla Haddad, 10 March\u00a02027', `الإعداد: ${typed('Layla Haddad')}، 10 مارس\u00a02027`)}</span><span>${L('Prepared with Almodeer', 'أُعدّ باستخدام المدير')}</span></footer>`;
};
/** A few days late are counted, one tick each, in front of their words. */
const lateBy = (n) => `<span class="latew nb"><svg class="tk3${env.rtl ? ' turned' : ''}" width="${n * 5 - 1}" height="14" viewBox="0 0 ${n * 5 - 1} 14" aria-hidden="true">${ticks(0, n, 0, 13.5, { pitch: 5, kind: 'lost', tone: 'var(--late)' })}</svg>${L(`${days(n)} late`, `متأخر ${daysOf(n)}`)}</span>`;
/** The dates of the milestones, each once. `s.date30` is the author's answer: the sheet then says where integration is expected and on what basis; kept, it says the date of the plan the client knows. */
export const drawTrack = (w, s, set) => inLang(set.lang ?? env.lang, () => {
  const mine = s.at === 'draft'; const f = (key, iso) => fig(mine, key, date(iso), s.fig === key); const open = mine && !s.date30 && !s.kept; const plan = L(`planned ${date('2027-04-25')}`, `المخطط ${date('2027-04-25')}`);
  return track(w, {
    from: '2027-01-10', to: s.date30 ? '2027-05-30' : '2027-04-30', day: DAY,
    items: [
      { name: 'Project kick-off', due: '2027-01-17', done: '2027-01-21', lines: [L(`done ${f('kickoff', '2027-01-21')}`, `تم في ${f('kickoff', '2027-01-21')}`), L(`${days(4)} after its date`, `بعد موعده ${byDays(4)}`)] },
      { name: 'Solution design accepted', due: '2027-03-07', lines: [L(`due ${f('design', '2027-03-07')}`, `الموعد ${f('design', '2027-03-07')}`), lateBy(3)] },
      { name: 'Integration complete', due: '2027-04-30', lines: [L(`due ${f('integration', '2027-04-30')}`, `الموعد ${f('integration', '2027-04-30')}`), ...(s.date30 ? [] : [mine ? `<span class="noted${open ? ' asked' : ''}" data-at="integration" aria-details="note-integration">${plan}</span>` : plan])], ...(s.date30 ? { lands: '2027-05-30', after: [L(`<span${mine ? ' class="noted" data-at="integration" aria-details="note-integration"' : ''}>${date('2027-05-30')}</span> if the rest goes to plan`, `<span${mine ? ' class="noted" data-at="integration" aria-details="note-integration"' : ''}>${date('2027-05-30')}</span> إذا سار باقي العمل وفق الخطة`), `<span class="latew">${L(`${days(30)} late`, `متأخر ${daysOf(30)}`)}</span>`] } : {}) },
    ],
  });
});
export { apart, bare };
