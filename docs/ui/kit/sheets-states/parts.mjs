/**
 * What the moments between pages need besides the shared kit: a panel with a line under its name and room for more, a value that opens where it stands, a share of
 * the work, faces to choose from, a switch, preview tiles, steps, and a control's own three states (busy, not saved, not yet).
 */
import { L, env, typed, percent, date, shortDate, day, iso, weekday, days, daysOf, between, phone } from '../lib/env.mjs';
import { icon, attrs, deputyStone } from '../lib/html.mjs';
import { act, go, answers } from '../parts/controls.mjs';
import { face, ticks } from '../draw/marks.mjs';
import { ruler, rulerPitch, rulerRest } from '../draw/reach.mjs';
import { TODAY } from '../lib/project.mjs';
import './icons.mjs';

/** The width a drawing has inside a panel: the app draws a page's own hosts, and a panel is laid over them, so a panel draws its own. */
export const inPanel = () => ({ phone: env.width - 40, tablet: 420 })[env.size] ?? 380;

/**
 * The panel, with what a record needs: `mark` before its name (its state, or Deputy), `sub` one line under it, `more` its menu. `typedName` keeps a record's name as it was
 * typed. `back` turns the mark into the way back to the panel it was opened from.
 */
export const sheet = ({ title, plain, mark = '', back, sub = '', more, body, foot = '', cls = '' }) => `<div class="scrim" data-close></div><section class="panel ${cls}" role="dialog"${env.size === 'desktop' ? '' : ' aria-modal="true"'} aria-label="${(plain ?? title).replace(/<[^>]+>/g, '').replace(/"/g, '&quot;')}" tabindex="-1">${phone() ? '<i class="grab" aria-hidden="true"></i>' : ''}<header class="phd">${back ? `<button class="sq" style="margin:-10px;margin-inline-end:-4px" data-do="${back[0]}" data-key="${back[0]}" aria-label="${L(`Back to ${back[1]}`, `العودة إلى ${back[1]}`)}">${icon('CaretLeftBold', { flip: true })}</button>` : mark ? `<span class="pmk">${mark}</span>` : ''}<span class="grow"><h2 class="t-name" tabindex="-1">${title}</h2>${sub ? `<span class="t-note mute" style="display:block;margin-top:2px">${sub}</span>` : ''}</span>${more ? `<button class="sq" data-menu="more" aria-haspopup="menu" aria-expanded="false" aria-label="${L('More', 'المزيد')}">${icon('DotsThreeBold', { size: 22 })}</button>` : ''}<button class="sq x" data-close aria-label="${L('Close', 'إغلاق')}">${icon('XBold', { size: 18 })}</button></header><div class="inner">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</section>${more ? `<div class="menu" id="more" role="menu" hidden>${more}</div>` : ''}`;
export const menuItem = (words, to, ic, cls = '') => `<button role="menuitem" class="${cls}" data-do="${to}" data-key="${to}">${ic ? icon(ic) : ''}${words}</button>`;

/** A part folded into one row that already says what is in it: its name, its value now, and a caret. Open, its body stands under it. */
export const fold = (key, name, value, open, body = '') => `<div class="fold1"><button class="foldrow" data-do="fold:${key}" data-key="fold:${key}" aria-expanded="${!!open}"${open ? ` aria-controls="f-${key}"` : ''}><span class="m5">${name}</span><span class="t-note mute val">${open ? '' : value}</span>${icon('CaretDownBold', { size: 14, cls: open ? 'up' : '' })}</button>${open ? `<div class="foldin" id="f-${key}">${body}</div>` : ''}</div>`;
/** One fact of a record: what it is, its value, and a press to change it. Without `to` it can only be read. */
export const fact = (name, value, to) => `<div class="fact1"><span class="t-note mute">${name}</span>${to ? `<button class="val1" data-do="${to}" data-key="${to}"><span class="m5">${value}</span>${icon('CaretDownBold', { size: 12, cls: 'mute' })}</button>` : `<span class="m5 val1">${value}</span>`}</div>`;

/** How much is done: the figure, a track, and a step of five each way. The track takes the arrow keys. */
export const share = (n, key = 'pct') => `<div class="pct"><div class="pcth">${env.rtl ? `<span class="t-note mute">اكتمل</span><b class="t-name num grow">${percent(n)}</b>` : `<b class="t-name num">${percent(n)}</b><span class="t-note mute grow">done</span>`}<button class="sq ring" data-do="${key}:-5" data-key="${key}-" aria-label="${L('Less', 'أقل')}"${n <= 0 ? ' aria-disabled="true"' : ''}>${icon('MinusBold', { size: 16 })}</button><button class="sq ring" data-do="${key}:5" data-key="${key}+" aria-label="${L('More', 'أكثر')}"${n >= 100 ? ' aria-disabled="true"' : ''}>${icon('PlusBold', { size: 16 })}</button></div><div class="pbar" aria-hidden="true"><i style="width:${n}%"></i></div></div>`;

