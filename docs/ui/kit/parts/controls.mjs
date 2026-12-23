import { L, env, phone, typed, clause, annex } from '../lib/env.mjs';
import { attrs, icon } from '../lib/html.mjs';

/** The one orange action, an outlined second, or a plain underlined action. `act` names what pressing does. An action that opens a block on the page says whether it is open, in words (`true` or `false`), and names the block it opened (`opens`). */
export const go = (words, act, o = {}) => `<button class="btn go${o.wide ? ' wide' : ''}"${attrs({ 'data-do': act, 'data-key': act, 'aria-describedby': o.by })}>${words}</button>`;
export const second = (words, act, o = {}) => `<button class="btn line2${o.wide ? ' wide' : ''}"${attrs({ 'data-do': act, 'data-key': act })}>${words}</button>`;
export const act = (words, to, o = {}) => (to && !to.startsWith('#') && !to.endsWith('.html') ? `<button class="act${o.sm ? ' sm' : ''}"${attrs({ 'data-do': to, 'data-key': to, 'aria-expanded': o.open === undefined ? null : String(o.open), 'aria-controls': o.open ? o.opens : null })}>${words}${o.icon ?? ''}</button>` : `<a class="act${o.sm ? ' sm' : ''}" href="${to ? (to === '#' ? '#' : `${to}${location.hash}`) : '#'}">${words}${o.icon ?? ''}</a>`);
/** What an action leaves behind, in its place: what happened, and the way back. `took` names the actions whose place it takes, and the keyboard lands on it. */
export const done = (words, undo, took = '') => `<span class="said" tabindex="-1" data-took="${took}">${icon('CheckBold', { size: 16 })}${words}</span>${undo ? act(L('Undo', 'تراجع'), undo, { sm: true }) : ''}`;

/** The document's own words, a press away from every fact that rests on them. */
export const CLAUSES = {
  4.3: ['Services agreement, page 2', 'The release for user acceptance testing is due on <mark>15 June 2027</mark>.'],
  4.4: ['Services agreement, page 2', 'Go-live shall take place <mark>no later than 31 August 2027</mark>.'],
  'B.2': ['Annex B, page 1', '<mark>M4 Release for user acceptance testing: 22 June 2027.</mark> M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.'],
  'B.3': ['Annex B, page 1', 'The Supplier reports progress to the steering committee <mark>monthly</mark>.'],
  'B.4': ['Annex B, page 1', 'The production environment will be hosted by Bayan Hosting in its Riyadh data centre, <mark>subject to the Client’s written approval</mark> under clause 11.2.'],
  1.1: ['Services agreement, page 1', '“Portal” means the web and mobile patient portal <mark>described in Annex A</mark>.'],
  1.3: ['Services agreement, page 1', '“Working day” means Sunday to Thursday, <mark>excluding public holidays</mark> in the Kingdom of Saudi Arabia.'],
  6.2: ['Services agreement, page 3', 'The Supplier shall send the Client a written progress report <mark>every two weeks</mark>.'],
  7.1: ['Services agreement, page 3', 'The Client shall review each deliverable and either accept it or list its defects in writing <mark>within ten (10) working days</mark> of receipt.'],
  8.2: ['Services agreement, page 3', 'The fee is payable in instalments: 10% on signature; <mark>20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live</mark>; and 10% at the end of the warranty period.'],
  M1: ['Annex B, page 1', '<mark>M1 Project kick-off: 17 January 2027.</mark> M2 Solution design document accepted: 7 March 2027.'],
  M2: ['Annex B, page 1', 'M1 Project kick-off: 17 January 2027. <mark>M2 Solution design document accepted: 7 March 2027.</mark> M3 Integration with the hospital information system complete: 30 April 2027.'],
  M3: ['Annex B, page 1', 'M2 Solution design document accepted: 7 March 2027. <mark>M3 Integration with the hospital information system complete: 30 April 2027.</mark>'],
  M5: ['Annex B, page 1', 'M4 Release for user acceptance testing: 22 June 2027. <mark>M5 User acceptance testing complete: 3 August 2027.</mark> M6 Go-live: 31 August 2027.'],
  'B.5': ['Annex B, page 1', 'The hosting subcontractor shall have the production environment ready <mark>by 15 May 2027</mark>.', () => L('15 May is a Saturday, so the Schedule holds 13 May, the last working day before it.', '15 مايو يوم سبت، ولذلك يحمل الجدول الزمني 13 مايو، آخر يوم عمل قبله.')],
  D1: [() => L('Risks and issues', 'المخاطر والمشكلات'), 'The client’s written approval of the hosting company.', () => L('Needed by 15 March. No owner.', 'مطلوبة بحلول 15 مارس. بلا مسؤول.')],
  lesson: ['Qamar lab results app, 23 November 2026', 'Hosting approval took <mark>seven weeks, not ten working days</mark>. Send the hosting form to Qamar’s IT security office in the first week, and log the approval as a dependency with its date.'],
};
const words = (key) => (key === 'lesson' ? L('Qamar lab results app', typed('Qamar lab results app')) : key === 'D1' ? L('Dependency D1', 'الاعتمادية\u00a0<bdi>D1</bdi>') : /^M/.test(key) ? L(`Annex B, ${key}`, `الملحق\u00a0B، <bdi>${key}</bdi>`) : /^B/.test(key) ? annex(key) : clause(key));
/** A source stands straight after the words it proves, and proves those words: a clause, a record, or another project's lesson. */
export const src = (key, text) => `<button class="src" data-src="${key}" aria-haspopup="dialog">${text ?? words(key)}</button>`;
/** The same where a full stop or a comma follows: the mark stays with the source and never starts a line. */
export const srcThen = (key, mark) => `<span class="nb">${src(key)}${mark}</span>`;
/** The card takes the keyboard when it opens; Escape, or leaving it, gives the keyboard back to the source that was pressed. */
export const clauseCard = (key) => {
  const [where, text, note] = CLAUSES[key]; const own = typeof where === 'function'; const place = own ? where() : typed(where);
  const end = key === 'lesson' ? `<div class="acts" style="margin-top:6px">${[['Useful', 'مفيد'], ['Make it a risk', 'تحويله إلى خطر'], ['Not for this project', 'لا يناسب هذا المشروع']].map(([e, a]) => act(L(e, a), 'none', { sm: true })).join('')}</div>` : own ? act(L('Open the dependency', 'فتح الاعتمادية'), '#', { sm: true }) : act(L('Open the document', 'فتح المستند'), '#', { sm: true });
  return `<div class="clip" role="dialog" tabindex="-1" aria-label="${words(key).replace(/<[^>]+>/g, '')}"><p class="t-small mute">${words(key)} · ${place}</p><p class="quote${env.rtl ? ' line' : ''}" lang="en" dir="ltr" style="margin-top:8px">${text}</p>${note ? `<p class="t-note mute" style="margin-top:8px">${note()}</p>` : ''}${end}</div>`;
};

