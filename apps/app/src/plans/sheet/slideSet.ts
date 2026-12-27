/**
 * How a slide is set. Its letters and its margins are shares of its width, so a slide says as much on a phone as on a wall,
 * and a slide that is too full is too full everywhere.
 */
import type { Locale } from '@almodeer/i18n';
import type { Slide } from '../kickoffContent';

/** What part of the slide's width the letters are: as a slide starts out, and one step smaller, where its words are many. */
const PARTS = { title: [15, 18.5], line: [27, 33] } as const;
/** Nothing on a slide is smaller than this in the reader's own size of text. */
const LEAST = { title: 17, line: 13 } as const;
/** Arabic's letters are lower than their size, and stand further apart. */
const TALL = { en: { title: 1.08, line: 1.34 }, ar: { title: 1.36, line: 1.62 } } as const;
const LARGER = { en: 1, ar: 1.08 } as const;
/** English's letters stand closer the larger they are: in a title by this much of their size. */
export const CLOSER = -0.036;

export type Step = 0 | 1;

export interface SlideSet {
  title: { fontSize: number; lineHeight: number; letterSpacing: number };
  line: { fontSize: number; lineHeight: number; letterSpacing: number };
  foot: { fontSize: number; lineHeight: number };
  /** What a slide's words stand clear of its edges by. */
  margin: { side: number; top: number; bottom: number };
  /** Between the title and the first line, between two lines, and what a line's own mark takes. */
  gap: number;
  between: number;
  mark: number;
  height: number;
  /** Over the foot. */
  over: number;
  /** How tall the title and its lines may be together. */
  room: number;
  /** The reader's letters are larger than a slide's: it is as tall as its words, and never takes one of them away. */
  loose: boolean;
  /** What a height in these letters is in a slide's own. */
  own: number;
}

/** `word` is how wide the longest word of the title is, in sizes of its letters, and `beside` what stands beside the title: it is set smaller sooner than a word of it is broken. */
export function slideSet(width: number, scale: number, step: Step, language: Locale, { word, beside }: { word: number; beside: number } = { word: 0, beside: 0 }): SlideSet {
  const share = width / PARTS.line[step];
  const line = Math.max(share, LEAST.line * scale);
  const side = width / 15;
  const holds = (width - side * 2 - beside - 1) / (word * LARGER[language]);
  const title = Math.min(Math.max(width / PARTS.title[step], LEAST.title * scale), Math.max(holds, LEAST.title));
  const foot = Math.max(width / 66, 13 * scale);
  const tall = TALL[language];
  const height = (width * 9) / 16;
  const margin = { side, top: width / 15.5, bottom: width / 24 };
  const set = (size: number, by: number, tracking: number) => ({ fontSize: size * LARGER[language], lineHeight: Math.round(size * LARGER[language] * by), letterSpacing: language === 'ar' ? 0 : size * tracking });
  const over = width / 20;
  const footLine = Math.round(foot * (language === 'ar' ? 1.6 : 1.4));
  // A phone's letters are at most a little larger than its slide's own, and a slide still holds what it holds elsewhere.
  const loose = line > share * 1.08;
  return {
    title: set(title, tall.title, CLOSER),
    line: set(line, tall.line, -0.012),
    foot: { fontSize: foot, lineHeight: footLine },
    margin,
    gap: width / 26,
    between: line * 0.42,
    mark: line * 1.05,
    height,
    over,
    room: height - margin.top - margin.bottom - footLine - over,
    loose,
    own: loose ? (share / line) ** 2 : 1,
  };
}

/** How much a slide has to say. Its letters are not made larger again before it says less than when they had to be made smaller. */
export const saidOn = ({ title, points }: Pick<Slide, 'title' | 'points'>): number => title.length * 2 + points.reduce((all, p) => all + p.length + 30, 0);