/** People to choose one from: the four most likely are faces with their names, all of them light, and only the chosen one has the ring and the tick. `other` finds anybody else. */
export const seats = (name, all, chosen, label, other) => `<div class="seats"><div role="radiogroup" aria-label="${label}" style="display:contents">${all.map(([id, ini, who, side = 'us'], i) => `<button role="radio" aria-checked="${chosen === id}" tabindex="${chosen === id || (!chosen && i === 0) ? 0 : -1}" data-do="${name}:${id}" data-key="${name}:${id}" class="seat"><span class="ring1">${face(ini, side === 'you' ? 'us' : side, 'medium')}<span class="tk">${icon('CheckBold', { size: 11 })}</span></span><span class="t-small">${typed(who)}</span></button>`).join('')}</div>${other ? `<button class="seat" data-do="none"><span class="ring1"><span class="face more1" style="--s:48px">${icon('PlusBold', { size: 18 })}</span></span><span class="t-small">${other}</span></button>` : ''}</div>`;
/** The same, for any number of them at once: those who agreed. */
export const several = (name, all, chosen, label, other) => seats(name, all, null, label, other).replace(/role="radiogroup"/, 'role="group"').replace(/role="radio" aria-checked="false" tabindex="-?\d" data-do="([^"]+):(\w+)"/g, (_, n, id) => `aria-pressed="${chosen.includes(id)}" data-do="${n}:${id}"`);

/** One of several, each a row with what it means or where it comes from under it. The chosen one has the ink edge and the tick, as every choice has. */
export const oneOf = (name, label, items, chosen) => `<div class="rl" role="radiogroup" aria-label="${label}">${items.map(([k, words, note], i) => `<button class="rl1" role="radio" aria-checked="${chosen === k}" tabindex="${chosen === k || (!chosen && !i) ? 0 : -1}" data-do="${name}:${k}" data-key="${name}:${k}"><span class="grow"><span class="m5 bal" style="display:block">${words}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span><span class="tk">${icon('CheckBold', { size: 14 })}</span></button>`).join('')}</div>`;
/** What something is, in one line that opens the others: its name, its value, a caret. The menu is `parts` drawn once at the end of the panel. */
export const pick = (id, label, value, items, chosen) => `<div class="pick1"><button class="field pickb" data-menu="${id}" data-key="${id}" aria-haspopup="menu" aria-expanded="false" aria-label="${label}: ${value.replace(/<[^>]+>/g, '')}"><span class="grow m5">${value}</span>${icon('CaretDownBold', { size: 14, cls: 'mute' })}</button><div class="menu" id="${id}" role="menu" hidden>${items.map(([to, words]) => `<button role="menuitemradio" aria-checked="${to === chosen}" data-do="${to}"><span class="grow">${words}</span>${to === chosen ? icon('CheckBold', { size: 14 }) : ''}</button>`).join('')}</div></div>`;

/**
 * Where words are written and sent, the one form of it: the house field, what can be attached, and an arrow that is quiet until something is written. Deputy's question, a comment and
 * the conversation all use it.
 */
export const writing = ({ label, hint, send, to = 'none', ask, attach, name = 'say' }) => `<label class="field wbox"><span class="sr">${label}</span><textarea rows="1" data-write data-field="${name}" placeholder="${hint ?? label}"${ask ? ' data-ask' : ''}></textarea>${attach ? `<button class="sq" data-do="none" aria-label="${L('Attach a file or a photo', 'إرفاق ملف أو صورة')}">${icon('Paperclip')}</button>` : ''}<button class="sq send" data-do="${to}" aria-label="${send}" aria-disabled="true">${icon('ArrowUpBold', { size: 18 })}</button></label>`;

/** On or off, for a thing that is one or the other and takes effect at once. */
export const toggle = (words, note, on, to) => `<button class="swrow" role="switch" aria-checked="${!!on}" data-do="${to}" data-key="${to}"><span class="grow"><span class="m5 bal" style="display:block">${words}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span><span class="sw" aria-hidden="true"><i></i></span></button>`;

