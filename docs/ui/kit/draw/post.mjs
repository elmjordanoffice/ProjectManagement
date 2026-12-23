/**
 * The post: what we promised, as one line that time, money and work are all measured to. Every lane is drawn as a share
 * of its own promise on one scale, so the post stands at the same place for all three, and each lane names its promise where
 * it meets the post. Solid has happened. Both landings are drawn wherever they fall: past the post, dashed and red to where it lands at the pace so far, with the ink
 * diamond of «if the rest goes to plan» on the way; inside the promise, a dashed ink line from what is used to an ink diamond at its true share. Red is only past the post.
 * A landing too near the post to be seen beside it stands on it, and the post opens for it.
 */
import { forms } from '../tokens.mjs';
import { L, env } from '../lib/env.mjs';
import { apartLines, heightOf, linesOf, widthOf } from '../lib/measure.mjs';
import { frame, label, hline, vline, path } from './frame.mjs';
import { bar, milestone } from './marks.mjs';
import { small as smallLine, note } from './bars.mjs';

/** Only whole dashes, 8 long and 4 apart, in the middle of the room between two marks, 4 clear of each: a crumb of a dash reads as a mark of its own. */
const dashes = (a, b, y, o) => { const n = Math.floor((b - a + 4) / 12); if (n < 1) return ''; const x = a + (b - a - (n * 12 - 4)) / 2; return Array.from({ length: n }, (_, i) => hline(x + i * 12, x + i * 12 + 8, y, o)).join(''); };
/** A landing nearer than this to the post stands on it. */
const ON_POST = 8;
const basis = (words, room, o) => { const all = apartLines(words, room, o); return all.length > 1 ? all.map((v) => `<span style="display:block">${v}</span>`).join('') : words; };

