/** The four marks: a face is a person, a stone is a state, a tick is a day, a diamond is a milestone. */
import { marks } from '../tokens.mjs';
import { env, isOff } from '../lib/env.mjs';
import { path } from './frame.mjs';

const { tick, stone: S } = marks;

/**
 * A stone's outline inside a box of `w` by `h`, from its corner: a pebble, a little flatter below than above.
 * A state is told by the stone's stance as well as its colour: it lies when it is fine, sits up when it needs
 * a look, stands when it is late or over.
 */
const pebble = (w, h) => { const p = (x, y) => `${(x * w).toFixed(2)} ${(y * h).toFixed(2)}`; return `M${p(0, 0.55)}C${p(0, 0.2)} ${p(0.22, 0)} ${p(0.54, 0)}S${p(1, 0.17)} ${p(1, 0.52)}S${p(0.8, 1)} ${p(0.48, 1)}S${p(0, 0.86)} ${p(0, 0.55)}Z`; };
const standing = (w, h) => { const p = (x, y) => `${(x * w).toFixed(2)} ${(y * h).toFixed(2)}`; return `M${p(0.47, 0)}C${p(0.82, 0)} ${p(1, 0.24)} ${p(1, 0.55)}S${p(0.84, 1)} ${p(0.52, 1)}S${p(0, 0.86)} ${p(0, 0.55)}S${p(0.14, 0)} ${p(0.47, 0)}Z`; };

export const STATES = {
  done: { box: S.flat, fill: 'var(--ink)' },
  risk: { box: S.risen, fill: 'var(--risk)', line: 'var(--risk-edge)', w: 1.25 },
  late: { box: S.upright, fill: 'var(--late)' },
  open: { box: S.flat, line: 'var(--ink)', w: 1.6 },
  forecast: { box: S.flat, line: 'var(--ink)', w: 1.6, dash: '2.6 2.4' },
  none: { box: S.flat, none: true },
};
export const stoneWidth = (state) => STATES[state].box[0];
/** A stone standing on the ground line `y`, its middle at `x`. */
export const stoneAt = (state, x, y, k = 1) => {
  const t = STATES[state]; const [w, h] = t.box.map((n) => n * k);
  if (t.none) return path(`M${x - w * 0.3} ${y - h * 0.5}H${x + w * 0.3}`, { line: 'var(--planned)', w: 2, cap: 'round' });
  const inset = t.line ? (t.w * k) / 2 : 0;
  const d = (state === 'late' ? standing : pebble)(w - inset * 2, h - inset * 2);
  return `<g transform="translate(${(x - w / 2 + inset).toFixed(2)} ${(y - h + inset).toFixed(2)})">${path(d, { fill: t.fill ?? 'none', line: t.line, w: t.w, dash: t.dash })}</g>`;
};
/** A row of stones on one ground line, as its own small picture. Never stacked, never a chart of its own. */
/** Stones beside words grow with the words, and stand on the words' own line. `still` keeps them at their size where the room is fixed. */
export const stones = (states, { k: size = 1, gap = S.gap, alt, still } = {}) => {
  const k = size * (still ? 1 : env.scale);
  let x = 0; const foot = Math.ceil(16 * k); const parts = states.map((s) => { const w = stoneWidth(s) * k; const out = stoneAt(s, x + w / 2, foot, k); x += w + gap * k; return out; });
  const w = Math.ceil(Math.max(0, x - gap * k));
  return `<svg class="stones${env.rtl ? ' turned' : ''}" width="${w}" height="${foot}" viewBox="0 0 ${w} ${foot}"${alt ? ` role="img" aria-label="${alt}"` : ' aria-hidden="true"'}>${parts.join('')}</svg>`;
};
export const stone = (state, k = 1) => stones([state], { k });

/** A diamond with softened corners, as a milestone is drawn in the Schedule. */
export const diamond = (x, y, r) => { const q = r * 0.26; const n = (v) => v.toFixed(2); return `M${n(x - q)} ${n(y - r + q)}Q${n(x)} ${n(y - r - q * 0.2)} ${n(x + q)} ${n(y - r + q)}L${n(x + r - q)} ${n(y - q)}Q${n(x + r + q * 0.2)} ${n(y)} ${n(x + r - q)} ${n(y + q)}L${n(x + q)} ${n(y + r - q)}Q${n(x)} ${n(y + r + q * 0.2)} ${n(x - q)} ${n(y + r - q)}L${n(x - r + q)} ${n(y + q)}Q${n(x - r - q * 0.2)} ${n(y)} ${n(x - r + q)} ${n(y - q)}Z`; };
/**
 * The diamond of a forecast: four whole corners with one gap in the middle of each side, so the shape holds at 12 points. A dash pattern
 * can't do it, because its gaps fall anywhere, on a corner too.
 */
