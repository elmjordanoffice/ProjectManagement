/**
 * A list beside its open entry. The list stands on the grey, in groups that say when each entry bites; the open one is the
 * white page itself, so nothing lies on top of anything. On a phone the list is one page and the entry another.
 */
import { L, env, nameLines } from '../lib/env.mjs';
import { attrs } from '../lib/html.mjs';
import { stones, stone } from '../draw/marks.mjs';
import { FOLD } from './panel.mjs';

/**
 * `groups` [[heading, [{id, name, note, state, stateWords, href}]]]. The name is as typed; the note says what the entry lacks, or why it stands in
 * its group. A group of more than ten says how many it holds, shows its first ten and keeps the rest behind one press.
 */
export const entries = (groups, open, name = 'open') => groups.map(([h, items]) => `<section class="grp"><h2 class="t-note mute" style="margin:20px 0 8px">${h}${items.length > FOLD ? ` <span class="num">${items.length}</span>` : ''}</h2><ul class="entries">${items.map((e, i) => `<li${i >= FOLD ? ' hidden' : ''}><button class="entry${e.id === open ? ' on' : ''}" data-do="${name}:${e.id}" data-key="${name}:${e.id}"${attrs({ 'aria-current': e.id === open ? 'true' : null })}><span class="st">${stones([e.state], { alt: e.stateWords })}</span><span class="grow"><span class="two t-body m5" data-lines="${nameLines() + (env.wide ? 0 : 1)}"><bdi lang="en">${e.name}</bdi></span><span class="t-note mute" style="display:block">${e.note}</span></span></button></li>`).join('')}</ul>${items.length > FOLD ? `<button class="act sm" data-more>${L(`Show ${items.length - FOLD} more`, `عرض ${items.length - FOLD} أخرى`)}</button>` : ''}</section>`).join('');
/** What the stones of a list or a table mean, said once under it. */
export const key = (items) => `<p class="t-small mute key">${items.map(([k, w]) => `<span>${stone(k)}${w}</span>`).join('')}</p>`;
/** The two side by side: the grey runs to the window's edge behind the sidebar. */
export const beside = (list, entry) => `<div class="beside"><div class="lst">${list}</div><article class="ent">${entry}</article></div>`;
/**
 * A choice that changes a drawing beside it: pressed again it lets go. Only what moves a date has the ring. The ways that move
 * none follow as plain rows, [words, note, action], each with what a person can really do about it.
 */
export const tries = (name, items, chosen, plain = []) => `<ul class="tries">${items.map(([id, words, note]) => `<li><button class="try" aria-pressed="${chosen === id}" data-do="${name}:${id}" data-key="${name}:${id}"><span class="mk"></span><span class="grow"><span class="nm" style="display:block">${words}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span></button></li>`).join('')}${plain.map(([words, note, action]) => `<li class="way0"><span class="nm" style="display:block">${words}</span><span class="t-note mute" style="display:block">${note}</span><span class="acts">${action}</span></li>`).join('')}</ul>`;
