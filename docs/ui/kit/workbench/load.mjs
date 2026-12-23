/**
 * Each person's weeks. The figures are the working days of planned work in each of eight weeks from Sunday 7 March (`tasks.workload`), five days to a week. They count the plan's own
 * dates, so work that is late and hasn't moved isn't in them.
 *
 * A block is as tall as its days. All of it is planned and none of it has begun, so every block is an outline. What stands over the line of five days is a block of its own on top of that
 * line, with a heavier outline and slanting lines in it: how much work a person has is never told by colour, and never in red beside a face.
 */
import { env, L, day, iso, date, shortDate, workingDays, count } from '../lib/env.mjs';
import { path, frame, label, hline } from '../draw/frame.mjs';

export const WEEKS = ['2027-03-07', '2027-03-14', '2027-03-21', '2027-03-28', '2027-04-04', '2027-04-11', '2027-04-18', '2027-04-25'];
export const LOAD = { yousef: [5, 5, 5, 5, 5, 5, 5, 1], tariq: [5, 9, 10, 10, 10, 6, 5, 1], sami: [10, 10, 6, 5, 5, 5, 5, 1], rami: [0, 4, 5, 5, 5, 5, 5, 1], lina: [0, 0, 0, 0, 0, 0, 0, 4] };
/** Weeks one after another with the same work over the line: [first week, last week, days over]. */
const runs = (list) => { const out = []; list.forEach((d, i) => { const o = d - 5; if (o <= 0) return; const r = out.at(-1); if (r && r[1] === i - 1 && r[2] === o) r[1] = i; else out.push([i, i, o]); }); return out; };
const overSaid = (n) => L(`${n} ${n === 1 ? 'day' : 'days'} over`, `${count(n, [], ['يوم واحد', 'يومان', 'أيام', 'يومًا', 'يوم'])} فوق الطاقة`);
/** The most a person has over the line, once, in words: from the first of those weeks to the last one's Thursday. */
export const peak = (k) => { const r = runs(LOAD[k]).sort((a, b) => b[2] - a[2])[0]; if (!r) return ''; const from = WEEKS[r[0]]; const to = iso(day(WEEKS[r[1]]) + 4); return L(`<b class="b">${overSaid(r[2])}</b> each week, ${shortDate(from)} to ${shortDate(to)}`, `<b class="b">${overSaid(r[2])}</b> كل أسبوع، من ${shortDate(from)} إلى ${shortDate(to)}`); };

/** Slanting lines inside a box, cut at its edges. */
const slant = (x, top, w, h) => { const foot = top + h; let d = ''; for (let c = 7; c < w + h; c += 7) d += `M${(x + Math.max(0, c - h)).toFixed(1)} ${(foot - Math.min(c, h)).toFixed(1)}L${(x + Math.min(c, w)).toFixed(1)} ${(foot - Math.max(0, c - w)).toFixed(1)}`; return path(d, { line: 'var(--ink)', w: 1, op: 0.55 }); };
const box = (x, top, w, h, line, sw, r) => `<rect x="${(x + sw / 2).toFixed(1)}" y="${(top + sw / 2).toFixed(1)}" width="${(w - sw).toFixed(1)}" height="${(h - sw).toFixed(1)}" rx="${r}" fill="var(--paper-here,var(--paper))" stroke="${line}" stroke-width="${sw}"/>`;
/** `said` writes the days over beside each run of weeks. A phone says the most of it once under the name. */
export const loadRow = (w, k, { said = true, unit = 7 } = {}) => {
  const list = LOAD[k]; const pitch = w / 8; const bw = Math.min(56, pitch - (said ? 22 : 7)); const most = Math.max(...list); const lift = env.rtl ? 24 : 21; const up = said && most > 5 ? lift + 1 : 2; const base = up + Math.max(5, most) * unit; const cap = base - 5 * unit; let svg = hline(0, w, base, { line: 'var(--hair)', w: 1 }) + hline(0, w, cap, { line: 'var(--planned)', w: 1 }); let over = '';
  list.forEach((d, i) => { if (!d) return; const x = i * pitch + (pitch - bw) / 2; const h = Math.min(d, 5) * unit; over += box(x, base - h, bw, h, 'var(--ink)', 1.5, 4); if (d > 5) { const o = (d - 5) * unit; over += box(x, cap - o, bw, o, 'var(--ink)', 2, Math.min(4, o / 2 - 1)) + slant(x + 2, cap - o + 2, bw - 4, o - 4); } });
  const labels = said ? runs(list).map(([a, b, n]) => label(((a + b + 1) / 2) * pitch, cap - n * unit - lift, `<b class="t-small b nb">${overSaid(n)}</b>`, { w: Math.max((b - a + 1) * pitch, L(84, 124)), a: 'mid' })) : [];
  return frame({ w, h: base + 1, svg, over, labels, alt: list.map((d, i) => L(`week of ${date(WEEKS[i])}, ${workingDays(d)}`, `أسبوع ${date(WEEKS[i])}، ${workingDays(d)}`)).join(env.rtl ? '، ' : ', ') });
};
/** Which weeks have a name on the scale: every one where there is room, or this week, the first of a new month and the last. */
export const scaleWeeks = (all) => WEEKS.map((d, i) => (all || !i || i === WEEKS.length - 1 || d.slice(5, 7) !== WEEKS[i - 1].slice(5, 7) ? (i ? shortDate(d) : L('This week', 'هذا الأسبوع')) : ''));
