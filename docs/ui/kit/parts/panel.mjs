/**
 * One panel at the end of the window, over the page: Deputy, a drafted message, a drawing as a list. On a phone it is a sheet
 * from the bottom. The page stays where it was, and while the panel holds an orange action the page's own stands back as an outline.
 */
import { L, env, typed, line, bare } from '../lib/env.mjs';
import { icon, deputyStone } from '../lib/html.mjs';
import { act, done, go } from './controls.mjs';
import { face, stones } from '../draw/marks.mjs';

export const panel = ({ title, mark = '', body, foot = '' }) => `<div class="scrim" data-close></div><section class="panel" role="dialog"${env.size === 'desktop' ? '' : ' aria-modal="true"'} aria-label="${title}" tabindex="-1"><header>${mark}<h2 class="t-name" tabindex="-1">${title}</h2><button class="sq" data-close aria-label="${L('Close', 'إغلاق')}">${icon('XBold', { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>`;

/* ------------------------------------------------------------------ a drawing as a list */
/** Past this many a group shows its first ones and says how many more; past twenty in all, the list can be searched. */
export const FOLD = 10;
const item = ({ name, note, end, state, plain }, i) => `<li${i >= FOLD ? ' hidden' : ''} data-name="${plain ?? name.replace(/<[^>]+>/g, '')}"><a class="row" href="#">${state ? `<span class="st">${stones([state])}</span>` : ''}<span class="grow"><span class="m5" style="display:block">${name}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span>${end ? `<span class="t-note end">${end}</span>` : ''}</a></li>`;
/** `groups` [[heading, [{name, note, end, state}], bare]]. The same names and dates as the drawing, all of them, in its order. `bare` is a heading that says its number in words, so no figure follows it. */
export const listPanel = ({ title, note = '', groups }) => {
  const all = groups.reduce((a, [, items]) => a + items.length, 0);
  return panel({ title, body: `${note ? `<p class="t-note mute" style="margin-bottom:12px">${note}</p>` : ''}${all > 20 ? `<label class="field" style="margin-bottom:8px">${icon('MagnifyingGlass')}<input data-find placeholder="${L('Find a name', 'البحث عن اسم')}" aria-label="${L('Find a name', 'البحث عن اسم')}"></label>` : ''}${groups.map(([h, items, bare]) => `<section class="grp">${h ? `<h3 class="t-note"><b class="b">${h}</b>${items.length > 1 && !bare ? ` <span class="mute num">${items.length}</span>` : ''}</h3>` : ''}<ul class="rows">${items.map(item).join('')}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ''}</section>`).join('')}` });
};
/** The small action that opens it, beside the drawing's other ways. */
export const asList = (key, o) => act(L('Show as a list', 'عرضها كقائمة'), `list:${key}`, o);

/* ------------------------------------------------------------------ a drafted message */
/**
 * Deputy writes it from facts the page already shows; the person reads it, changes any word, and sends it from their own email.
 * `to` is a person from the records, `lines` the paragraphs. The message is in the contract's language.
 */
export const draftPanel = ({ to, subject, lines, mailed }) => panel({
  title: L('Message', 'رسالة'), mark: deputyStone(22),
  body: `<div class="who" style="margin-bottom:14px">${face(to[0], to[2], 'small')}<span class="t-note"><span class="mute" style="display:block">${L('To', 'إلى')}</span>${env.rtl ? line(to[1], 'b') : `<b class="b">${typed(to[1])}</b>`}</span></div>
    <div class="sheet" lang="en" dir="ltr" contenteditable="true" tabindex="0" role="textbox" aria-multiline="true" aria-label="${L('The message', 'نص الرسالة')}"><p class="b">${subject}</p>${lines.map((l) => (Array.isArray(l) ? `<ol>${l.map((x) => `<li>${x}</li>`).join('')}</ol>` : `<p>${l}</p>`)).join('')}</div>`,
  foot: `${mailed ? `<div class="acts">${go(L('Mark as sent', 'تأكيد الإرسال'), 'draft.sent')}${act(L('Open it again', 'فتحها مجددًا'), 'draft.mail')}${act(L('Copy', 'نسخ'), 'draft.copy')}</div>` : `<div class="acts">${go(L('Open in your email', 'فتحها في بريدك'), 'draft.mail')}${act(L('Copy', 'نسخ'), 'draft.copy')}</div>`}<p class="t-small mute">${mailed ? L('Send it there, then say so here.', 'تُرسل من بريدك، ثم يُؤكَّد إرسالها هنا.') : L('Almodeer sends nothing. The message goes from your own email.', 'لا يرسل التطبيق شيئًا، وتُرسل الرسالة من بريدك.')}</p>`,
});

/* ------------------------------------------------------------------ from a button to a sent message */
/**
 * One pattern wherever a page asks for a message. The button names what comes out of it. When the draft is ready its place is taken by
 * "Read and send", in the same weight, with the way back beside it; once it is marked as sent, what was done stands there.
 * `kind` is `go`, `second` or `act`, as the page has room for.
 */
export const message = (s, id, name, kind = act, o = {}) => (s.sent?.[id] ? done(L('Marked as sent today', 'أُكّد إرسالها اليوم'), `undraft:${id}`, `sent:${id}`) : s.drafted?.[id] ? `${kind(L('Read and send', 'قراءتها وإرسالها'), `read:${id}`, o)}${act(L('Undo', 'تراجع'), `undraft:${id}`, { sm: true })}` : kind(name, `draft:${id}`, o));
/** What the buttons do. `letters` holds each draft: (state) => ({ to, subject, lines }). Deputy's panel lists the ones made on this page. */
export const drafting = (letters) => {
  const show = (id, a, from) => { a.state.reading = id; a.open(() => draftPanel({ ...letters[id](a.state), mailed: a.state.mailed?.[id] }), from); };
  return {
    draft: (id, a) => { a.state.drafted = { ...a.state.drafted, [id]: true }; a.render(); a.land(`read:${id}`); a.tell(L('The message is drafted. Read it and send it from your own email.', 'صيغت الرسالة، بانتظار قراءتها وإرسالها من بريدك.')); },
    undraft: (id, a) => { for (const k of ['drafted', 'mailed', 'sent']) a.state[k] = { ...a.state[k], [id]: false }; a.render(); a.land(`draft:${id}`); },
    read: show, 'draft.copy': (_, a) => { navigator.clipboard?.writeText(bare(document.querySelector('.sheet').innerText)).catch(() => {}); a.tell(L('Copied', 'نُسخت الرسالة')); },
    'draft.mail': (_, a) => { const id = a.state.reading; a.state.mailed = { ...a.state.mailed, [id]: true }; show(id, a); },
    'draft.sent': (_, a) => { a.state.sent = { ...a.state.sent, [a.state.reading]: true }; a.state.panel = null; a.render(); a.land(`sent:${a.state.reading}`); a.tell(L('Marked as sent today', 'أُكّد إرسالها اليوم')); },
  };
};
export const draftsMade = (s, names) => { const id = Object.keys(names).find((k) => s.drafted?.[k] && !s.sent?.[k]); return id ? [names[id](), L('Drafted just now, to read and send', 'صيغت الآن، بانتظار القراءة والإرسال'), `read:${id}`] : undefined; };
