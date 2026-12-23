/**
 * What marking a paper as sent can also say: the day it went, when it wasn't today, and who else reads it inside the app.
 * Nothing can be sent before it was approved, so on the day of approval the day is a fact and isn't asked for. From the next day on, the days since then are offered.
 */
import { env, L, date, day, iso, typed } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';
import { act, choices, field, second } from '../parts/controls.mjs';
import { panel } from '../parts/panel.mjs';
import { by } from './frame.mjs';

export const APPROVED = '2027-03-10';
const today = (s) => s.today ?? APPROVED;
const since = (s) => day(today(s)) - day(APPROVED);
export const sentDay = (s) => (!s.day || s.day === today(s) ? L('today', 'اليوم') : date(s.day));
/** The button that says it. */
export const markSent = (s) => (!s.day || s.day === today(s) ? L('Mark as sent today', 'تأكيد إرساله اليوم') : L(`Mark as sent ${date(s.day)}`, `تأكيد إرساله في ${date(s.day)}`));
const names = (s) => [s.reads?.omar && 'Omar Saleh', s.reads?.team && L('the team', 'الفريق'), s.reads?.watch && L('observers', 'المراقبون')].filter(Boolean);
const list = (w) => (w.length < 2 ? w[0] : L(`${w.slice(0, -1).join(', ')} and ${w.at(-1)}`, w.join(' و')));

/** Who it went to: a fact, read from the project's people, with a way to say that it was someone else. */
export const givenTo = (other = true) => `<div class="givento">${by('SR', 'Salma Rahman', 'client', L('Director of digital health', 'مديرة الصحة الرقمية'))}${other ? act(L('Someone else', 'شخص آخر'), 'who', { sm: true }) : ''}</div>`;
/** The line under Mark as sent. */
export const alsoReads = (s) => {
  const who = names(s).map((n) => (n === 'Omar Saleh' ? typed(n) : n));
  return `<p class="t-note mute" style="margin-top:14px">${who.length ? L(`${list(who).replace(/^the/, 'The')} ${names(s).length === 1 && s.reads?.omar ? 'reads' : 'read'} it in Almodeer too.`, `ويقرؤه في التطبيق أيضًا: ${list(who)}.`) : L('Qamar and the managers read it here too.', 'يقرؤه العميل ومديرو المشروع هنا أيضًا.')}</p><div class="acts">${act(since(s) ? L('Another day, or more readers', 'يوم آخر أو قرّاء آخرون') : L('Add readers', 'إضافة قرّاء'), 'how', { sm: true })}</div>`;
};

/** A role that may not read something in the paper has no box: the row says which thing it is. */
const reader = (s, k, face0, refused) => refused
  ? `<div class="try see" style="align-items:flex-start"><span class="ck shut" aria-hidden="true"></span><span class="grow">${face0}<span class="t-note mute" style="display:block">${refused}</span></span></div>`
  : `<button class="try see" role="checkbox" aria-checked="${!!s.reads?.[k]}" data-do="reads:${k}" data-key="reads:${k}" style="align-items:center"><span class="ck">${icon('CheckBold', { size: 14 })}</span><span class="grow">${face0}</span></button>`;
/** The days since it was approved, newest first: up to four as choices, and past that a date that can't be earlier. */
const when = (s) => {
  const n = since(s); if (!n) return `<p class="t-body b">${L(`Today, ${date(APPROVED)}`, `اليوم، ${date(APPROVED)}`)}</p><p class="t-note mute">${L('It was approved today, so it can’t have gone earlier.', 'اعتُمد اليوم، فلا يمكن أن يكون قد أُرسل قبله.')}</p>`;
  const some = Array.from({ length: Math.min(n + 1, 4) }, (_, i) => iso(day(today(s)) - i));
  return `${choices('day', some.map((d, i) => [d, `${i ? date(d) : L('Today', 'اليوم')}${d === APPROVED ? `<small>${L('the day it was approved', 'يوم اعتماده')}</small>` : ''}`]), s.day ?? today(s), { label: L('Sent on', 'يوم الإرسال') })}${n > 3 ? `<div style="margin-top:16px">${field(L('Another date', 'تاريخ آخر'), `<input inputmode="numeric" placeholder="${L(`${date(APPROVED)} or later`, `${date(APPROVED)} أو بعده`)}">`)}</div>` : ''}`;
};
export const sentPanel = (s, refused = {}) => () => panel({
  title: L('How it was sent', 'تفاصيل الإرسال'),
  body: `<h3 class="t-note b" style="margin:0 0 8px">${L('Sent on', 'يوم الإرسال')}</h3>${when(s)}
  <h3 class="t-note b" style="margin:28px 0 2px">${L('Who else reads it in Almodeer', 'من يقرؤه أيضًا في التطبيق')}</h3><p class="t-note mute" style="margin-bottom:6px">${L('The managers always can, and everyone at Qamar once it is sent.', 'يقرؤه مديرو المشروع دائمًا، ويقرؤه كل من لدى العميل بعد إرساله.')}</p>
  <div class="tries">${reader(s, 'omar', by('OS', 'Omar Saleh', 'us', L('Sponsor', 'الراعي')))}${reader(s, 'team', `<span class="t-note b">${L('Team members', 'أعضاء الفريق')}</span>`, refused.team)}${reader(s, 'watch', `<span class="t-note b">${L('Observers', 'المراقبون')}</span>`, refused.watch)}</div>`,
  foot: `<div class="acts">${second(L('Keep these', 'حفظ التفاصيل'), 'howdone')}</div>`,
});
/** The handlers, to be spread into a page's own. */
export const sentOn = (refused) => ({
  how: (_, a, el) => a.open(sentPanel(a.state, refused?.()), el), day: (v, a) => { a.state.day = v; a.open(sentPanel(a.state, refused?.())); },
  reads: (k, a) => { a.state.reads = { ...a.state.reads, [k]: !a.state.reads?.[k] }; a.open(sentPanel(a.state, refused?.())); }, howdone: (_, a) => { a.close(); a.render(); },
  /** Everyone at the client, from the project's people. A name that isn't there yet is typed. */
  who: (_, a, el) => a.open(() => panel({ title: L('Who did you give it to?', 'إلى من سُلِّم؟'), body: `${choices('nobody', [['salma', by('SR', 'Salma Rahman', 'client', L('Director of digital health', 'مديرة الصحة الرقمية'))]], 'salma', { label: L('People at Qamar', 'الأشخاص لدى العميل') })}<div style="margin-top:20px">${field(L('Someone who isn’t on the project', 'شخص من خارج المشروع'), `<input placeholder="${L('Name and role', 'الاسم والصفة')}">`)}</div>`, foot: `<div class="acts">${second(L('Keep this', 'حفظ'), 'howdone')}</div>` }), el), nobody: () => {},
});
export { env };