/** Three marks at the top of something done in steps: done, here, to come. Each done one goes back to itself; `open` is one that was passed over, so it has no tick. */
export const steps = (all, at) => `<ol class="steps">${all.map(([id, words, open], i) => `<li${i === at ? ' class="on" aria-current="step"' : i < at ? ' class="was"' : ''}>${i < at ? `<button data-do="step:${id}" data-key="step:${id}">${open ? `<i class="num">${i + 1}</i>` : icon('CheckBold', { size: 12 })}<span>${words}</span></button>` : `<span class="s1"><i class="num">${i + 1}</i><span>${words}</span></span>`}</li>`).join('')}</ol>`;

/** A button that is working keeps its words and its width; a ring stands before them. It takes no second press and says so. */
export const busy = (words, o = {}) => `<button class="btn go busy${o.wide ? ' wide' : ''}" aria-disabled="false" aria-busy="true" data-key="busy"><i class="spin" aria-hidden="true"></i>${words}</button>`;
/** A button that can't be used yet stays where it is, can still be reached, and has its reason beside it. `o.to` is what a press on it does all the same: it goes to the field that is missing. */
export const notYet = (words, why, o = {}) => `<button class="btn${o.wide ? ' wide' : ''}" aria-disabled="true"${why ? ' aria-describedby="why"' : ''} data-do="${o.to ?? 'none'}" data-key="${o.to ?? 'notyet'}">${words}</button>${why ? `<span class="t-note mute" id="why">${why}</span>` : ''}`;
/** What was not saved, said straight above the button that would save it. What was typed stays where it is. */
export const unsaved = (words, why) => `<p class="unsaved" role="alert">${icon('WarningCircleFill', { size: 18, cls: 'latew' })}<span><b class="b">${words}</b> <span class="mute">${why}</span></span></p>`;
/** Longer words: a field that grows. `end` stands under its corner, such as a count near the limit. */
export const area = (label, value, o = {}) => `<label style="display:block">${label ? `<span class="t-note b" style="display:block;margin-bottom:6px">${label}</span>` : ''}<span class="field area${o.error ? ' bad' : ''}"><textarea rows="${o.rows ?? 2}" style="--rows:${o.rows ?? 2}"${attrs({ placeholder: o.hint, 'data-field': o.name, 'aria-label': label ? null : o.hint, 'data-ask': o.first, lang: value ? 'en' : null, dir: value ? 'ltr' : null })}>${value ?? ''}</textarea></span>${o.error ? `<span class="t-small latew" role="alert" style="display:flex;gap:6px;align-items:center;margin-top:6px">${icon('WarningCircleFill', { size: 16 })}${o.error}</span>` : ''}${o.help && !o.error ? `<span class="t-small mute" style="display:block;margin-top:6px">${o.help}</span>` : ''}</label>`;
/* At large text a long value would be cut, so the field grows to hold it. */
const grows = (o) => env.scale >= 1.6 && o.value && !o.type && !o.own;
export const input = (o = {}) => grows(o) ? `<textarea rows="1" class="in1"${attrs({ placeholder: o.hint, 'data-field': o.name, 'aria-invalid': o.bad ? 'true' : null, 'aria-label': o.label, lang: 'en', dir: 'ltr', readonly: o.fixed })}>${o.value}</textarea>` : `<input${attrs({ value: o.value, placeholder: o.hint, 'data-field': o.name, type: o.type, inputmode: o.mode, 'aria-invalid': o.bad ? 'true' : null, 'aria-label': o.label, 'data-ask': o.first, lang: o.value && !o.own ? 'en' : null, dir: o.value && !o.own ? 'ltr' : null, readonly: o.fixed, autocomplete: 'off' })}>`;

/** Where words come from, before Deputy's draft or under a quote: a stone, and who said them where. */
export const from = (words) => `<p class="t-note mute from">${deputyStone(15)}<span>${words}</span></p>`;

