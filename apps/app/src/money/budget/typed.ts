import { minorToDecimal, toMinor } from '@almodeer/domain';

/** An amount typed as the person writes it ("64,000.00", "-1500") in whole minor units, or null when it cannot be read exactly. */
export function typedMinor(text: string, digits: number): bigint | null {
  const plain = text
    .replace(/[٠-٩۰-۹]/g, (d) => String((d.charCodeAt(0) & 0xf) % 10))
    .replace(/[\s,٬]/g, '')
    .replace(/٫/g, '.')
    .replace(/^−/, '-');
  const negative = plain.startsWith('-');
  const figure = negative ? plain.slice(1) : plain;
  if (!/^\d+(\.\d+)?$/.test(figure)) return null;
  try {
    const minor = toMinor(figure, digits);
    return negative ? -minor : minor;
  } catch {
    return null;
  }
}

/** An amount as a field holds it to be changed: "420,000", and its last digits only where it has them. */
export function typedOf(minor: string, digits: number): string {
  const [whole = '', part = ''] = minorToDecimal(BigInt(minor), digits).split('.');
  return `${whole.replace(/\B(?=(\d{3})+$)/g, ',')}${/[1-9]/.test(part) ? `.${part}` : ''}`;
}
