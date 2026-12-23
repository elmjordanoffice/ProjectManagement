/**
 * Names beside marks that stand close together, as Plan's flags do it: each name keeps to the reading side of its own stem, on one line. Placed from the last to the first, one
 * takes a step further from the line than any later one it would touch, so no stem runs through a name.
 */
/** `items` in the order of their `x`, each with `width`, and `n` lines where its name needs more than one. Gives each its step, 0 nearest the line. */
export const stairs = (items, { gap = 8, stem = 9 } = {}) => { for (let i = items.length - 1; i >= 0; i -= 1) { const r = items[i]; r.s = Math.max(-1, ...items.slice(i + 1).filter((o) => o.x < r.x + stem + r.width + gap).map((o) => o.s + (o.n ?? 1) - 1)) + 1; } return items; };
