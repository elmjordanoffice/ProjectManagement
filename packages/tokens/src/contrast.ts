/** WCAG 2.2 contrast, used by the token tests to prove every text pairing passes. */
type RGBA = [number, number, number, number];

export function parseColor(value: string): RGBA {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const h = hex[1]!;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value);
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1]!.split(',').map((p) => p.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
  }
  throw new Error(`Unsupported colour: ${value}`);
}

/** Paints `top` (which may be translucent) over an opaque `under`, returning an opaque hex colour. */
export function over(top: string, under: string): string {
  const [r, g, b, a] = parseColor(top);
  const [ur, ug, ub] = parseColor(under);
  const mix = (c: number, u: number) => Math.round(a * c + (1 - a) * u);
  return `#${[mix(r, ur), mix(g, ug), mix(b, ub)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function luminance(value: string): number {
  const [r, g, b] = parseColor(value).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
