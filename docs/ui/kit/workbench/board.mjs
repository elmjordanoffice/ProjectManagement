/** The board: columns on the page's own ground, and cards raised off it, because a card is picked up and moved. What can't start is one stack, not nineteen cards. */
import { env, L, typed, line, shortDate, percent, count } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';
import { face, stone } from '../draw/marks.mjs';
import { faces, names, firstOf } from './people.mjs';

/** A record's name at the reading side, in its own language and its own face. */
const nm = (words) => (/[\u0600-\u06ff]/.test(words) ? `<bdi lang="ar" class="${env.rtl ? 'line' : ''}">${words}</bdi>` : env.rtl ? line(words) : typed(words));
export const column = (id, name, n, body, o = {}) => `<section class="col${o.thin ? ' thin' : ''}" aria-labelledby="col-${id}"><header class="col-h"><h2 id="col-${id}" class="t-body b">${name}</h2>${n === undefined ? '' : `<span class="t-note mute num">${n}</span>`}${o.after ?? ''}${o.end ? `<span class="col-e">${o.end}</span>` : ''}</header>${body}</section>`;
/** A quiet heading inside a column. */
export const under = (name, n) => { const h = env.size === 'phone' ? 'h2' : 'h3'; return `<${h} class="col-s t-note mute">${name}${n === undefined ? '' : ` <span class="num">${n}</span>`}</${h}>`; };
export const cardMenu = (key, name) => `<button class="sq tl cm" data-menu="move" data-key="cm:${key}" aria-haspopup="menu" aria-expanded="false" aria-label="${L(`Move ${name}`, `نقل ${name}`)}">${icon('DotsThreeBold')}</button>`;
/** A share done, as a bar that is itself: solid done, outline to do. 10 high. */
export const share = (part, w, said) => { const r = 5; const d = Math.max(10, w * part); return `<svg class="${env.rtl ? 'turned' : ''}" width="${w}" height="10" viewBox="0 0 ${w} 10" role="img" aria-label="${said}"><rect x=".75" y=".75" width="${w - 1.5}" height="8.5" rx="4.25" fill="none" stroke="var(--control)" stroke-width="1.5"/>${part ? `<rect width="${d}" height="10" rx="${r}" fill="var(--ink)"/>` : ''}</svg>`; };
export const who = (list) => (list.length ? `<span class="who one">${faces(list)}<span>${names(list)}</span></span>` : `<span class="who one mute">${face('', 'none', 'small')}<span>${L('Nobody yet', 'بلا مسؤول')}</span></span>`);
/** A stone level with the words after it. The kit stands its stones on one foot, which is right in a row of them and low beside a line of type. */
export const stoned = (state) => `<span class="stn${state === 'late' ? '' : ' flat'}">${stone(state)}</span>`;
export { nm, stone, firstOf, shortDate, percent, count };