/* ------------------------------------------------------------------ a day given on the ruler */
/** No date can be before tomorrow, as on Risks, so the ruler, the arrows and the field all hold to one rule. */
const FAR = 365; const FIRST = day(TODAY) + 1; const within = (n) => Math.min(day(TODAY) + FAR, Math.max(FIRST, n));
/** A day typed as people write it, "17 March" or "17 مارس", with or without its year. What can't be read as a day, or has passed, is wrong. */
const typedDay = (words) => { const m = /(\d{1,2})\s+(\S+?)(?:\s+(\d{4}))?\s*$/.exec(words.trim().replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))); if (!m) return null; const at = Array.from({ length: 12 }, (_, i) => date(`2027-${String(i + 1).padStart(2, '0')}-01`).replace(/^\D*1\s*/, '').trim().toLowerCase()).findIndex((n) => n.startsWith(m[2].toLowerCase().slice(0, 9)) && m[2].length > 2); return at < 0 ? null : `${m[3] ?? TODAY.slice(0, 4)}-${String(at + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; };
const saidDay = (v, first) => (v ? `${weekday(v)} ${date(v)}` : first ?? L('No day yet', 'بلا موعد'));
/**
 * The kit's day ruler as it stands on Risks: the day large at the start, a day back and a day on at its end, the days under them, and the way to type one under those. `key` is the
 * state's own name for the day. Nothing changes its place when a day is typed or when it is wrong: the field takes the day's own room, and what is wrong takes the line under it.
 */
export const givenDay = (s, key, { notes = [], w = inPanel(), label, first } = {}) => {
  const typing = s[`${key}Typed`]; const error = s[`${key}Wrong`] ? L('Give tomorrow or a later day', 'يُختار الغد أو يوم بعده') : '';
  const v = s[key]; const step = (by, words, ic, off) => `<button class="sq ring" data-do="dayby:${key}/${by}" data-key="${key}${by}" aria-label="${words}"${off ? ' aria-disabled="true"' : ''}>${icon(ic, { size: 16, flip: true })}</button>`;
  const under = error ? `<span class="latew" role="alert"><b class="b">${error}</b></span>` : v ? `${weekday(v)}${L(', ', '، ')}${L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}` : L('Drag the days, or press one', 'يُختار اليوم بالسحب أو بالضغط عليه');
  return `<div class="given"><div class="grow">${typing ? `<span class="field dayf${error ? ' bad' : ''}">${input({ value: s.typed?.[key] ?? date(v ?? iso(FIRST)), name: key, label, own: true, bad: !!error })}</span>` : `<button class="dayin t-title nb" data-do="typeday:${key}" data-key="typeday:${key}" aria-label="${saidDay(v, first)}. ${L('Type a date', 'كتابة الموعد')}"${v ? '' : ' style="color:var(--mute)"'}>${v ? date(v) : first ?? L('No day yet', 'بلا موعد')}</button>`}<p class="t-note mute">${under}</p></div>${step(-1, L('A day back', 'يوم إلى الوراء'), 'CaretLeftBold', !v || day(v) <= FIRST)}${step(1, L('A day on', 'يوم إلى الأمام'), 'CaretRightBold')}</div>
  <div class="ruler" data-ruler="${key}" tabindex="0" role="slider" aria-label="${label}" aria-valuemin="1" aria-valuemax="${FAR}" aria-valuenow="${v ? between(TODAY, v) : 1}" aria-valuetext="${saidDay(v, first)}" data-key="ruler:${key}">${ruler(w, { value: v, centre: v ?? s[`${key}At`], today: TODAY, notes })}</div>
  <div class="acts">${act(typing ? L('Choose on the days', 'الاختيار من الأيام') : L('Type a date', 'كتابة الموعد'), typing ? `untype:${key}` : `typeday:${key}`, { sm: true })}</div>`; };
/** A day that is usually one of a few: those few in one frame of equal parts, each with its date, and "Another day", which opens the ruler under them. */
export const dayFrame = (s, key, label, items) => { const v = s[key]; const other = s[`${key}Other`] || (v && !items.some(([d]) => d === v)); return `${answers('dayis', [...items.map(([d, w]) => [`${key}/${d}`, w, d ? shortDate(d) : L('Nothing asks later', 'بلا تذكير لاحق')]), [`${key}/other`, L('Another day', 'يوم آخر'), other && v ? shortDate(v) : L('On the days', 'من الأيام')]], other ? `${key}/other` : `${key}/${v ?? '-'}`, { four: true, label })}${other ? `<div style="margin-top:18px">${givenDay(s, key, { label })}</div>` : ''}`; };
let grip = null; /* A field taken away while it is being typed in says it has changed; that is the page's doing and not the person's. */ let redrawing = false;
export const rulerListen = {
  pointerdown: (e, a) => { const el = e.target.closest?.('[data-ruler]'); if (!el) return; const key = el.dataset.ruler; const v = a.state[key] ?? a.state[`${key}At`]; grip = { el, key, x: e.clientX, c: v ? day(v) : rulerRest(el.clientWidth, TODAY), moved: false }; },
  pointermove: (e, a) => { if (!grip) return; const by = Math.round(((grip.x - e.clientX) * (env.rtl ? -1 : 1)) / rulerPitch()); if (!by && !grip.moved) return; grip.moved = true; const at = iso(within(grip.c + by)); a.state[`${grip.key}At`] = at; grip.el.innerHTML = ruler(grip.el.clientWidth, { value: at, centre: at, today: TODAY }); },
  pointerup: (e, a) => { if (!grip) return; const { el, key, c, moved } = grip; grip = null; const r = el.getBoundingClientRect(); a.state[key] = moved ? a.state[`${key}At`] : iso(within(c + (env.rtl ? -1 : 1) * Math.round((e.clientX - r.left - r.width / 2) / rulerPitch()))); settled(a, key); a.render(); document.querySelector(`[data-ruler="${key}"]`)?.focus({ preventScroll: true }); },
  change: (e, a) => { const key = e.target.dataset?.field; if (redrawing || !key || !document.querySelector(`[data-ruler="${key}"]`)) return; const d = typedDay(e.target.value); const good = d && day(d) >= FIRST; const stays = document.activeElement === e.target; if (good && a.state[key] === d && !stays) return; a.state[key] = good ? d : null; a.state[`${key}Wrong`] = !good; if (good) { a.state[`${key}Typed`] = false; delete a.state.typed[key]; } a.render(); if (stays) document.querySelector(good ? `[data-key="typeday:${key}"]` : `[data-field="${key}"]`)?.focus({ preventScroll: true }); a.tell(good ? saidDay(d) : L('Give tomorrow or a later day', 'يُختار الغد أو يوم بعده')); },
};
/** The days follow what is typed as soon as it is a day that can be given; what follows from it, and the button, follow with them. The field stays, and nothing is called wrong before it is left. */
export const typeAlong = (e, a) => { const key = e.target.dataset?.field; if (!key || !document.querySelector(`[data-ruler="${key}"]`)) return; const d = typedDay(e.target.value); const v = d && day(d) >= FIRST ? d : null; if (v === (a.state[key] ?? null) && !a.state[`${key}Wrong`]) return; const at = e.target.selectionStart; a.state[key] = v; a.state[`${key}Wrong`] = false; redrawing = true; a.render(); redrawing = false; const f = document.querySelector(`[data-field="${key}"]`); f?.focus({ preventScroll: true }); f?.setSelectionRange(at, at); };
/** A day chosen on the days puts away the field and what was wrong in it. */
const settled = (a, key) => { a.state[`${key}Wrong`] = false; a.state[`${key}Typed`] = false; if (a.state.typed) delete a.state.typed[key]; };
export const rulerKeys = (e, a) => { const el = e.target.closest?.('[data-ruler]'); if (!el) return false; const key = el.dataset.ruler; const now = day(a.state[key] ?? TODAY); const dir = env.rtl ? -1 : 1; const to = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: FIRST, End: day(TODAY) + FAR }[e.key]; if (!to) return false; e.preventDefault(); settled(a, key); a.state[key] = iso(within(to)); a.render(); return true; };
export const rulerOn = {
  dayis: (v, a) => { const [key, d] = v.split('/'); a.state[`${key}Other`] = d === 'other'; if (d !== 'other') { settled(a, key); a.state[key] = d; } a.render(); if (d === 'other') document.querySelector(`[data-ruler="${key}"]`)?.scrollIntoView({ block: 'center' }); },
  dayby: (v, a) => { const [key, by] = v.split('/'); settled(a, key); a.state[key] = iso(within(day(a.state[key] ?? TODAY) + Number(by))); a.render(); a.tell(saidDay(a.state[key])); },
  typeday: (key, a) => { a.state[`${key}Typed`] = true; a.render(); document.querySelector(`[data-field="${key}"]`)?.focus(); }, untype: (key, a) => { settled(a, key); a.render(); document.querySelector(`[data-ruler="${key}"]`)?.focus({ preventScroll: true }); },
};
/** Working days from Sunday to Thursday, as the contract counts them (Clause 1.3). */
const working = (n) => { const w = new Date(n * 864e5).getUTCDay(); return w !== 5 && w !== 6; };
/** The day `n` working days of work end on, when it starts on the next working day after `after`. */
export const runsFor = (after, n) => { let d = day(after) + 1; while (!working(d)) d++; const start = d; for (let left = n - 1; left; ) { d++; if (working(d)) left--; } return [iso(start), iso(d)]; };
export { ticks, act, go };
