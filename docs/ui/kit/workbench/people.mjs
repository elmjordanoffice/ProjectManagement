/** Everyone the workbenches name, the kit's own list and the ones it doesn't hold. */
import { PEOPLE } from '../lib/project.mjs';
import { env, typed, line, L } from '../lib/env.mjs';
import { face } from '../draw/marks.mjs';
import { MORE_PEOPLE, ROLES } from './schedule.mjs';

export const EVERYONE = { ...PEOPLE, ...MORE_PEOPLE };
export const nameOf = (k) => EVERYONE[k][1]; export const firstOf = (k) => EVERYONE[k][1].split(' ')[0]; export const roleOf = (k) => ROLES[k];
export const faceOf = (k, size = 'small') => { if (k === 'nobody') return face('', 'none', size); const [i, , side] = EVERYONE[k]; return face(i, side, size); };
/** Nobody has it yet: an empty circle, never a guess. */
export const nobody = (size = 'small') => face('', 'none', size);
export const faces = (list, size) => `<span class="faces">${list.map((k) => faceOf(k, size)).join('')}</span>`;
/** People in a line of words. More than one: first names, so the line stays short; a screen reader is given them whole. */
export const names = (list, short) => { const j = env.rtl ? '، ' : ', '; const s = short || list.length > 1; return s ? `<span aria-hidden="true">${list.map((k) => typed(firstOf(k))).join(j)}</span><span class="sr">${list.map((k) => typed(nameOf(k))).join(j)}</span>` : list.map((k) => typed(nameOf(k))).join(j); };
export const person = (list) => (list?.length ? `<span class="who one">${faces(list)}<span>${names(list)}</span></span>` : `<span class="who one mute">${nobody()}<span>${L('Nobody yet', 'بلا مسؤول')}</span></span>`);
/** One face and a whole name, where a column says only who a row waits for first. */
export const first = (list) => `<span class="who one">${faceOf(list[0])}<span>${typed(nameOf(list[0]))}</span></span>`;
export { line };
