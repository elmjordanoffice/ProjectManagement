/**
 * Likelihood and impact. The square says what the two words mean together: likelihood runs up, impact runs across, a dot is
 * a place it could stand and the stone is where it stands. Entries inside the stepped line need attention: one of the two
 * is high and the other at least medium. No score, no filled area. A pointer or a finger may press a
 * place; the keyboard and a screen reader use the two steppers, and hear the picture as one sentence.
 */
import { L, env } from '../lib/env.mjs';
import { icon } from '../lib/html.mjs';
import { frame, path, dot } from '../draw/frame.mjs';
import { stone, stoneAt } from '../draw/marks.mjs';

export const LIKELY = [['Rare', 'نادر'], ['Unlikely', 'مستبعد'], ['Possible', 'ممكن'], ['Likely', 'مرجّح'], ['Almost certain', 'شبه مؤكد']];
export const IMPACT = [['Negligible', 'ضئيل'], ['Minor', 'طفيف'], ['Moderate', 'متوسط'], ['Major', 'كبير'], ['Severe', 'جسيم']];
/** The app's rule: one high (4 or 5) and the other at least medium (3). */
export const needsAttention = (l, i) => Math.max(l, i) >= 4 && Math.min(l, i) >= 3;
const spoken = (l, i) => { const low = ([en, ar]) => L(en.toLowerCase(), ar); return `${L(`Likelihood ${low(LIKELY[l - 1])}, impact ${low(IMPACT[i - 1])}`, `الاحتمال ${low(LIKELY[l - 1])}، والأثر ${low(IMPACT[i - 1])}`)}${needsAttention(l, i) ? L(', needs attention', '، بحاجة إلى انتباه') : ''}`; };
/** The same sentence, for the line a screen reader listens to after a press. */
export const rated = ({ l, i }) => spoken(l, i);
const C = 44;
export function square(w, { l, i }) {
  const at = (n) => (n - 0.5) * C; const Y = (n) => 5 * C - (n - 0.5) * C; let svg = ''; const labels = [];
  /* The stepped line round what needs attention: from the top of impact 3 down to likelihood 3 at the far side. */
  svg += path(`M${2 * C} 1V${2 * C}H${3 * C}V${3 * C}H${5 * C - 1}`, { line: 'var(--control)', w: 1.25, dash: '3 3' });
  svg += path(`M0 0V${5 * C}H${5 * C}`, { line: 'var(--planned)', w: 1.5 });
  for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) { if (a === l && b === i) svg += stoneAt(needsAttention(l, i) ? 'risk' : 'open', at(b), Y(a) + 9, 1.35); else svg += dot(at(b), Y(a), 2.25, { fill: 'var(--planned)' }); labels.push(`<button class="lb" style="inset-inline-start:${(b - 1) * C}px;top:${(5 - a) * C}px;width:${C}px;height:${C}px;border-radius:12px" data-do="rate:${a}.${b}" tabindex="-1" aria-hidden="true"></button>`); }
  return frame({ w: 5 * C, h: 5 * C, svg, labels, alt: spoken(l, i) });
}
const stepper = (name, words, value, scale) => `<div class="step"><span class="t-note mute">${words}</span><div style="display:flex;align-items:center;gap:4px"><button class="sq ring" data-do="${name}:-1" data-key="${name}-" aria-label="${L(`${words}: lower`, `${words}: خفض`)}"${value === 1 ? ' aria-disabled="true"' : ''}>${icon('MinusBold', { size: 16 })}</button><b class="t-name" style="min-width:${env.rtl ? 5.75 : 6.75}rem;text-align:center">${L(...scale[value - 1])}</b><button class="sq ring" data-do="${name}:1" data-key="${name}+" aria-label="${L(`${words}: higher`, `${words}: رفع`)}"${value === 5 ? ' aria-disabled="true"' : ''}>${icon('PlusBold', { size: 16 })}</button></div></div>`;
export const rating = ({ l, i }) => `<div class="rating"><div style="width:${5 * C}px;flex:none"><p class="t-small mute" style="margin-bottom:6px">${L('Likelihood', 'الاحتمال')}</p><div data-draw="square"></div><p class="t-small mute" style="text-align:end;margin-top:6px">${L('Impact', 'الأثر')}</p></div><div>${stepper('likely', L('Likelihood', 'الاحتمال'), l, LIKELY)}${stepper('impact', L('Impact', 'الأثر'), i, IMPACT)}<p class="t-note" style="margin-top:10px;max-width:220px">${needsAttention(l, i) ? `<span class="st2">${stone('risk')}<b class="b">${L('Needs attention', 'بحاجة إلى انتباه')}</b></span>` : `<span class="st2 mute">${stone('open')}${L('Below the line', 'دون الخط')}</span>`}</p></div></div>`;