const corners = (x, y, r) => {
  const q = r * 0.13; const g = r * 0.27; const n = (v) => v.toFixed(2); const at = (a, b) => `${n(x + a)} ${n(y + b)}`;
  /* From the end of one arm, round the corner, to the end of the other. `g` is the gap, across. */
  const far = (r - g) / 2; const near = r - far;
  return `M${at(-far, -near)}L${at(-q, -r + q)}Q${at(0, -r - q * 0.1)} ${at(q, -r + q)}L${at(far, -near)}M${at(near, -far)}L${at(r - q, -q)}Q${at(r + q * 0.1, 0)} ${at(r - q, q)}L${at(near, far)}M${at(far, near)}L${at(q, r - q)}Q${at(0, r + q * 0.1)} ${at(-q, r - q)}L${at(-far, near)}M${at(-near, far)}L${at(-r + q, q)}Q${at(-r - q * 0.1, 0)} ${at(-r + q, -q)}L${at(-near, -far)}`;
};
/** The place a milestone has left: eight dots, one on each corner and one in the middle of each side. */
const dots = (x, y, r) => [[0, -1], [0.5, -0.5], [1, 0], [0.5, 0.5], [0, 1], [-0.5, 0.5], [-1, 0], [-0.5, -0.5]].map(([a, b]) => `M${(x + a * r).toFixed(2)} ${(y + b * r).toFixed(2)}h.01`).join('');
const GROUND = 'var(--paper-here,var(--paper))';
/** Where a forecast lands. `tone` is late ink when it is past its date; where two bases stand together, ink is «if the rest goes to plan». */
export const landing = (x, y, { tone = 'var(--ink)', r = 7, w = 1.9, tag = '' } = {}) => path(diamond(x, y, r), { fill: GROUND, tag: `data-mark ${tag}` }) + path(corners(x, y, r), { line: tone, w, cap: 'butt', join: 'round' });
/** Solid has happened, an outline is planned, four corners are a forecast, and dots are the place it has left. */
export const milestone = (state, x, y, r = 6, tag = '') => (state === 'forecast' ? landing(x, y, { r, tag }) : state === 'late' ? landing(x, y, { r, tone: 'var(--late)', tag }) : state === 'was' ? path(dots(x, y, r), { line: 'var(--planned)', w: 1.9, cap: 'round', tag: `data-mark ${tag}` }) : path(diamond(x, y, r), state === 'done' ? { fill: 'var(--ink)', tag: `data-mark ${tag}` } : { fill: GROUND, line: 'var(--ink)', w: 1.75, tag: `data-mark ${tag}` }));

/**
 * Ticks: one a day, standing on `y`. Tall has happened; short in quiet ink is planned; short on a dashed line is forecast (`kind: 'day'`).
 * A day off stands lowest. Past `marks.tick.most` days use a span bar: nobody counts sixty ticks.
 */
export const ticks = (from, n, x, y, { pitch = tick.pitch, kind = 'past', tone = 'var(--ink)', off = false } = {}) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const h = off && isOff(from + i) ? tick.off : kind === 'past' ? tick.tall : tick.short; const at = (x + i * pitch + tick.width / 2).toFixed(2);
    d += `M${at} ${y}V${y - h}`;
  }
  return path(d, { line: kind === 'plan' ? 'var(--planned)' : tone, w: tick.width, tag: `data-ticks="${n}"${kind === 'past' && tone === 'var(--late)' ? ' data-lost' : ''}` });
};
/** A span too long to count: a bar with its months marked. Solid has happened, outline is planned, dashed is forecast. */
export const bar = (a, b, y, { kind = 'past', tone = 'var(--ink)', h = marks.bar.height } = {}) => {
  const w = Math.max(b - a, 1.5);
  if (kind === 'past') return `<rect x="${a.toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${h}" rx="${Math.min(h / 2, w / 2)}" fill="${tone}" data-mark/>`;
  return `<rect x="${(a + 0.75).toFixed(2)}" y="${(y - h / 2 + 0.75).toFixed(2)}" width="${Math.max(w - 1.5, 0.1).toFixed(2)}" height="${h - 1.5}" rx="${(h - 1.5) / 2}" fill="none" stroke="${tone}" stroke-width="1.5"${kind === 'forecast' ? ' stroke-dasharray="4 3"' : ''} data-mark/>`;
};

/** A person: initials on a circle. Our side is neutral, you are ink, and colour means another company. */
export const face = (initials, side = 'us', size = 'medium') => `<span class="face f-${side}" style="--s:${marks.face[size]}px" aria-hidden="true">${initials}</span>`;
