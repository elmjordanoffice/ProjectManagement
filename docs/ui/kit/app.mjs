/** Runs a page: reads language, appearance and state from the address, draws, and redraws when the width or the text size changes. */
import { contentWidth, css, sizeClass, wide } from './tokens.mjs';
import { env, L, narrow } from './lib/env.mjs';
import { cut, dots, fitLead, kaf } from './lib/measure.mjs';
import { shell, deputyPanel, DRAFTS } from './shell.mjs';
import { clauseCard } from './parts/controls.mjs';
import { listPanel, FOLD } from './parts/panel.mjs';

const options = () => { const o = {}; for (const part of decodeURIComponent(location.hash.slice(1)).split(',').filter(Boolean)) { const [k, v = true] = part.split('='); o[k] = v; } return o; };
/** What a person chose on this device: whether the sidebar is folded. */
const KEY = 'almodeer.rail'; const kept = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { localStorage.setItem(KEY, v); } catch { /* a page opened from disk may have nowhere to keep it */ } } };
/** #ar,dark,state=good,still,rail,text=1.3 : `still` holds the bars in place for full-page pictures, `rail` folds the sidebar, `text` is the reader's text size. */
export function run(page) {
  const o = options(); const root = document.documentElement; const state = { ...(page.state?.(o) ?? {}) };
  /* What is redrawn, and beside it the one line a screen reader listens to. It is never redrawn, so words put into it are always read out. */
  document.body.innerHTML = '<div id="root"></div><p class="sr" id="tell" role="status"></p>'; const place0 = document.getElementById('root'); const ear = document.getElementById('tell'); let telling = 0;
  const tell = (words) => { clearTimeout(telling); ear.textContent = ''; const plain = String(words).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); if (plain) telling = setTimeout(() => { ear.textContent = plain; }, 80); };
  const setHash = (over) => { const n = { ...options(), ...over }; history.replaceState(null, '', `#${Object.entries(n).filter(([, v]) => v).map(([k, v]) => (v === true ? k : `${k}=${v}`)).join(',')}`); };
  const style = document.createElement('style'); style.textContent = css(); document.head.prepend(style);
  const reduced = matchMedia('(prefers-reduced-motion:reduce)'); const finger = matchMedia('(pointer:coarse)');

  /* A page that is read beside someone else opens with the sidebar folded, whatever was chosen (`folds`). Unfolding it there holds for that visit; leaving it brings the person's own choice back. */
  let away = false; let byHand = null;
  const drawAll = (names) => { for (const host of document.querySelectorAll('[data-draw]')) if (!names || names.includes(host.dataset.draw)) { host.innerHTML = page.draw[host.dataset.draw](host.clientWidth, state, host.dataset); cut(host); dots(host); } };
  function render() {
    const at = options(); if (at.text) root.style.fontSize = `${Number(at.text) * 100}%`;
    env.lang = at.ar ? 'ar' : 'en'; env.rtl = env.lang === 'ar'; env.width = innerWidth; env.size = sizeClass(innerWidth); env.scale = parseFloat(getComputedStyle(root).fontSize) / 16; env.look = at.dark ? 'dark' : 'light';
    /* Folded by hand, or from the start on a wide screen worked by a finger, where the sidebar's rows would be too low to press. */
    const choice = at.rail ? '1' : kept.get(); const apart = !!page.folds?.(state); if (apart !== away) { away = apart; byHand = null; }
    env.rail = env.size === 'desktop' && (away ? byHand ?? true : choice ? choice === '1' : finger.matches); env.content = contentWidth(innerWidth, env.rail); env.wide = env.content / env.scale >= wide;
    root.lang = env.lang; root.dir = env.rtl ? 'rtl' : 'ltr'; root.dataset.size = env.size; for (const [name, on] of Object.entries({ mid: env.size !== 'phone' && !env.wide, dark: env.look === 'dark', still: !!at.still, railed: env.rail, big: env.scale >= 1.6, slim: env.scale >= 1.6 || narrow(), more: env.size === 'phone' && env.scale >= 1.25 })) root.classList.toggle(name, on);
    document.title = `${L(...page.title)} · Qamar patient portal · Almodeer`;
    const p = { ...(typeof page.frame === 'function' ? page.frame(state) : page.frame) }; p.drafts ??= DRAFTS + (page.mine?.(state) ? 1 : 0); state.clear = !p.drafts; const held = document.activeElement; const focus = held?.dataset?.key; const inPanel = !!held?.closest?.('.panel'); const y = scrollY; const stood = focus && !held.closest('.panel,.dock,.top,.side,.rail,.menu,.leaf') ? held.getBoundingClientRect().top : null;
    for (const el of document.querySelectorAll('.clip')) el.remove();
    place0.innerHTML = page.bare ? page.render(state) : shell(p, page.render(state));
    fitLead(place0); kaf(place0); cut(place0); dots(place0); drawAll(); page.after?.(state, api); if (state.panel) mount(state.panel()); else unmount(); scrollTo(0, y); const again = focus && document.querySelector(`[data-key="${focus}"]`);
    /* What was pressed stays under the finger: where the page above it grew or shrank, the page is moved by as much (maintainVisibleContentPosition). */
    if (again) { again.focus({ preventScroll: true }); if (stood !== null && stood > 0 && stood < innerHeight) scrollBy(0, again.getBoundingClientRect().top - stood); }
     if (inPanel && state.panel && !document.activeElement?.closest?.('.panel')) document.querySelector('.panel h2').focus({ preventScroll: true });
  }
  /**
   * After a press the keyboard stays on the control. When the control has gone it goes to what took its place: the line that says what was done, the control that
   * came back, or else the page's heading. Never to the top of the window.
   */
  function land(...keys) {
    const el = keys.filter(Boolean).flatMap((k) => [document.querySelector(`[data-key="${k}"]`), document.querySelector(`[data-took~="${k}"]`), /^q-/.test(k) && document.getElementById(k)]).find((x) => x && !x.closest('[inert]')) ?? [...document.querySelectorAll('.panel h2,.t-lead,#main h1,#main h2')].find((x) => !x.closest('[inert]')); if (!el) return;
    if (!el.matches('button,a,input,[tabindex]')) el.tabIndex = -1; el.focus({ preventScroll: true }); follow();
  }
  /* Opening one entry closes another, so the pressed control may have moved out of sight. */
  const follow = () => { const el = document.activeElement; if (!keys0 || !el || el === document.body || el.closest('.panel')) return; const r = el.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: 'center' }); };
  /* A finger sees where it pressed, so the page stays; a keyboard needs its new place in view. */
  let keys0 = false; document.addEventListener('keydown', () => { keys0 = true; }, true); document.addEventListener('pointerdown', () => { keys0 = false; }, true);
  const lost = () => !document.activeElement || document.activeElement === document.body;
  /** Moves numbers from one set to another: `step(eased, clock)`. Under reduced motion it goes straight to the end. */
  function move(ms, step, done) {
    if (reduced.matches || o.still) { step(1, 1); done?.(); return; }
    const t0 = performance.now(); const tick = (t) => { const p = Math.min(1, (t - t0) / ms); step(1 - (1 - p) ** 3, p); if (p < 1) requestAnimationFrame(tick); else done?.(); }; requestAnimationFrame(tick);
  }

  /* One panel at a time. It stays through a redraw, and closing it gives the keyboard back to what opened it. */
  let opener = null;
  const unmount = () => { for (const el of document.querySelectorAll('body>.panel,body>.scrim')) el.remove(); };
  const mount = (html) => { unmount(); document.body.insertAdjacentHTML('beforeend', html); kaf(document.querySelector('.panel')); cut(document.querySelector('.panel')); dots(document.querySelector('.panel')); };
  const open = (make, from) => { closeMenus(); opener = from?.dataset?.key ?? (from?.hasAttribute?.('data-deputy') ? 'deputy' : opener); state.panel = make; mount(make()); /* A panel opens on its name. Only where there is a mouse, and so no keyboard to rise over the page, does it open on the field it is for. */ ((finger.matches ? null : document.querySelector('.panel [data-find],.panel [data-ask]')) ?? document.querySelector('.panel h2')).focus({ preventScroll: true }); };
  const close = () => { state.panel = null; unmount(); (opener === 'deputy' ? document.querySelector('[data-deputy]') : document.querySelector(`[data-key="${opener}"]`))?.focus({ preventScroll: true }); if (lost()) land(); };
  const api = { state, render, drawAll, move, open, close, land, tell };

  let pressed = null;
  const closeMenus = (back) => { for (const m of document.querySelectorAll('.menu:not([hidden])')) m.hidden = true; for (const b of document.querySelectorAll('[data-menu][aria-expanded=true]')) { b.setAttribute('aria-expanded', 'false'); if (back) b.focus(); } const c = document.querySelector('.clip'); if (c) { c.remove(); if (back) pressed?.focus({ preventScroll: true }); } };
  function openMenu(button) {
    const m = document.getElementById(button.dataset.menu); const was = !m.hidden; closeMenus(); if (was) return;
    m.hidden = false; button.setAttribute('aria-expanded', 'true'); place(m, button); m.querySelector('a,button').focus();
  }
  /** Beside its button, on whichever side has the room, and never past the edge of the window. */
  function place(m, button) {
    const r = button.getBoundingClientRect(); const w = m.offsetWidth; const h = m.offsetHeight; const below = r.bottom + 6 + h < innerHeight; m.style.position = 'fixed';
    m.style.top = `${below ? r.bottom + 6 : Math.max(12, r.top - h - 6)}px`; m.style.left = `${Math.min(Math.max(12, env.rtl ? r.right - w : r.left), innerWidth - w - 12)}px`; m.style.transformOrigin = `${env.rtl ? '100%' : '0'} ${below ? '0' : '100%'}`;
  }
  const fold = () => { if (env.size !== 'desktop') return; if (away) byHand = !env.rail; else { kept.set(env.rail ? '0' : '1'); setHash({ rail: false }); } render(); document.querySelector('[data-fold]')?.focus(); };
  document.addEventListener('click', (e) => {
    const t = e.target; const menu = t.closest('[data-menu]'); if (menu) { openMenu(menu); return; }
    if (t.closest('[data-look]')) { setHash({ dark: env.look !== 'dark' }); render(); document.querySelector('[data-menu=account]')?.focus(); return; }
    if (t.closest('[data-lang]')) { setHash({ ar: env.lang !== 'ar' }); render(); document.querySelector('[data-menu=account]')?.focus(); return; }
    if (t.closest('[data-fold]')) { fold(); return; }
    const dep = t.closest('[data-deputy]'); if (dep) { open(() => deputyPanel(page.mine?.(state), state.clear), dep); return; }
    if (t.closest('[data-close]')) { close(); return; }
    const more = t.closest('[data-more]'); if (more) { for (const li of more.previousElementSibling.children) li.hidden = false; more.previousElementSibling.children[FOLD].querySelector('a').focus(); more.remove(); return; }
    const src = t.closest('[data-src]'); if (src) { closeMenus(); pressed = src; document.body.insertAdjacentHTML('beforeend', clauseCard(src.dataset.src)); const c = document.querySelector('.clip'); place(c, src); c.focus({ preventScroll: true }); return; }
    if (!t.closest('.menu') && !t.closest('.clip')) closeMenus();
    const act = t.closest('[data-do]'); if (act) { const [name, arg] = act.dataset.do.split(':'); if (name === 'list') { open(() => listPanel(page.lists[arg](state)), act); return; } page.on?.[name]?.(arg, api, act); if (lost()) land(act.dataset.do, name, name.replace(/^un/, '')); else follow(); return; }
    /* The skip link moves the keyboard, not the address, which holds the language and the look. */
    if (t.closest('.skip')) { e.preventDefault(); document.getElementById('main').focus(); }
    if (t.closest('a[href="#"]')) e.preventDefault();
  });
  /* A form's Save, or Enter in its field, is a press like any other. */
  document.addEventListener('submit', (e) => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); const [name, arg] = f.dataset.form.split(':'); page.on?.[name]?.(arg, api, f); if (lost()) land(f.dataset.form); });
  /* Leaving a card by the keyboard closes it, so the next stop is the one after its source. */
  document.addEventListener('focusout', (e) => { const c = e.target.closest?.('.clip'); if (c && e.relatedTarget && !c.contains(e.relatedTarget)) { c.remove(); pressed?.focus({ preventScroll: true }); } });
  document.addEventListener('input', (e) => { if (!e.target.matches('[data-find]')) return; const q = e.target.value.trim().toLowerCase(); for (const g of document.querySelectorAll('.panel .grp')) { g.querySelector('[data-more]')?.remove(); let any = false; for (const li of g.querySelectorAll('li')) { li.hidden = !li.dataset.name.toLowerCase().includes(q); any ||= !li.hidden; } g.hidden = !any; } });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (document.querySelector('.clip,.menu:not([hidden])')) closeMenus(true); else if (state.panel) close(); }
    if (e.ctrlKey && e.key === 'j') { e.preventDefault(); document.querySelector('[data-deputy]')?.click(); }
    if (e.ctrlKey && e.key === '\\') { e.preventDefault(); fold(); }
    /* One stop for a group of choices: arrows move between them. */
    const g = e.target.closest?.('[role=radiogroup]'); if (g && /^Arrow/.test(e.key)) { const all = [...g.querySelectorAll('[role=radio]')]; const fwd = e.key === 'ArrowDown' || e.key === (env.rtl ? 'ArrowLeft' : 'ArrowRight'); const n = all[(all.indexOf(e.target) + (fwd ? 1 : -1) + all.length) % all.length]; e.preventDefault(); n.focus(); n.click(); }
  });
  let w = innerWidth; addEventListener('resize', () => { if (innerWidth < 280) return; if (innerWidth !== w) { w = innerWidth; render(); } else page.hold?.(state); });
  for (const [type, fn] of Object.entries(page.listen ?? {})) document.addEventListener(type, (e) => fn(e, api));
  /* The drawings measure words before they place them, so they are drawn again once the letters are here. */
  render(); Promise.all(['Inter', '"IBM Plex Sans Arabic"'].flatMap((f) => [400, 500, 600].map((n) => document.fonts.load(`${n} 16px ${f}`, 'aع')))).then(render); if (page.opens) { const m = page.opens(state); if (m) { state.panel = m; render(); } }
}