/** Choices that are things: a date, a file, a way. One stop for the keyboard; the chosen one has an ink edge and a tick. */
export const choices = (name, items, chosen, o = {}) => `<div class="choices" role="radiogroup" aria-label="${o.label}">${items.map(([id, html, cls = ''], i) => `<button class="choice ${cls}" role="radio" aria-checked="${chosen === id}" tabindex="${chosen === id || (chosen === undefined && i === 0) ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}">${html}<span class="tk">${icon('CheckBold', { size: 14 })}</span></button>`).join('')}</div>`;
/** Answers of equal weight: one frame in equal parts, each with what it does or none of them with it. `four` sets them two by two. */
export const answers = (name, items, chosen, o = {}) => `<div class="answers${o.stack ? ' stack' : ''}${o.four ? ' four' : ''}" role="group" aria-label="${o.label}">${items.map(([id, w, what]) => `<button aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span>${w}</span>${what ? `<small>${what}</small>` : ''}</button>`).join('')}</div>`;
export const caret = () => icon('CaretRightBold', { size: 14, flip: true, cls: 'car' });
/** The large thing: its fixed form comes in the lines it breaks into, so no width leaves a word on its own. */
export const lead = (lines, o = {}) => `<h1 class="t-lead" tabindex="-1"${attrs({ id: o.id })}>${lines.map((l) => `<span>${l}</span>`).join(' ')}</h1>`;
/** A phone's page below a space says its own name over the large thing; what it still asks for stands at the end of the line. */
export const pageName = (name, end = '') => (phone() ? `<p class="named t-note"><span class="m5">${name}</span>${end ? `<span class="mute">${end}</span>` : ''}</p>` : '');
/** The heading of a part and the way on from it. The way stands at the end of the line; on a phone, always under the heading. `sub` is a heading that stands beside a column of questions: it takes their size, so the two columns start on one line. */
export const head = (words, way = '', o = {}) => `<header class="hd${o.tall ? ' tall' : ''}${o.sub ? ' sub' : ''}"><h2 class="${o.sub ? 't-name' : 't-title'}">${words}</h2>${way ? `<span class="acts">${way}</span>` : ''}</header>`;
/** A field: its label above, help or what is wrong below. An error keeps what was typed and says how to put it right. */
export const field = (labelText, input, o = {}) => `<label style="display:block"><span class="t-note b" style="display:block;margin-bottom:6px">${labelText}</span><span class="field${o.error ? ' bad' : ''}">${input}${o.end ?? ''}</span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon('WarningCircleFill', { size: 16 })}${o.error}</span>` : ''}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ''}</label>`;
/** A sum a person can redo: left to right in both languages, on a line of its own, and it breaks only before its «=». Figures keep their own rounding, so a calculator gives the same answer. */
export const sum = (left, right, cls = '') => `<bdi class="sum num ${cls}" dir="ltr"><span class="nb">${left}</span> <span class="nb">= ${right}</span></bdi>`;
/**
 * What only this person may see, on a page that may be read beside someone else: folded behind words that say nothing of what is there. No count, ever. It opens with one press and is
 * closed again each time the page opens.
 */
export const locked = (key, open, body, beside = '') => `<div class="lockline"><button class="lockrow" data-do="${key}" data-key="${key}" aria-expanded="${!!open}"${open ? ` aria-controls="in-${key}"` : ''}>${icon('LockSimple')}<span>${L('Private to you', 'خاص بك')}</span>${icon('CaretDownBold', { size: 14, cls: open ? 'up' : '' })}</button>${beside}</div>${open ? `<div id="in-${key}">${body}</div>` : ''}`;
