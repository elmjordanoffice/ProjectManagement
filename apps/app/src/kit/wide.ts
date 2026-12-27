import { Platform, type TextStyle } from 'react-native';
import { estimateTextWidth } from '@almodeer/charts/geometry';

/** The letters words are set in. */
export type Face = Pick<TextStyle, 'fontFamily' | 'fontSize' | 'letterSpacing'>;

let pen: CanvasRenderingContext2D | null = null;
const known = new Map<string, number>();

/**
 * How wide words come out in a face, before they are drawn. A browser says it; the apps reckon it, a little wide. `came` is
 * how many times letters have come in (`useLettersCame`): a face that wasn't here yet was measured as another.
 */
export function wideIn(text: string, face: Face, came: number): number {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return estimateTextWidth(text, face.fontSize as number);
  const font = `${face.fontSize as number}px ${face.fontFamily}`;
  const key = `${came}|${font}|${text}`;
  const before = known.get(key);
  if (before !== undefined) return before;
  pen ??= document.createElement('canvas').getContext('2d');
  if (!pen) return estimateTextWidth(text, face.fontSize as number);
  pen.font = font;
  const width = pen.measureText(text).width + text.length * ((face.letterSpacing as number) ?? 0);
  if (known.size > 20_000) known.clear();
  known.set(key, width);
  return width;
}
