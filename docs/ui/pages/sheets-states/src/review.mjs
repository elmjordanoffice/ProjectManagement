/**
 * The private review of a milestone: what it can teach the project manager, for no one else. A brief. The large thing says what became of the milestone; its proof is one drawing of
 * when the first sign of each thing came, against its own date; then the person's own words and one habit to carry on with.
 * It is never counted, scored or compared, and no other person is judged on it: the rows name work, not people.
 * The words are kept by their own button, which waits until there are some. A habit is kept at the press, each with the rows it is drawn from.
 * state: (none) the milestone that passed · saved, with the words and the habit kept · last, with the habit chosen at the review before · kickoff, one that came four days late and has
 * nothing else to show · none, before the first milestone
 */
import { L, date, typed, phone, env } from '../../../kit/lib/env.mjs';
import { icon, deputyStone } from '../../../kit/lib/html.mjs';
import { go, act, done, lead, pageName, head } from '../../../kit/parts/controls.mjs';
import { TODAY } from '../../../kit/lib/project.mjs';
import { moment } from '../../../kit/sheets-states/moments.mjs';
import { area, input, menuItem, oneOf, notYet } from '../../../kit/sheets-states/parts.mjs';
import { signs, reach } from '../../../kit/sheets-states/draw.mjs';
import { say } from '../../../kit/sheets-states/forms.mjs';

/** What was on the way to the milestone, each against its own date. The sign is in words over the days it took. */
const ROWS = () => [
  { name: 'UX design and clickable prototype', due: '2027-02-10', sign: '2027-03-04', words: L(`<b class="b">At risk</b>, 4 March, 22 days after its date`, `<b class="b">في خطر</b>، 4 مارس، بعد الموعد بـ22 يومًا`) },
  { name: 'Write the solution design document', due: '2027-02-14' }, { name: 'Set up development and test environments', due: '2027-02-21' },
  { name: 'Client review of the design', due: '2027-02-28' }, { name: 'Solution design accepted', due: '2027-03-07', milestone: true }];
/** Each habit the review calls for, with the rows above that call for it, a name to a line. */
const DRAWN = (...names) => { const all = names.map((n) => `<span style="display:block">${typed(n)}</span>`).join(''); return names.length > 1 ? `${L('From two of the rows above', 'من مهمتين أعلاه')}${all}` : `${L('From', 'من')} ${typed(names[0])}`; };
const HABITS = () => [
  ['duty', L('Raise a client’s duty as a risk on the day it is made', 'تسجيل التزام العميل خطرًا في يوم نشوئه'), DRAWN('Client review of the design')],
  ['week', L('Ask for word a week before a review period ends', 'طلب إفادة قبل انتهاء فترة المراجعة بأسبوع'), DRAWN('Solution design accepted')],
  ['two', L('Ask each owner for a check-\u2060in two weeks before a due date', 'طلب تقدير من كل صاحب التزام قبل موعد استحقاقه بأسبوعين'), DRAWN('Write the solution design document', 'Set up development and test environments')]];
