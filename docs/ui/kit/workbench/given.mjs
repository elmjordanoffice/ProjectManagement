/**
 * A date a person gives, on the kit's day ruler: the days move under one mark, or a day is pressed, or one day at a time with the buttons beside it and the arrow keys, or its words are
 * pressed and a date is typed. It is the same everywhere a workbench asks for a day. `s[key]` is the day in hand. A page passes `giving(…)` its limits and takes `listen` and `on` from it.
 */
import { env, L, day, iso, date, month, days, daysOf, between, weekday } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';
import { ruler, rulerPitch, rulerRest } from '../draw/reach.mjs';
import { TODAY } from '../lib/project.mjs';

const told = (v) => `${weekday(v)} ${date(v)}`;
/** `notes` are dates the app holds, standing taller with their words; `under` is what the day in hand means; `w` the room it has. */
export const givenDay = (s, key, { notes = [], label, under = '', w }) => { const v = s[key]; const typing = s.typing === key; return `<div class="given0"><button class="sq ring" data-do="dayby:${key}/-1" data-key="${key}-" aria-label="${L('A day earlier', 'قبله بيوم')}">${icon('MinusBold', { size: 18 })}</button><span class="grow">${typing ? `<form data-form="typed:${key}"><span class="field"><input name="day" value="${date(v)}" aria-label="${label}" data-key="typed:${key}"></span></form>` : `<button class="t-name day0" data-do="typeday:${key}" data-key="typeday:${key}" aria-label="${told(v)}, ${L('press to type a date', 'اضغط لكتابة الموعد')}">${told(v)}</button>`}<span class="t-note mute">${under || L(`in ${days(between(TODAY, v))}`, `بعد ${daysOf(between(TODAY, v))}`)}</span></span><button class="sq ring" data-do="dayby:${key}/1" data-key="${key}+" aria-label="${L('A day later', 'بعده بيوم')}">${icon('PlusBold', { size: 18 })}</button></div>
  <div class="ruler" data-ruler="${key}" tabindex="0" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="365" aria-valuenow="${between(TODAY, v)}" aria-valuetext="${told(v)}" data-key="ruler:${key}">${ruler(w, { value: v, centre: v, today: TODAY, notes })}</div>`; };

/** `12 April`, `12/4` or the same in Arabic, in the project's year. */
const read = (words) => { const m = /(\d{1,2})\s*[/\s\u00a0]\s*(\d{1,2}|[^\d\s]+)/.exec(words.trim()); if (!m) return null; const i = /^\d+$/.test(m[2]) ? Number(m[2]) - 1 : Array.from({ length: 12 }, (_, k) => k).findIndex((k) => month(k, false).toLowerCase().startsWith(m[2].toLowerCase()) || month(k).toLowerCase() === m[2].toLowerCase()); if (i < 0 || i > 11) return null; const v = `${TODAY.slice(0, 4)}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; return iso(day(v)) === v ? v : null; };
/** `limits(key)` gives [first, last] as days; `set(a, key, v)` keeps the day and redraws. */
export function giving({ limits, set, notes = () => [] }) {
  let grip = null; const within = (key, n) => { const [a, b] = limits(key); return Math.min(day(b), Math.max(day(a), n)); }; const put = (a, key, n, focus) => { set(a, key, iso(within(key, n))); if (focus) document.querySelector(`[data-ruler="${key}"]`)?.focus({ preventScroll: true }); };
  return {
    listen: {
      pointerdown: (e, a) => { const el = e.target.closest?.('[data-ruler]'); if (el) grip = { el, key: el.dataset.ruler, x: e.clientX, c: day(a.state[el.dataset.ruler]), moved: false }; },
      pointermove: (e, a) => { if (!grip) return; const by = Math.round(((grip.x - e.clientX) * (env.rtl ? -1 : 1)) / rulerPitch()); if (!by && !grip.moved) return; grip.moved = true; const v = iso(within(grip.key, grip.c + by)); a.state[grip.key] = v; grip.el.innerHTML = ruler(grip.el.clientWidth, { value: v, centre: v, today: TODAY, notes: notes(grip.key) }); },
      pointerup: (e, a) => { if (!grip) return; const { el, key, c, moved } = grip; grip = null; const r = el.getBoundingClientRect(); put(a, key, moved ? day(a.state[key]) : c + (env.rtl ? -1 : 1) * Math.round((e.clientX - r.left - r.width / 2) / rulerPitch()), true); },
      keydown: (e, a) => { const el = e.target.closest?.('[data-ruler]'); if (!el) return; const key = el.dataset.ruler; const now = day(a.state[key]); const dir = env.rtl ? -1 : 1; const [from, to] = limits(key).map(day); const at = { ArrowRight: now + dir, ArrowLeft: now - dir, ArrowUp: now + 1, ArrowDown: now - 1, PageUp: now + 7, PageDown: now - 7, Home: from, End: to }[e.key]; if (at === undefined) return; e.preventDefault(); put(a, key, at, true); },
    },
    on: { typed: (key, a, f) => { const v = read(new FormData(f).get('day')); a.state.typing = null; put(a, key, day(v ?? a.state[key]), true); }, dayby: (v, a) => { const [key, by] = v.split('/'); put(a, key, day(a.state[key]) + Number(by)); a.tell(told(a.state[key])); }, typeday: (key, a) => { a.state.typing = key; a.render(); const i = document.querySelector('.given0 input'); i?.focus(); i?.select(); } },
  };
}
export { rulerRest };
