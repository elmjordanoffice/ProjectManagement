import { icons } from './icons.mjs';
/** An icon: 20 in lists and bars, 14 beside words. `flip` turns it round in Arabic (arrows and carets only). */
export const icon = (name, { size = 20, flip = false, cls = '' } = {}) => `<svg class="ic ${flip ? 'flip' : ''} ${cls}" width="${size}" height="${size}" viewBox="0 0 256 256" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
/** Deputy's stone, the brand's shape and orange. It is only ever Deputy. */
export const deputyStone = (w = 18) => `<svg width="${w}" height="${(w * 0.61).toFixed(1)}" viewBox="36.5 11.3 35 21.3" aria-hidden="true"><path fill="#FF5F1A" d="M70.94 20.52C70.39 14.34 64.98 11 54.82 11.89C44.66 12.78 36.52 17.31 37.06 23.48C37.67 30.46 42.34 33.06 54.87 31.96C67.4 30.87 71.55 27.49 70.94 20.52Z"/></svg>`;
export const attrs = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== false).map(([k, v]) => ` ${k}="${v === true ? '' : v}"`).join('');
export const join = (a, sep = '') => a.filter(Boolean).join(sep);
