/**
 * Every drawing is worked out from the reading side: `s` grows from the start edge, in both languages.
 * In Arabic the whole SVG is turned over (`scaleX: -1` on the Svg in React Native), which is safe
 * because no drawing holds text: labels are real text, placed from the start edge over the drawing, so
 * they shape as Arabic, grow with the reader's text size and can be read aloud.
 */
import { env } from '../lib/env.mjs';

const f = (n) => Number(n.toFixed(2));
export const path = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? 'none'}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ''}${o.cap ? ` stroke-linecap="${o.cap}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.join ? ` stroke-linejoin="${o.join}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}${o.id ? ` data-id="${o.id}"` : ''}${o.tag ? ` ${o.tag}` : ''}/>`;
export const hline = (a, b, y, o) => path(`M${f(a)} ${f(y)}H${f(b)}`, o);
export const vline = (x, a, b, o) => path(`M${f(x)} ${f(a)}V${f(b)}`, o);
export const rect = (x, y, w, h, r, o = {}) => `<rect x="${f(x)}" y="${f(y)}" width="${f(Math.max(0, w))}" height="${f(h)}" rx="${r}" fill="${o.fill ?? 'none'}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}/>`;
export const dot = (x, y, r, o = {}) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${o.fill ?? 'none'}"${o.line ? ` stroke="${o.line}" stroke-width="${o.w ?? 1.5}"` : ''}/>`;
export const group = (inner, o = {}) => `<g${o.id ? ` data-id="${o.id}"` : ''}${o.cls ? ` class="${o.cls}"` : ''}${o.at ? ` transform="translate(${f(o.at[0])} ${f(o.at[1])})"` : ''}>${inner}</g>`;

/**
 * A label: `s` from the start edge, `y` from the top, always with its width; `a` is where `s` falls in it. Its words stand on
 * a patch of the page's own ground, 4 wider at each side, so no line ever runs through a word. In React
 * Native the patch is the inner view's background colour.
 * `mid` puts `y` at the label's middle, however many lines its words take: a name beside its mark is never placed by a guess.
 * `silent` keeps an axis's words from a screen reader. `lands` marks words that give a landing: they fade while the marks travel.
 */
export const label = (s, y, html, { w = 160, a = 'start', cls = '', id, lane, mid, silent, lands, tag } = {}) => {
  const left = a === 'mid' ? s - w / 2 : a === 'end' ? s - w : s; const kind = [a !== 'start' && `at-${a}`, mid && 'midway', lands && 'lands', cls].filter(Boolean).join(' ');
  return `<div class="lb${kind ? ` ${kind}` : ''}"${id ? ` data-id="${id}"` : ''}${lane ? ` data-lane="${lane}"` : ''}${silent ? ' aria-hidden="true"' : ''}${tag ? ` ${tag}` : ''} style="inset-inline-start:${f(left)}px;top:${f(y)}px;width:${f(w)}px;text-align:${a === 'mid' ? 'center' : a}"><div class="gr">${html}</div></div>`;
};
/** Words the eye doesn't need because it sees the line they hang on: which milestone, which row. */
export const heard = (words) => `<span class="sr">${words}</span>`;
/**
 * `svg` lies under the labels: the axis, the strands, a trace, everything a label may cover. `over` lies above them: the lines and marks that carry the
 * reading, which nothing may cover. In React Native that is one Svg, the labels, then a second Svg that takes no touches.
 */
const layer = (w, h, inner, cls, said) => `<svg width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}"${[env.rtl && 'turned', cls].some(Boolean) ? ` class="${[env.rtl && 'turned', cls].filter(Boolean).join(' ')}"` : ''}${said ? ` role="img" aria-label="${said.replace(/"/g, '&quot;')}"` : ' aria-hidden="true"'}>${inner}</svg>`;
/**
 * While a change is tried the marks travel and the words don't: what the drawing said fades out in the first fifth, nothing is said on the way, and the new
 * dates fade in at their own places in the last third. `t` is the movement's clock, 0 to 1. No date is ever read from a mark on its way.
 */
export const wordsAt = (t = 1) => (t >= 1 ? { arrived: true, show: 1 } : t < 0.21 ? { arrived: false, show: 1 - t / 0.21 } : { arrived: true, show: Math.max(0, (t - 0.69) / 0.31) });
/** `step` is a day's length, across or down (`down`), written on the drawing so that a check can measure it: a length always equals the number beside it. */
export const frame = ({ w, h, svg, over = '', labels = [], alt, step, down, show = 1 }) => `<div class="draw"${step ? ` data-step="${step.toFixed(4)}"` : ''}${down ? ' data-down' : ''} style="height:${f(h)}px${show < 1 ? `;--words:${show.toFixed(2)}` : ''}">${layer(w, h, svg, '', alt)}${labels.join('')}${over ? layer(w, h, over, 'over', '') : ''}</div>`;

/** A scale from days to points: `at(day)`; one day is always `per` points, so drawn length equals value. */
export const scale = (from, to, a, b) => { const per = (b - a) / (to - from); return { per, at: (d) => a + (d - from) * per }; };

/** A smooth line through dated points that never overshoots one (monotone cubic). */
export const curve = (P) => {
  const n = P.length; if (n < 2) return ''; const d = []; const m = [];
  for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0] || 1e-6));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (P[i + 1][0] - P[i - 1][0])) / ((2 * P[i + 1][0] - P[i][0] - P[i - 1][0]) / d[i - 1] + (P[i + 1][0] + P[i][0] - 2 * P[i - 1][0]) / d[i]);
  let s = `M${f(P[0][0])},${f(P[0][1])}`;
  for (let i = 0; i < n - 1; i++) { const h = (P[i + 1][0] - P[i][0]) / 3; s += `C${f(P[i][0] + h)},${f(P[i][1] + m[i] * h)} ${f(P[i + 1][0] - h)},${f(P[i + 1][1] - m[i + 1] * h)} ${f(P[i + 1][0])},${f(P[i + 1][1])}`; }
  return s;
};
/** The same curve standing up: time runs down, the value runs across. */
export const curveDown = (P) => curve(P.map(([x, y]) => [y, x])).replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, a, b) => `${b},${a}`);
