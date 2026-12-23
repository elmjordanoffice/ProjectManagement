/** An action that can't be done yet: the pill in the fill colour, and beside it what it waits for. It turns orange when there is something to do. */
import { L } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';
import { go } from '../parts/controls.mjs';

export const gate = (words, to, ready, why) => `<div class="acts gate">${ready ? go(words, to) : `<button class="btn" aria-disabled="true" aria-describedby="why0">${words}</button><span class="t-note mute" id="why0">${why}</span>`}</div>`;
/** A place for a file. Nothing is dropped from a finger, so there it only asks to choose. Once chosen, the file's own name stands in it. */
const finger = () => matchMedia('(pointer: coarse)').matches || innerWidth < 600;
export const drop = (s, kinds, name) => (s.file ? `<div class="picked0"><span>${icon('CheckBold', { size: 16 })}</span><bdi lang="en" class="grow m5">${s.file}</bdi><button class="act sm" data-do="unfile">${L('Change it', 'تغييره')}</button></div>` : `<button class="drop" data-do="pickfile:${name}" data-key="pickfile">${icon('PlusBold', { size: 20 })}<span class="m5">${finger() ? L('Choose the file or take its picture', 'اختيار الملف أو تصويره') : L('Choose the file, or drop it here', 'اختيار الملف أو إفلاته هنا')}</span><span class="t-note mute">${kinds}</span></button>`);
