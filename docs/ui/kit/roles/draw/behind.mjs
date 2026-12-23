/**
 * What stands behind one piece of work, standing up: a face for each step and a stone for each thing that follows. The phone's half of the chain in `draw/chain.mjs`, for a
 * page that has already named the work itself over its question.
 */
import { L, env } from '../../lib/env.mjs';
import { heightOf } from '../../lib/measure.mjs';
import { frame, label, vline, hline } from '../../draw/frame.mjs';
import { face, stoneAt } from '../../draw/marks.mjs';
import { most } from '../../tokens.mjs';

/** The same steps lying down, for a tablet and a desktop: a face, the line on to the next, and its words under it, so the order is read along one line. */
export function along(w, then, wait) {
  if (w / env.scale < 560) return behind(w, then, wait); const k = env.scale; const F = 48; const wire = { line: 'var(--planned)', w: 1.5 }; const labels = []; let svg = ''; const endW = wait?.n ? 148 * k : 0; const room = w - endW; const weigh = then.map((t) => t.wide ?? 1); const unit = room / weigh.reduce((a, b) => a + b, 0); let x = 0; let h = 0; const y = F / 2;
  then.forEach((t, i) => { const own = weigh[i] * unit; const words = `<span class="nm two" data-lines="4" style="font-size:1rem;line-height:1.375rem">${t.name}</span><span class="t-note mute" style="display:block;text-wrap:balance">${t.short}</span>`; labels.push(label(x, 0, face(t.who[0], t.who[2]), { w: F }), label(x, F + 10, words, { w: own - 28 })); h = Math.max(h, heightOf(words, own - 28)); if (i + 1 < then.length || endW) svg += hline(x + F + 10, x + own - 10, y, wire); x += own; });
  if (endW) { const num = wait.n > most.stones; /* Five in a row, or six where five would leave one alone. */ const per = wait.n % 5 === 1 ? 6 : 5; if (!num) for (let i = 0; i < wait.n; i += 1) svg += stoneAt('open', room + 9 + (i % per) * 21, y + 6 - (Math.ceil(wait.n / per) - 1) * 8.5 + Math.floor(i / per) * 17); const words = `<span class="nm" style="display:block;font-size:1rem;line-height:1.375rem">${wait.words[0]}</span><span class="t-note mute" style="display:block;text-wrap:balance">${wait.words[1]}</span>`; labels.push(label(room, F + 10, words, { w: endW })); h = Math.max(h, heightOf(words, endW)); }
  return frame({ w, h: F + 10 + h, svg, labels });
}
/** `then` [{who, name, short}], `wait` {n, words: [how many, what]}. */
export function behind(w, then, wait) {
  if (!then.length && !wait?.n) return ''; const k = env.scale; const F = 40; const at = F + 14; const wire = { line: 'var(--planned)', w: 1.5 }; const labels = []; let svg = ''; let y = 0;
  then.forEach((t, i) => { const words = `<span class="nm two" data-lines="4" style="font-size:1rem;line-height:1.375rem">${t.name}</span><span class="t-note mute" style="display:block">${t.short}</span>`; const h = Math.max(F, heightOf(words, w - at)); labels.push(label(0, y, face(t.who[0], t.who[2], 'phone'), { w: F }), label(at, y - 1, words, { w: w - at })); const next = y + h + 18; if (i + 1 < then.length || wait?.n) svg += vline(F / 2, y + F + 4, i + 1 < then.length ? next - 4 : next + 2, wire); y = next; });
  if (wait?.n) {
    const num = wait.n > most.stones; const K = Math.min(k, 1.3); const step = 20.6 * K; const per = Math.max(5, Math.min(wait.n, Math.floor((w - 2) / step))); const rows = Math.ceil(wait.n / per); y += 6;
    if (!num) { for (let i = 0; i < wait.n; i += 1) svg += stoneAt('open', 10 * K + (i % per) * step, y + 12 * K + Math.floor(i / per) * 18 * K, K); y += rows * 18 * K + 2; }
    const words = `<b class="b">${wait.words[0]}</b> <span class="mute">${wait.words[1]}</span>`; labels.push(label(0, y, `<span class="t-note" style="display:block">${words}</span>`, { w })); y += heightOf(`<span class="t-note" style="display:block">${words}</span>`, w);
  }
  return frame({ w, h: y, svg, labels, alt: L(`${wait?.n ?? 0} more wait`, `${wait?.n ?? 0} بالانتظار`) });
}