const LAST = () => HABITS()[1][1];
const only = () => `<span class="t-note mute" style="display:inline-flex;gap:8px;align-items:center">${icon('LockSimple', { size: 18 })}${L('Only you can see this', 'لا يرى هذه المراجعة أحد غيرك')}</span>`;
/** A page of this set, opened as this one is: the same language and look. */
const to = (page, state) => `${page}.html#${[state && `state=${state}`, ...location.hash.slice(1).split(',').filter((x) => x && !x.startsWith('state='))].filter(Boolean).join(',')}`;
const dots = (style = '') => `<button class="sq"${style ? ` style="${style}"` : ''} data-menu="rmore" aria-haspopup="menu" aria-expanded="false" aria-label="${L('More', 'المزيد')}">${icon('DotsThreeBold', { size: 22 })}</button>`;
const menu = () => `<div class="menu" id="rmore" role="menu" hidden>${menuItem(L('Delete this review', 'حذف هذه المراجعة'), 'none', 'Trash')}</div>`;
const mast = (more) => (phone() ? '' : `<div class="mast"><a class="crumb t-note" href="../today.html">${icon('CaretLeftBold', { size: 14, flip: true })}${L('Today', 'اليوم')}</a><span class="end">${only()}${more ? dots() : ''}</span></div>`);
/** On a phone the review's own menu stands at the end of its name. */
const named = () => (phone() ? `<div class="named t-note"><span class="m5">${L('Your review', 'مراجعتك')}</span>${dots('margin-block:-6px;margin-inline-end:-11px')}</div>` : '');
const which = (name, from, to) => `<p class="t-name" style="margin-top:${phone() ? 14 : 20}px">${typed(name)}</p><p class="t-note mute" style="margin-top:2px">${from}${to ? `${L(', ', '، ')}${to}` : ''}</p>${phone() ? `<p style="margin-top:10px">${only()}</p>` : ''}`;
const written = (s) => (s.typed?.own ?? s.words ?? '').trim();
/** The button is this page's one orange action, and it waits until there is something to keep. */
const keep = (s) => (s.saved ? done(L('Saved today', 'حُفظت اليوم'), 'unkeep', 'keep') : written(s) ? go(L('Save your words', 'حفظ كلماتك'), 'keep') : notYet(L('Save your words', 'حفظ كلماتك'), L('Once there are some.', 'بعد كتابتها.'), { to: 'keep' }));
const own = (s) => `<section class="own1"><div>${area(L('What would you do differently?', 'ما الذي يحسن تغييره في المرة القادمة؟'), s.words ?? '', { rows: phone() ? 3 : 4, name: 'own', help: L('Deputy never reads these words.', 'لا يقرأ النائب هذه الكلمات أبدًا.') })}</div><div class="acts" id="own-acts" style="margin-top:16px">${keep(s)}</div></section>`;
/** One habit to take from it, or none. The last one chosen stands under the heading, so what it was meant to change is remembered before the next is chosen, and it is not offered again. */
const habits = (s) => {
  const items = [...(s.view === 'kickoff' ? [] : HABITS().filter(([k]) => !(s.last && k === 'week'))), ...(s.idea ? [['idea', typed('Ask the client for word a week before each of their reviews ends.', 'en'), `<span style="display:inline-flex;gap:6px;align-items:center">${deputyStone(13)}${L('Suggested by Deputy from the rows above', 'اقتراح النائب من البنود أعلاه')}</span>`]] : []), ['own', L('One of your own', 'عادة بكلماتك'), '']];
  return `<section><div>${head(L('Next time', 'في المرة القادمة'))}<p class="t-note mute bal" style="margin-top:4px;max-width:360px">${s.habit ? L('Kept. It will stand at the top of your next review.', 'حُفظت، وستظهر في أعلى مراجعتك القادمة.') : L('One habit, if you want one. It is kept as you choose it.', 'عادة واحدة، إن رغبت، وتُحفظ عند اختيارها.')}</p>${s.last ? `<p class="t-note mute" style="margin-top:20px">${L('Last time you chose', 'اختيارك في المرة السابقة')}</p><p class="t-body m5 bal" style="max-width:360px">${LAST()}</p>` : ''}</div>
  <div style="margin-top:${env.size === 'desktop' ? 0 : 14}px">${oneOf('habit', L('One habit for next time', 'عادة للمرة القادمة'), items, s.habit)}${s.habit === 'own' ? `<span class="field" style="margin-top:8px">${input({ name: 'mine', label: L('Your own habit', 'عادتك'), hint: L('What you will do next time', 'ما الذي سيتغيّر في المرة القادمة؟'), first: true })}</span>` : ''}
  <div class="acts" style="margin-top:8px">${s.idea || s.view === 'kickoff' ? '' : act(L('Suggest one more', 'اقتراح عادة أخرى'), 'idea', { sm: true })}${s.habit ? act(L('Choose none', 'دون عادة'), 'habit:', { sm: true }) : ''}</div></div></section>`;
};
const quietRow = (name, note, href) => `<ul class="rows"><li><a class="row" href="${href}"><span class="grow"><span class="m5 nm" style="display:block">${name}</span><span class="t-note mute" style="display:block">${note}</span></span>${icon('CaretRightBold', { size: 14, flip: true, cls: 'car' })}</a></li></ul>`;
/** The end of the page, quiet and on its own ground: the questions decided on the way, whose answer is given on the decision's own page, and the other reviews, the newest first. */
const foot = (s) => { const other = s.view === 'kickoff' ? ['Solution design accepted', L(`Passed its date, ${date('2027-03-07')}`, `تجاوز موعده، ${date('2027-03-07')}`), ''] : ['Project kick-off', L(`Done ${date('2027-01-21')}, 4 days after its date`, `أُنجز في ${date('2027-01-21')}، بعد موعده بـ4 أيام`), 'kickoff'];
  return `<section class="wrap band foot2"><div class="in"><div class="two2">${s.view === 'kickoff' ? '' : `<section><h2 class="t-name">${L('How your decisions turned out', 'نتائج قراراتك')}</h2>${quietRow(typed('How do we run the client’s design review?'), L(`Decided ${date('2027-02-24')}, to look back on today`, `بُتّ فيه في ${date('2027-02-24')}، ومراجعته اليوم`), to('decision', 'back'))}</section>`}<section><h2 class="t-name">${L('Your other reviews', 'مراجعاتك الأخرى')}</h2>${quietRow(typed(other[0]), other[1], to('review', other[2]))}</section></div></div></section>`; };
