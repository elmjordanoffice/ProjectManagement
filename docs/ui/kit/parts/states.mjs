/** What a page or a part shows when it can't show itself: not here yet, didn't load, no connection, nothing in it, not shared. The words are the app's own. */
import { L } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';
import { act, go } from './controls.mjs';

/** Blocks the size of what is coming, so nothing moves when it arrives. `lead` two lines, `line` one, `draw` a drawing of that height, `rows` that many rows. */
const BLOCK = {
  lead: () => '<i class="sk" style="width:min(78%,560px);height:calc(var(--lead-line)*.62)"></i><i class="sk" style="width:min(56%,410px);height:calc(var(--lead-line)*.62)"></i>',
  line: () => '<i class="sk" style="width:44%;height:12px"></i>',
  draw: (h) => `<i class="sk" style="height:${h}px;border-radius:var(--r-choice)"></i>`,
  rows: (n) => Array.from({ length: n }, (_, i) => `<span class="skrow"><i class="sk round"></i><i class="sk" style="width:${[62, 48, 70, 55][i % 4]}%;height:12px"></i></span>`).join(''),
};
/** `parts` [['lead'], ['draw', 240], ['rows', 3]] in the order of the page. It shows only after 300 ms of waiting. */
export const skeleton = (parts) => `<div class="skel" role="img" aria-label="${L('Loading', 'جارٍ التحميل')}">${parts.map(([k, n]) => BLOCK[k](n)).join('')}</div>`;
/** In the place of the part that failed; the rest of the page stays. It isn't red: nothing of the person's is late or wrong. */
export const failed = () => `<div class="lost" role="alert"><p class="t-body b">${L('This didn’t load', 'تعذّر التحميل')}</p><p class="t-note mute">${L('Check your connection and try again.', 'يُرجى التحقق من الاتصال والمحاولة مرة أخرى.')}</p><div class="acts">${act(L('Try again', 'إعادة المحاولة'), 'retry')}</div></div>`;
/** One line at the top of the page for as long as there is no connection. It is read out through the page's one live line, as everything that changes is. */
export const offline = () => `<p class="t-note m5 off">${icon('CloudSlash')}<span>${L('You’re offline. Pages you’ve already opened stay readable.', 'أنت غير متصل. تبقى الصفحات التي فتحتها سابقًا متاحة للقراءة.')}</span></p>`;
/** A list with nothing in it: what belongs here in one line, and the one way to start. On a brief the large thing says it instead. */
export const empty = (words, doing, to) => `<div class="lost"><p class="t-body mute">${words}</p>${doing ? `<div style="margin-top:14px">${go(doing, to)}</div>` : ''}</div>`;
/** A page or an entry this person can't open. The same words whether it doesn't exist or isn't theirs, so nothing leaks. */
export const shut = () => `<div class="lost"><p class="t-body b" style="display:flex;gap:10px;align-items:center">${icon('LockSimple')}${L('This isn’t here, or it isn’t shared with you.', 'هذا العنصر غير موجود، أو لم يُشارَك معك.')}</p><div class="acts">${act(L('Back to Today', 'العودة إلى اليوم'), 'today.html')}</div></div>`;