/** `lanes` [{name, promise, used, usedWords, plan, pace, big, say, also}] with `used`, `plan` and `pace` as shares of the promise (1 is the promise). A lane with no forecast has neither. `also` says its own colours. `usedShort`, `sayShort` and `alsoShort` are for a phone. */
export function post(w, { lanes, grow = 1 }) {
  const k = env.scale; const at = w / k; const wide = at >= forms.post[1]; const small = at < forms.post[0]; const labels = []; let svg = ''; let over = ''; const s = smallLine(); const n = note();
  const x0 = small ? 0 : (wide ? 104 : 72) * k; const X1 = small ? w : wide ? Math.min(w * 0.66, w - 348 * k) : w * 0.56; const max = 1.46; const X = (v) => x0 + (v / max) * (X1 - x0); const px = X(1); const top = n + (small ? 8 : 18); const title = (small ? (env.rtl ? 36 : 30) : env.rtl ? 42 : 34) * Math.min(k, 1.6); const big0 = (small ? 24 : env.rtl ? 28 : 28) * Math.min(k, 1.6) / k;
  const room = small ? px - 12 : w - X1 - 24; const bars = []; let y = top; /* A landing just inside the promise stands under its label: every label then moves up, so they keep one height. */ const up = lanes.some((l) => [l.plan, l.pace].some((v) => v && v < 1 && px - X(v) < 76 * k)) ? 6 : 0;
  lanes.forEach((l) => {
    const big = `<span class="t-title${l.pace > 1 ? ' latew' : ''}" style="display:block">${l.big}</span>`; const words = basis(small ? l.sayShort ?? l.say : l.say, room, { size: 14, weight: 600 }); const say = words && `<span class="t-note" style="display:block">${words}</span>`; const also = basis(small ? l.alsoShort ?? l.also : l.also, room, { size: small ? 13 : 14 }); const used = small ? l.usedShort ?? l.usedWords : l.usedWords; const more = also ? `<span class="${small ? 't-small' : 't-note'}" style="display:block">${also}</span>` : '';
    const tall = title * linesOf(l.big, room, { size: big0, weight: 600 }) + (words ? heightOf(say, room) : 0) + (also ? heightOf(more, room) : 0); let b;
    if (small) {
      /* The lane's name and its promise share a line while both fit; with large text the promise stands first, at the post. */
      const own = widthOf(l.name) + 14; const promised = widthOf(l.promise, { size: 13, weight: 600 }) + 10; const promise = label(px - 8, y, `<b class="t-small b nb">${l.promise}</b>`, { w: promised, a: 'end' }); if (own + promised > px - 8) y += s;
      /* In the order the eye takes them: whose lane, where it lands, what was promised, what is used. */
      labels.push(label(0, y, `<span class="t-note mute">${l.name}</span>`, { w: own }), label(0, y + n - 1, big + say + more, { w: room }), promise);
      b = y + n + tall + 10; labels.push(label(0, b + 9, `<span class="t-small mute">${used}</span>`, { w: room })); bars.push(b); y = b + 9 + linesOf(used, room, { size: 13 }) * s + 11;
    } else {
      b = y + Math.max(s + 14, title * 0.6); const usedW = px - x0 - 12;
      labels.push(label(0, b - 13 * k, `<span class="t-body b">${l.name}</span>`, { w: x0 - 8 }), label(X1 + 24, b - title * 0.56, big + say + more, { w: room }), label(px - 10, b - s - 7 - up, `<b class="t-note b nb">${l.promise}</b>`, { w: 120 * k, a: 'end' }), label(x0, b + 12, `<span class="t-note mute bal" style="display:block">${used}</span>`, { w: usedW }));
      bars.push(b); y = b + Math.max(tall - title * 0.56, 12 + linesOf(used, usedW) * n) + (wide ? 22 : 24);
    }
  });
  const headW = widthOf(L('What we promised', 'ما التزمنا به'), { weight: 600 }) + 10; labels.unshift(label(Math.min(px, w - headW / 2), 0, `<span class="t-note b nb">${L('What we promised', 'ما التزمنا به')}</span>`, { w: headW, a: 'mid' }));
  /* The post, open for 4 above and below a landing that stands on it. */
  let from = n + 5; const post = (to) => { svg += vline(px, from, to, { line: 'var(--ink)', w: 2, cap: 'round' }); };
  lanes.forEach((l, i) => {
    const b = bars[i]; const spot = (v, r) => (v ? { x: Math.abs(X(v) - px) < ON_POST ? px : X(v), r, past: v > 1 } : null); const used = X(0) + (X(l.used) - X(0)) * grow; const plan = spot(l.plan, 6.5); const pace = spot(l.pace, 7.5);
    if (plan?.x === px) plan.r = 5; const gap = plan && pace ? Math.abs(plan.x - pace.x) : 99; const same = gap < (pace?.past ? ON_POST : 16); /* Two landings of one kind stand as one mark where they would touch; an ink and a red one shrink instead. */ if (!same && gap < 16) plan.r = pace.r = 5; const marks = [!same && plan, pace].filter(Boolean).sort((p, q) => p.x - q.x); const red = pace?.past;
    if (marks.some((m) => m.x === px)) { post(b - 9.5); from = b + 9.5; }
    /* Inside the promise: ink, from what is used to the landing, and quiet on to the post. */
    const last = marks.filter((m) => m.x < px || !m.past).at(-1); let at = used + 4; for (const m of marks.filter((m) => m.x < px || !m.past)) { svg += dashes(at, m.x - m.r - 4, b, { line: 'var(--ink)', w: 2.25 }); at = m.x + m.r + 4; }
    if (!last) svg += hline(X(l.used), px - (marks.some((m) => m.x === px) ? 9 : 0), b, { line: 'var(--planned)', w: 1.5 }); else if (px - at > 8) svg += hline(at, px, b, { line: 'var(--planned)', w: 1.5 });
    over += bar(X(0), used, b, { h: 10 });
    /* Past the promise: red, to where it lands at the pace so far. */
    if (red) { let a = px + (marks.some((m) => m.x === px) ? 9 : 4); for (const m of marks.filter((q) => q.x > px)) { over += dashes(a, m.x - m.r - 4, b, { line: 'var(--late)', w: 6 }); a = m.x + m.r + 4; } }
    over += marks.map((m) => milestone(m === pace && red ? 'late' : 'forecast', m.x, b, m.r)).join('');
  });
  post(bars.at(-1) + 22);
  return frame({ w, h: small ? y - 11 : Math.max(y - (wide ? 22 : 24), bars.at(-1) + 24), svg, over, labels });
}
