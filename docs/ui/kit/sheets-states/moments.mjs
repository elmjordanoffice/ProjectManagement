/**
 * The frame these moments happen in, and the three that open from anywhere: the project switcher, Deputy's panel, and search with Ask. A page of this set is `moment(page)`:
 * the kit's shell with its search, Deputy and menus answering, for whoever is signed in (`who`), or with no shell at all (`alone`) for sign-in and an invitation.
 */
import { shell, menus, DRAFTS } from '../shell.mjs';
import { L, env, keep, phone, typed, shortDate, date, count, late, between } from '../lib/env.mjs';
import { icon, deputyStone } from '../lib/html.mjs';
import { act, go, done, src, second } from '../parts/controls.mjs';
import { face, stone } from '../draw/marks.mjs';
import { NAME, GOLIVE, TODAY } from '../lib/project.mjs';
import { sheet, fold, area, inPanel, writing, typeAlong, rulerListen, rulerKeys, rulerOn } from './parts.mjs';
import { projectLine, calAt } from './draw.mjs';

export const WHO = { layla: ['LH', 'Layla Haddad', 'layla@sarab.example'], yousef: ['YK', 'Yousef Karim', 'yousef@sarab.example'], omar: ['OS', 'Omar Saleh', 'omar@sarab.example'] };
/** Links in the reference pages stand one folder up from this set. */
const up = (html) => html.replace(/href="(today|plan|rehearsal|risks|report)\.html/g, 'href="../$1.html');

/* ------------------------------------------------------------------ the project switcher and the account menu */
/** The words under a line stand in the order of its marks, so the date that comes first is read first. */
const PROJECTS = () => { const due = (d) => L(`${shortDate(d)} in the contract`, `${shortDate(d)} في العقد`); return [
  { name: NAME, here: true, state: 'risk', word: L('At risk', 'معرّض للخطر'), line: { start: '2027-01-10', due: GOLIVE.due, likely: GOLIVE.pace }, says: [due(GOLIVE.due), `<span class="latew m5">${L(`${shortDate(GOLIVE.pace)} at the pace so far`, `${shortDate(GOLIVE.pace)} بالوتيرة الحالية`)}</span>`] },
  { name: 'Wadi Ghaim refill app', state: 'done', word: L('On track', 'في المسار الصحيح'), line: { start: '2027-01-03', due: '2027-07-29', likely: '2027-07-15' }, says: [L(`${shortDate('2027-07-15')} if the rest goes to plan`, `${shortDate('2027-07-15')} إن سار الباقي حسب الخطة`), due('2027-07-29')] },
]; };
/**
 * Every project with its own small line, all of them on one calendar with today at one place, so they can be compared: what has passed, the contract's date, and where each is heading.
 * The menu opens over the head it was opened from, so the open project's dates stand once. Past seven projects the list keeps the open one and those that need a look, and "All projects"
 * holds the rest. The finished ones are one row, since nobody switches to them by the day.
 */
export const switcher = () => { const all = PROJECTS(); const w = Math.min(392, env.width - 16) - 48; const cal = [all.map((p) => p.line.start).sort()[0], all.flatMap((p) => [p.line.due, p.line.likely]).sort().at(-1)]; const x = calAt(w, cal);
  return `<div class="menu wide" id="projects" role="menu" aria-label="${L('Projects', 'المشاريع')}" hidden><div class="mcal"><span class="t-small b todayw" aria-hidden="true" style="margin-inline-start:${Math.max(0, x - 19 * env.scale)}px">${L('Today', 'اليوم')}</span></div>${all.map((p) => `<a href="#" role="menuitem" class="prow"${p.here ? ' aria-current="true"' : ''}><span class="pl"><span class="nm">${typed(p.name)}</span><span class="t-small m5 end st1">${stone(p.state)}${p.word}</span>${p.here ? icon('CheckBold', { size: 14 }) : ''}</span>${projectLine(w, { ...p.line, cal })}<span class="t-small mute pl"><span>${p.says[0]}</span><span class="end">${p.says[1]}</span></span></a>`).join('')}
  <a href="#" role="menuitem">${icon('ClockCounterClockwise')}<span class="grow">${L('Finished', 'المشاريع المنتهية')}</span><span class="t-small mute">1</span></a><hr>
  <a href="#" role="menuitem">${icon('SquaresFour')}${L('All projects', 'كل المشاريع')}</a><a href="new-project.html${location.hash.replace(/state=\w+,?/, '')}" role="menuitem">${icon('PlusBold', { size: 18 })}${L('New project', 'مشروع جديد')}</a><hr>
  <a href="settings.html#state=project" role="menuitem">${icon('GearSix')}${L('Settings of this project', 'إعدادات هذا المشروع')}</a><a href="#" role="menuitem">${icon('Buildings')}${typed('Sarab Systems')}</a></div>`; };
/** Whether the appearance follows the device: the same three choices here and in Settings. */
export const looks = () => [['auto', L('As the device', 'حسب الجهاز')], ['light', L('Light', 'فاتح')], ['dark', L('Dark', 'داكن')]];
const account = (who) => { const [, name, mail] = WHO[who]; const row = (on, words, attr, lang) => `<button role="menuitemradio" aria-checked="${on}" ${on ? 'data-do="none"' : attr}${lang ? ` lang="${lang}"` : ''}><span class="grow">${words}</span>${on ? icon('CheckBold', { size: 14 }) : ''}</button>`; const part = (label, rows) => `<div role="group" aria-label="${label}"><p class="t-small mute mhead">${label}</p>${rows.join('')}</div>`; return `<div class="menu" id="account" role="menu" aria-label="${name}" hidden><div class="mwho"><b class="b">${typed(name)}</b><span class="t-small mute">${typed(mail)}</span></div><hr>
  ${part(L('Appearance', 'المظهر'), looks().map(([k, words]) => row(env.look === k, words, k === 'auto' ? 'data-do="none"' : 'data-look')))}<hr>${part(L('Language', 'اللغة'), [row(env.lang === 'en', 'English', 'data-lang', 'en'), row(env.lang === 'ar', 'العربية', 'data-lang', 'ar')])}<hr>
  <a href="settings.html" role="menuitem">${icon('GearSix')}${L('Settings', 'الإعدادات')}</a><a href="sign-in.html" role="menuitem">${icon('SignOut', { flip: true })}${L('Sign out', 'تسجيل الخروج')}</a></div>`; };

/** The kit's shell, for whoever is signed in, with this set's menus and its search and Deputy answering. */
export function frame(p, body) {
  asks = p.asks;
  const who = p.who ?? 'layla'; const [ini, name] = WHO[who]; let bars = shell(p, '\u0001').replace(menus(), `${switcher()}${account(who)}`);
  if (who !== 'layla') bars = bars.replaceAll('>LH<', `>${ini}<`).replaceAll('LH, Layla Haddad', `${ini}, ${name}`).replace(typed('Layla Haddad'), typed(name));
  bars = bars.replaceAll(' data-deputy', ' data-do="deputy" data-key="deputy"').replace('<button class="find"', '<button class="find" data-do="find" data-key="find"').replace(new RegExp(`<button class="sq" aria-label="${L('Search', 'بحث')}"`), (m) => `${m} data-do="find" data-key="find"`);
  /* The contract, the budget, What if, the rehearsal room, health and what the sponsor sees are the managers' pages: nobody else's list holds them. */
  if (who !== 'layla') bars = bars.replace(new RegExp(`<a [^>]*class="sub[^>]*>(${[L('Contract', 'العقد'), L('Budget', 'الميزانية'), L('What', 'ماذا') + '\u00a0' + L('if', 'لو'), L('Rehearsal room', 'غرفة التمرين'), L('Project health', 'صحة المشروع'), L('What the sponsor sees', 'ما يراه الراعي')].join('|')})[^<]*</a>`, 'g'), '');
  if (p.back?.[3]) bars = bars.replace(/href="#"( class="sq" style="margin-inline-start:-14px")/, `href="${p.back[3]}"$1`);
  return up(bars.replace('\u0001', body));
}

/* ------------------------------------------------------------------ Deputy's panel */
/** What Deputy drafted and nobody has judged yet. Each is the words themselves with where they come from, so what is to be judged is on the panel and not behind it. Past ten the panel shows ten and says how many more. */
export const WAIT = () => { const about = L('About', 'المهمة المعنية'); return [
  { id: 'issue', kind: L('An issue', 'مشكلة'), as: L('an issue', 'مشكلة'), words: 'The booking flow needs a further design round with the clinicians.', by: L(`${typed('Dana Yassin')}’s check-in, ${date('2027-03-04')}`, `تقدير ${typed('Dana Yassin')}، ${date('2027-03-04')}`), quote: 'The booking flow needs <mark>another round</mark> with the clinicians.', facts: () => [[L('Owner', 'المسؤول'), typed('Dana Yassin')], [about, typed('UX design and clickable prototype')]] },
  { id: 'need', kind: L('A dependency', 'اعتمادية'), as: L('a dependency', 'اعتمادية'), words: 'The interface specification of the hospital information system.', by: L(`${typed('Yousef Karim')}’s comment, ${date('2027-03-08')}`, `تعليق ${typed('Yousef Karim')}، ${date('2027-03-08')}`), quote: 'Section 5, the integration design, is half written. It needs <mark>the interface specification of the hospital information system</mark>.', facts: () => [[L('We wait for', 'ننتظرها من'), typed('Qamar Health Cluster')], [about, typed('Write the solution design document')]] },
  { id: 'lesson', kind: L('A lesson', 'درس'), as: L('a lesson', 'درسًا'), words: 'Solution design accepted was due on 7 March (Annex B, M2) and was not accepted by then.', by: L(`The milestone and ${src('M2')}`, `المعلَم و${src('M2')}`), quote: '', facts: () => [] },
]; };
/** What Deputy did, by day: the day is said once over its own rows. */
const LOG = () => [[L('Today', 'اليوم'), [[L('Answered your question about hosting', 'إجابة سؤالك عن الاستضافة'), ''], [L('Drafted a progress update for Yousef', 'صياغة تحديث عن تقدّم المهمة'), L('Kept 1', 'اعتُمد 1')], [L('Drafted the words of a report', 'صياغة نص تقرير'), L('Kept 6, dropped 1', 'اعتُمد 6 وحُذف 1')], [L('Drafted the registers', 'صياغة السجلات'), L('Kept 10, dropped 11', 'اعتُمد 10 وحُذف 11')], [L('Gave a second opinion on the charter', 'رأي ثانٍ في الميثاق'), L('Kept 2', 'اعتُمد 2')], [L('Read the documents', 'قراءة المستندات'), L('Kept 40', 'اعتُمد 40')]]]];
/** The questions stand under "about this page" only where the page gives its own; anywhere else they are about the project, and say so. */
let asks = null; const PROJECT_ASKS = [['What is late, and what waits on it?', 'ما المتأخر، وما الذي ينتظره؟'], ['What does the contract say about delay?', 'ماذا يقول العقد عن التأخير؟']];
const askFoot = () => `${writing({ label: L('Ask Deputy', 'سؤال النائب'), hint: L('Ask about the project', 'سؤال عن المشروع'), send: L('Ask', 'سؤال'), to: 'find:ask', ask: true, name: 'askq' })}<p class="t-small mute">${L('Nothing is sent or changed until you approve it.', 'لا يُرسل شيء ولا يتغيّر قبل موافقتك.')}</p>`;
export function deputy(s) {
  const drafts = WAIT(); const open = drafts.find((d) => d.id === s.draft); const settled = s.settled ?? {};
  if (open) {
    const was = settled[open.id];
    return sheet({ title: open.kind, cls: 'dp', back: ['draft', L('Deputy', 'النائب')], body: `${s.editing ? area('', open.words, { rows: 4, hint: L('The words', 'النص'), name: 'draftwords' }) : `<button class="dwords" data-do="edit" data-key="edit"><span class="sr">${L('Change the words', 'تعديل النص')}: </span><span class="t-name" lang="en" dir="ltr">${keep(open.words)}</span>${icon('PencilSimple', { size: 18, cls: 'mute' })}</button>`}
      <div class="proof"><p class="t-note mute">${L('From', 'من')} ${open.by}</p>${open.quote ? `<p class="quote said1" lang="en" dir="ltr">${open.quote}</p>` : ''}</div>${open.facts().map(([a, b]) => `<div class="fact1"><span class="t-note mute">${a}</span><button class="val1" data-do="none"><span class="m5">${b}</span>${icon('CaretDownBold', { size: 12, cls: 'mute' })}</button></div>`).join('')}`,
    foot: was ? `<div class="acts">${done(was === 'yes' ? L(`Recorded as ${open.as}`, `سُجّلت بوصفها ${open.as}`) : L('Set aside', 'استُبعدت'), `unsettle:${open.id}`, `settle:${open.id}/yes settle:${open.id}/no`)}</div>${nextOf(drafts, settled, open)}` : `<div class="acts">${go(L(`Record as ${open.as}`, `تسجيلها ${open.as}`), `settle:${open.id}/yes`)}${act(L('Set aside', 'استبعادها'), `settle:${open.id}/no`)}</div><p class="t-small mute">${L('Deputy drafted this. You record it in your own name.', 'صاغها النائب، وتُسجَّل باسمك.')}</p>` });
  }
  const left = drafts.filter((d) => !settled[d.id]); const none = s.nothing || !left.length; const n = none ? 0 : left.length + 1; const car = icon('CaretRightBold', { size: 14, flip: true, cls: 'car' }); const most = 10;
  const list = none ? `<div class="calm">${stone('done')}<p class="t-body m5">${L('Nothing waits for you', 'لا شيء ينتظرك')}</p></div>` : `<h3 class="t-note b">${L('Drafted for you', 'ما أعدّه النائب لك')} <span class="num">${n}</span></h3><ul class="rows">${left.slice(0, most).map((d) => `<li><button class="row" data-do="draft:${d.id}" data-key="draft:${d.id}"><span class="grow"><span class="t-small mute" style="display:block">${d.kind}</span><span class="m5 dl" lang="en" dir="ltr">${keep(d.words)}</span></span>${car}</button></li>`).join('')}${left.length > most ? `<li>${act(L(`${left.length - most} more`, `${left.length - most} غيرها`), 'none', { sm: true })}</li>` : ''}<li><a class="row" href="#"><span class="grow"><span class="t-small mute" style="display:block">${L('Second opinion on the charter', 'رأي ثانٍ في الميثاق')}</span><span class="m5" style="display:block">${L('3 points to answer', '3 ملاحظات بانتظار الرد')}</span></span>${car}</a></li></ul>`;
  const ask = `<section style="margin-top:26px"><h3 class="t-note b">${asks ? L('Ask about this page', 'أسئلة عن هذه الصفحة') : L('Ask about the project', 'أسئلة عن المشروع')}</h3><ul class="rows">${(asks ?? PROJECT_ASKS).map(([e, a]) => `<li><button class="row" data-do="find:ask"><span class="grow m5">${L(e, a)}</span>${car}</button></li>`).join('')}</ul></section>`;
  return sheet({ title: L('Deputy', 'النائب'), cls: 'dp', mark: deputyStone(22), body: `${list}${ask}
    <div style="margin-top:18px">${fold('log', L('What Deputy did', 'ما أنجزه النائب'), L('Last today', 'آخره اليوم'), s.fold?.log, `${LOG().map(([d, rows]) => `<h4 class="t-small mute">${d}</h4><ul class="rows log">${rows.map(([w, k]) => `<li class="t-note"><span class="grow">${w}</span>${k ? `<span class="mute" style="text-align:end">${k}</span>` : ''}</li>`).join('')}</ul>`).join('')}${act(L('All of it', 'السجل كاملًا'), '#', { sm: true })}`)}</div>`, foot: askFoot() });
}
const nextOf = (all, settled, now) => { const n = all.find((d) => d !== now && !settled[d.id]); return n ? `<div class="acts">${second(L('Next draft', 'المسودة التالية'), `draft:${n.id}`)}</div>` : ''; };
const deputyOn = {
  deputy: (_, a, el) => { a.state.draft = null; a.open(() => deputy(a.state), el); },
  draft: (id, a) => { a.state.draft = id || null; a.state.editing = false; if (!a.state.panel) a.open(() => deputy(a.state)); else a.render(); document.querySelector('.panel h2')?.focus({ preventScroll: true }); },
  edit: (_, a) => { a.state.editing = true; a.render(); document.querySelector('[data-field=draftwords]')?.focus(); },
  settle: (v, a) => { const [id, how] = v.split('/'); a.state.settled = { ...a.state.settled, [id]: how }; a.state.editing = false; a.render(); a.land(`settle:${id}/${how}`); a.tell(how === 'yes' ? L('Recorded', 'سُجّلت') : L('Set aside', 'استُبعدت')); },
  unsettle: (id, a) => { const was = a.state.settled[id]; a.state.settled = { ...a.state.settled, [id]: null }; a.render(); a.land(`settle:${id}/${was}`); a.tell(L('Undone', 'تُراجع عنه')); },
};

/* ------------------------------------------------------------------ search, and Ask */
/** One result: what it is by name, then on the line under it its state in words, whose it is and what kind of thing it is. A stone never stands without its word. */
const hit = (mark, name, says, o = {}) => { const on = !!o.on && !phone(); return `<li role="none"><a class="hit${on ? ' on' : ''}" role="option" aria-selected="${on}" href="${o.to ?? '#'}"${o.do ? ` data-do="${o.do}"` : ''}><span class="hm">${mark}</span><span class="grow"><span class="hn${o.quiet ? ' quiet' : ''}">${name}</span>${says?.length ? `<span class="t-note mute" style="display:block">${says.filter(Boolean).join(' · ')}</span>` : ''}</span>${o.end ?? ''}</a></li>`; };
/** The words round the match and never before it: a long passage begins two or three words ahead of the word that was searched, so every result shows why it is there. */
export const around = (text, q, room = 96) => { const at = text.toLowerCase().indexOf(q.toLowerCase()); if (text.length <= room || at < 0) return text; const from = at < room * 0.5 ? 0 : text.lastIndexOf(' ', at - 24) + 1; const to = text.length <= from + room ? text.length : text.lastIndexOf(' ', Math.max(from + room, at + q.length)); return `${from ? '…' : ''}${text.slice(from, to)}${to < text.length ? '…' : ''}`; };
const lit = (text, q) => `<bdi lang="en">${q ? around(text, q).replace(new RegExp(`(${q})`, 'ig'), '<b class="hl">$1</b>') : text}</bdi>`;
const ic = (n) => icon(n, { cls: 'mute' });
const group = (h, items) => (items.length ? `<section role="group" aria-label="${h}"><p class="t-note b hh" aria-hidden="true">${h}</p><ul role="none">${items.join('')}</ul></section>` : '');
const ASKED = { en: 'How long did Qamar take to approve hosting?', ar: 'كم استغرق اعتماد Qamar لبيئة الاستضافة؟' };
const REFUSED = { en: 'Who on the team is the slowest?', ar: 'من الأبطأ في الفريق؟' };
export const QUESTIONS = { ask: ASKED, refused: REFUSED };
const isQuestion = (q) => /[?؟]\s*$/.test(q) || /^(who|what|when|which|how|why|كم|من|ما|متى|أي|كيف|لماذا|هل)\s/i.test(q);
const askRow = (q, on) => hit(deputyStone(18), L(`Ask Deputy: ${typed(q, env.lang)}`, `سؤال النائب: ${typed(q, env.lang)}`), null, { on, do: 'ask', end: phone() ? icon('CaretRightBold', { size: 14, flip: true, cls: 'car' }) : `<kbd dir="ltr" class="keys">↵</kbd>` });
const lateSaid = (n) => `<b class="b latew">${late(n)}</b>`; const needs = () => `<b class="b">${L('Needs attention', 'بحاجة إلى انتباه')}</b>`;
function results(s) {
  const q = (s.q ?? '').trim();
  if (s.answer) return `<section aria-label="${L('The answer', 'الإجابة')}">${answer(s)}</section>`; const list = (html) => `<div role="listbox" id="found" aria-label="${L('Results', 'النتائج')}">${html}</div>`; const kind = { risk: L('Risk <bdi>R1</bdi>', 'خطر <bdi>R1</bdi>'), task: L('Task', 'مهمة'), decision: L('Decision', 'قرار') };
  if (!q) return list(`${group(L('Opened lately', 'فُتح مؤخرًا'), [hit(stone('risk'), lit('The production environment is late because hosting is not approved.'), [needs(), typed('Yousef Karim'), kind.risk], { on: true }), hit(stone('late'), lit('Write the solution design document'), [lateSaid(24), typed('Yousef Karim'), kind.task]), hit(ic('Scales'), lit('How do we run the client’s design review?'), [L('To look back on today', 'للمراجعة اليوم'), kind.decision])])}
    ${group(L('Your last questions', 'أسئلتك الأخيرة'), [hit(deputyStone(18), L('When is go-live due?', 'ما موعد التشغيل في العقد؟'), [L('Asked today', 'سؤال اليوم')], { do: 'ask' })])}
    ${group(L('Do', 'إجراءات'), [hit(ic('Warning'), L('Add a risk', 'إضافة خطر'), null, { to: 'add-risk.html' }), hit(ic('Scales'), L('Add a question to decide', 'إضافة سؤال للبتّ فيه'), null, { to: 'decision.html#state=add' }), hit(ic('UserPlus'), L('Invite someone', 'دعوة شخص'), null, { to: 'invite.html' }), hit(ic('ListBullets'), L('Every action', 'كل الإجراءات'), [L('Add a task, a milestone or a document, prepare a meeting, and 8 more', 'إضافة مهمة أو معلَم أو مستند، والتحضير لاجتماع، و8 إجراءات أخرى')])])}`);
  if (/^hosting/i.test(q)) return list(`${group(L('Records', 'السجلات'), [hit(stone('risk'), lit('The production environment is late because hosting is not approved.', q), [needs(), typed('Yousef Karim'), kind.risk], { on: true, quiet: true }), hit(stone('risk'), lit('The client’s written approval of the hosting company.', q), [`${needs()}${L(', no owner', '، بلا مسؤول')}`, L(`needed by ${date('2027-03-15')}`, `مطلوبة بحلول ${date('2027-03-15')}`), L('Dependency <bdi>D1</bdi>', 'اعتمادية <bdi>D1</bdi>')], { quiet: true }), hit(face('RA', 'vendor', 'small'), lit('Rami Aoun'), [L(`Account manager, ${lit('Bayan Hosting', q)}`, `مدير الحساب، ${lit('Bayan Hosting', q)}`)]), hit(ic('Buildings'), lit('Bayan Hosting', q), [L('Company', 'شركة')], { quiet: true })])}
    ${group(L('In the documents', 'في المستندات'), [hit(ic('FileText'), `<span lang="en" dir="ltr">“${lit('The production environment will be hosted by Bayan Hosting in its Riyadh data centre', 'hosted|hosting')}”</span>`, [L('Annex B, B.4', 'الملحق B، البند B.4')], { quiet: true }), hit(ic('FileText'), `<span lang="en" dir="ltr">“${lit('The Supplier may use a hosting subcontractor approved in writing by the Client.', q)}”</span>`, [L('Clause 11.2', 'البند 11.2')], { quiet: true }), hit(ic('ListBullets'), L('3 more passages', '3 مقاطع أخرى'))])}
    <ul role="none" style="margin-top:8px">${askRow(q)}</ul>`);
  return `<p class="t-body b" style="padding:14px 12px 4px">${isQuestion(q) ? '' : L(`Nothing here mentions “${typed(q, env.lang)}”`, `لا نتائج عن «${typed(q, env.lang)}»`)}</p>${list(`<ul role="none">${askRow(q, true)}</ul>`)}${isQuestion(q) || s.scope === 'all' ? '' : `<div class="acts" style="padding:4px 12px">${act(L('Search all my projects', 'البحث في كل مشاريعي'), 'scope:all', { sm: true })}</div>`}`;
}
/** The answer: its sentences large, each with the record it rests on straight after it, then those records with their own words. The question stands once, in the field over it. */
function answer(s) {
  if (s.answer === 'wait') return `<div class="ans"><p class="t-note mute" style="display:flex;gap:10px;align-items:center"><i class="spin ink"></i>${L('Reading 2 sources', 'تجري قراءة مصدرين')}</p></div>`;
  if (s.answer === 'no') return `<div class="ans"><p class="t-title">${L('Almodeer doesn’t compare people', 'لا يقارن التطبيق بين الأشخاص')}</p><p class="t-body mute" style="margin-top:8px">${L('It can say what is late and what waits on it.', 'ويمكنه بيان ما تأخّر وما ينتظره.')}</p><div class="acts" style="margin-top:14px">${second(L('Ask what is late', 'السؤال عمّا تأخّر'), 'ask')}</div></div>`;
  const cite = (n, k, t) => `<li><button class="cite" data-src="${k}" aria-haspopup="dialog"><b class="num">${n}</b><span class="grow"><span class="quote" lang="en" dir="ltr" style="display:block">“${t[0]}”</span><span class="t-note mute" style="display:block;margin-top:2px">${t[1]}</span></span>${icon('CaretRightBold', { size: 14, flip: true, cls: 'car' })}</button></li>`;
  return `<div class="ans"><p class="anstext">${L('The agreement gave Qamar <b>ten working days</b>, about two weeks, to approve the hosting.<sup>1</sup> The approval came <b>seven weeks</b> after the request.<sup>2</sup>', 'منحت الاتفاقية العميل <b>عشرة أيام عمل</b>، أي نحو أسبوعين، لاعتماد الاستضافة.<sup>1</sup> وجاء الاعتماد بعد <b>سبعة أسابيع</b> من الطلب.<sup>2</sup>')}</p>
    <ol class="cites">${cite(1, 'lesson', ['approve the hosting environment within ten working days', L(`Clause 4.1, ${typed('Qamar lab results app')}`, `البند 4.1، ${typed('Qamar lab results app')}`)])}${cite(2, 'lesson', ['approved the hosting environment seven weeks after our request', L(`Lesson, 23 November 2026, ${typed('Qamar lab results app')}`, `درس، 23 نوفمبر 2026، ${typed('Qamar lab results app')}`)])}</ol>
    <div class="acts" style="margin-top:12px">${s.rated ? done(L('Thank you, noted', 'سُجّل رأيك'), 'unrate', 'rate1:yes rate1:no') : `${act(L('It helped', 'إجابة مفيدة'), 'rate1:yes', { sm: true })}${act(L('Something is wrong', 'فيها خطأ'), 'rate1:no', { sm: true })}`}${act(L('Remove the question', 'إزالة السؤال'), 'clearq', { sm: true })}</div></div>`;
}
/**
 * Search belongs to no page, so it is the one thing that stands in the middle, over a dimmed page at every width. On a phone it is the whole screen, with the keyboard under it. A question
 * that is being answered may be long, so its field grows to hold all of it.
 */
export const finder = (s) => {
  const all = s.scope === 'all'; const placeholder = L('Search, or ask a question', 'بحث، أو سؤال'); const q = (s.q ?? '').replace(/"/g, '&quot;'); const common1 = `data-ask data-q dir="auto" aria-label="${placeholder}" placeholder="${placeholder}" enterkeyhint="search"`;
  return `<div class="scrim show" data-close></div><section class="panel finder" role="dialog" aria-modal="true" aria-label="${L('Search', 'بحث')}" tabindex="-1"><h2 class="sr" tabindex="-1">${L('Search', 'بحث')}</h2>
    <div class="fhead">${icon('MagnifyingGlass', { size: 22, cls: 'mute' })}${s.answer ? `<textarea rows="1" ${common1}>${q}</textarea>` : `<input ${common1} role="combobox" aria-expanded="true" aria-controls="found" value="${q}" autocomplete="off">`}${s.q ? `<button class="sq x1" data-do="clearq" aria-label="${L('Clear', 'مسح')}">${icon('XBold', { size: 16 })}</button>` : ''}<button class="act sm" data-close>${L('Close', 'إغلاق')}</button></div>
    <div class="fscope seg" role="group" aria-label="${L('Where to look', 'نطاق البحث')}">${[['project', L('This project', 'هذا المشروع')], ['all', L('All my projects', 'كل مشاريعي')]].map(([k, w]) => `<button aria-pressed="${(k === 'all') === all}" data-do="scope:${k}" data-key="scope:${k}"><span>${w}</span></button>`).join('')}</div>
    <div class="inner" id="hits">${results(s)}</div>
    <footer class="t-small mute">${s.answer ? `<span>${s.answer === 'no' ? L('Answers come from the project’s records only.', 'الإجابات من سجلات المشروع فقط.') : L('2 sources you can read. Deputy can be wrong.', 'من مصدرين يمكنك قراءتهما. وقد يخطئ النائب.')}</span>` : `<span class="keys"><kbd dir="ltr">↑ ↓</kbd> ${L('to move', 'للتنقل')}</span><span class="keys"><kbd dir="ltr">↵</kbd> ${L('to open', 'للفتح')}</span><span class="keys"><kbd dir="ltr">esc</kbd> ${L('to close', 'للإغلاق')}</span>`}</footer></section>`;
};
const findOn = {
  find: (v, a, el) => { if (v === 'ask') { a.state.q = QUESTIONS.ask[env.lang]; a.state.answer = 'yes'; a.state.scope = 'all'; } else Object.assign(a.state, { q: '', answer: null }); a.open(() => finder(a.state), el); document.querySelector('.finder [data-q]')?.focus(); },
  scope: (v, a) => { a.state.scope = v; a.render(); }, ask: (_, a) => { a.state.answer = /slowest|الأبطأ/.test(a.state.q ?? '') ? 'no' : 'yes'; if (a.state.answer === 'yes') { a.state.q = QUESTIONS.ask[env.lang]; a.state.scope = 'all'; } a.render(); a.tell(L('Answered', 'وصلت الإجابة')); },
  clearq: (_, a) => { a.state.q = ''; a.state.answer = null; a.state.rated = null; a.render(); document.querySelector('.finder [data-q]')?.focus(); }, rate1: (v, a) => { a.state.rated = v; a.render(); a.land(`rate1:${v}`); }, unrate: (_, a) => { const was = a.state.rated; a.state.rated = null; a.render(); a.land(`rate1:${was}`); },
};
const typing = (e, a) => { if (!e.target.matches?.('[data-q]')) return; a.state.q = e.target.value; a.state.answer = null; const box = document.getElementById('hits'); if (box) box.innerHTML = results(a.state); };
const moving = (e) => { if (!e.target.matches?.('[data-q]') || !/^Arrow(Up|Down)$|^Enter$/.test(e.key)) return false; const all = [...document.querySelectorAll('.finder .hit')]; const at = all.findIndex((x) => x.classList.contains('on')); if (e.key === 'Enter') { all[at]?.click(); return true; } e.preventDefault(); const n = all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]; all.forEach((x) => { x.classList.toggle('on', x === n); x.setAttribute('aria-selected', String(x === n)); }); n?.scrollIntoView({ block: 'nearest' }); return true; };

/* ------------------------------------------------------------------ a page of this set */
/** Folds, a menu's own items and what every page here can do. */
const common = { ...deputyOn, ...findOn, ...rulerOn, none: () => {}, missing: (f) => { document.querySelector(`[data-field="${f}"]`)?.focus(); }, fold: (k, a) => { a.state.fold = { ...a.state.fold, [k]: !a.state.fold?.[k] }; a.state.reveal = a.state.fold[k] ? k : null; a.render(); } };
/** What a fold opened is brought into view as far as it fits, so a press low in a panel never seems to do nothing. */
const reveal = (s, box) => { const el = document.querySelector(`[data-key="fold:${s.reveal}"]`)?.closest('.fold1'); s.reveal = null; if (!el || !box) return; const e = el.getBoundingClientRect(); const b = box.getBoundingClientRect(); const by = e.bottom + 30 - b.bottom; if (by > 0) box.scrollTop += Math.min(by, e.top - b.top - 8); };
/** What a button needs before it can be pressed is being typed: only the foot that holds the button is drawn again, so the field keeps the keyboard and its cursor. */
const refoot = (a, page) => { const at = (root) => [...root.querySelectorAll('.panel>footer,[data-foot]')]; const here = at(document); if (!here.length) return; const t = document.createElement('template'); t.innerHTML = `${page.render(a.state)}${a.state.panel?.() ?? ''}`; at(t.content).forEach((n, i) => { const el = here[i]; if (el && !el.contains(document.activeElement) && el.querySelector('.btn')?.getAttribute('aria-disabled') !== n.querySelector('.btn')?.getAttribute('aria-disabled')) el.innerHTML = n.innerHTML; }); };
/**
 * While a sheet covers the page, on a phone and a tablet and in search, nothing behind it can be reached: the page is inert and Tab goes round inside the sheet. This holds whether the sheet
 * was opened by a press or by its own address, where nothing opened it: then the keyboard starts on the sheet's name, and Escape gives it to the page's heading. Beside a desktop's
 * panel the page stays in use, so only the start is the same.
 */
const cover = () => document.querySelector('body>.panel[aria-modal=true]'); const behind = (on) => { const root = document.getElementById('root'); if (root) root.inert = on; };
const guard = () => {
  if (guard.on) return; guard.on = true; new MutationObserver(() => behind(!!cover())).observe(document.body, { childList: true });
  /* The page is reachable again before the sheet goes, so the keyboard can go back to what opened it. */
  document.addEventListener('click', (e) => { if (e.target.closest?.('[data-close]')) behind(false); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('.clip,.menu:not([hidden])')) behind(false); const p = cover(); if (e.key !== 'Tab' || !p || document.querySelector('.clip')) return; const all = [...p.querySelectorAll('button,a[href],input,textarea,[tabindex="0"]')].filter((x) => x.getClientRects().length && x.tabIndex >= 0); const at = document.activeElement; if (!all.length) return; if (!p.contains(at) || (e.shiftKey ? at === all[0] || at.matches('h2,section') : at === all.at(-1))) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0]).focus(); } }, true);
};
const wrapApi = (a) => ({ ...a, close: () => { behind(false); a.close(); } });
export const moment = (page) => ({
  ...page, bare: true, draw: page.draw ?? {}, on: Object.fromEntries(Object.entries({ ...common, ...page.on }).map(([k, fn]) => [k, (arg, a, el) => fn(arg, wrapApi(a), el)])),
  render: (s) => (page.alone?.(s) ? up(page.render(s)) : frame({ ...(typeof page.frame === 'function' ? page.frame(s) : page.frame), ...(s.settled ? { drafts: DRAFTS - Object.values(s.settled).filter(Boolean).length } : {}) }, page.render(s))),
  after: (s, a) => {
    if (page.alone?.(s)) document.title = `${L(...page.title)} · Almodeer`; page.after?.(s, a); guard(); for (const m of document.querySelectorAll('body>.menu')) m.remove();
    /* A panel stays where it was read to when something in it changes, a field keeps what was typed in it, and the panel only grows out of its button the first time. */
    const at = document.querySelector('.panel .inner')?.scrollTop ?? 0; const root = document.documentElement; queueMicrotask(() => { const box = document.querySelector('.panel .inner'); if (box && at) box.scrollTop = at; if (s.reveal) reveal(s, box); for (const el of document.querySelectorAll('[data-field]')) if (s.typed?.[el.dataset.field] !== undefined && el.value !== s.typed[el.dataset.field]) el.value = s.typed[el.dataset.field]; for (const el of document.querySelectorAll('[data-write]')) ready(el); behind(!!cover()); if (s.panel && document.activeElement === document.body) document.querySelector('.panel h2')?.focus({ preventScroll: true }); page.settle?.(s, a); }); if (!s.panel) root.classList.remove('opened'); else setTimeout(() => root.classList.toggle('opened', !!s.panel), 300);
  },
  listen: {
    ...page.listen, ...Object.fromEntries(Object.entries(rulerListen).map(([k, fn]) => [k, (e, a) => { fn(e, a); page.listen?.[k]?.(e, a); }])),
    input: (e, a) => { typing(e, a); if (e.target.matches?.('[data-write]')) ready(e.target); const f = e.target.dataset?.field; if (f) { a.state.typed = { ...a.state.typed, [f]: e.target.value }; refoot(a, page); typeAlong(e, a); } page.listen?.input?.(e, a); },
    keydown: (e, a) => { if (rulerKeys(e, a) || moving(e)) return; if (e.key === 'Enter' && !e.shiftKey && e.target.matches?.('[data-write]')) { e.preventDefault(); e.target.parentElement.querySelector('.send')?.click(); return; } if (e.ctrlKey && e.key === 'k') { e.preventDefault(); document.querySelector('[data-do=find]')?.click(); } if (e.ctrlKey && e.key === 'j') { e.preventDefault(); document.querySelector('[data-do=deputy]')?.click(); } page.listen?.keydown?.(e, a); },
  },
});
/** The arrow of a writing field is quiet until something is written. */
const ready = (el) => el.parentElement.querySelector('.send')?.setAttribute('aria-disabled', String(!el.value.trim()));
/** A page that is drawn already, standing behind something that opens over it. */
export const over = (base, opts, page) => { const b = { ...base }; return moment({ title: b.title, ...page, state: (o) => ({ ...b.state?.(opts ?? {}), ...page.state?.(o) }), frame: page.frame ?? b.frame, render: page.render ?? b.render, draw: { ...b.draw, ...page.draw }, lists: b.lists, hold: b.hold, after: (s, a) => { b.after?.(s, a); page.after?.(s, a); }, listen: { ...b.listen, ...page.listen }, on: { ...b.on, ...page.on } }); };
export { count, inPanel, phone };