/** Your words stand beside the large thing, under the lock, so what is asked of you is on the first screen; what the project recorded follows them. */
const opening = (s, lines, name, from, to, more = '') => `${mast(true)}<div class="open1"><div>${named()}${lead(lines)}${which(name, from, to)}${more}</div>${own(s)}</div>`;
function late(s) {
  return `<section class="wrap"><div class="in">${opening(s, say('review', 'passed'), 'Solution design accepted', L(`Due ${date('2027-03-07')}`, `كان موعده ${date('2027-03-07')}`), L(`looking back to ${date('2027-01-21')}`, `والمراجعة منذ ${date('2027-01-21')}`))}
    <section style="margin-top:${phone() ? 44 : 64}px">${head(L('When the first sign came', 'متى ظهرت أول إشارة'))}<p class="t-note mute" style="margin-top:4px;max-width:560px">${L('A sign is a check-\u2060in of At risk, or a risk raised. Each is set against its own due date.', 'الإشارة تقدير «في خطر» أو خطر مُسجّل، مقارنةً بموعد كل مهمة.')}</p><div data-draw="signs" style="margin-top:20px"></div>
    <p class="t-body m5" style="margin-top:14px">${L('No sign came for the other four.', 'لم تظهر إشارة على الأربعة الأخرى.')}</p>
    <p class="t-note mute" style="margin-top:6px"><span class="st2"><i style="width:28px;height:14px;border-radius:5px;background:var(--fill);flex:none"></i>${L('two weeks before the date', 'الأسبوعان السابقان للموعد')}</span></p></section>
    <div class="next1">${habits(s)}</div></div></section>${foot(s)}${menu()}`;
}
/** One that went nearly as planned has no rows to draw: its own date and the day it was held are the whole of it. */
function kickoff(s) {
  return `<section class="wrap"><div class="in">${opening(s, say('review', 'late', { n: 4 }), 'Project kick-off', L(`Looking back to ${date('2027-01-10')}`, `المراجعة منذ ${date('2027-01-10')}`), '', `<div data-draw="held" style="margin-top:28px;max-width:440px"></div>`)}
    <div class="next1">${habits(s)}</div></div></section>${foot(s)}${menu()}`;
}
function none() {
  return `<section class="wrap"><div class="in">${mast()}${pageName(L('Your review', 'مراجعتك'))}${lead(say('review', 'none'))}${env.rtl ? `<p class="t-name" style="margin-top:20px">${typed('Project kick-off')}</p><p class="t-body mute" style="margin-top:2px">تُفتح المراجعة عند إنجازه أو بعد موعده.</p>` : `<p class="t-body mute" style="margin-top:14px;max-width:460px">It opens when ${typed('Project kick-off')} is reached or passes its date.</p>`}${phone() ? `<p style="margin-top:14px">${only()}</p>` : ''}<div data-draw="until" style="margin-top:36px;max-width:560px"></div><div class="acts" style="margin-top:20px">${act(L('Open the Schedule', 'فتح الجدول الزمني'), '#')}</div></div></section>`;
}
export default moment({
  title: ['Your review', 'مراجعتك'], state: (o) => ({ view: o.state === 'kickoff' ? 'kickoff' : o.state === 'none' ? 'none' : 'late', last: o.state === 'last', saved: o.state === 'saved', words: o.state === 'saved' ? 'Ask for the hosting form in the first week.' : '', habit: o.state === 'saved' ? 'two' : '' }),
  frame: (s) => ({ space: 'today', count: 4, back: ['today', L('Today', 'اليوم'), null, '../today.html'], ...(s.view === 'none' ? { count: 0, drafts: 0, early: true, today: '2027-01-12' } : {}) }), render: (s) => ({ late, kickoff, none })[s.view](s),
  draw: { signs: (w) => signs(w, { rows: ROWS(), from: '2027-01-21', to: TODAY }), held: (w) => reach(w, { start: '2027-01-10', due: '2027-01-17', on: '2027-01-21', words: [L('Its date', 'موعده'), L('Held', 'يوم انعقاده')] }), until: (w) => reach(w, { start: '2027-01-10', due: '2027-01-17', today: '2027-01-12', words: [typed('Project kick-off')] }) },
  /* Only the button's own place is drawn again while words are typed, so the field keeps its cursor. */
  listen: { input: (e, a) => { if (e.target.dataset?.field !== 'own') return; a.state.typed = { ...a.state.typed, own: e.target.value }; a.state.saved = false; const box = document.getElementById('own-acts'); const html = keep(a.state); if (box && box.dataset.now !== String(!!written(a.state))) { box.innerHTML = html; box.dataset.now = String(!!written(a.state)); } } },
  on: { habit: (k, a) => { a.state.habit = k; a.render(); a.land(k === 'own' ? 'mine' : `habit:${k || 'duty'}`); a.tell(k ? L('Kept', 'حُفظت') : L('No habit chosen', 'دون عادة')); }, idea: (_, a) => { a.state.idea = true; a.render(); a.land('habit:idea'); }, keep: (_, a) => { if (!written(a.state)) { document.querySelector('[data-field=own]')?.focus(); return; } a.state.words = written(a.state); a.state.saved = true; a.render(); a.land('keep'); a.tell(L('Saved', 'حُفظت')); }, unkeep: (_, a) => { a.state.saved = false; a.render(); a.land('keep'); } },
});
