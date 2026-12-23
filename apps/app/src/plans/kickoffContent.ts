/**
 * The two papers for the kick-off as the writer keeps words (`writer.ts`): the slides as one table, a row for each, and the
 * email as its subject and its text. What Deputy linked to a slide stays with it.
 */
import type { ClientEmail, KickoffOutline, SectionValue, TableRow } from '@almodeer/domain';

/** The most that the server keeps. */
export const MOST = { slides: 16, points: 8 } as const;

export type Kept = Readonly<Record<string, SectionValue>>;
export type Content = { outline: KickoffOutline; email: null } | { outline: null; email: ClientEmail };

const ours = { origin: 'manager', why: null, check: null } as const;
const text = (words: string): SectionValue => ({ block: 'text', text: words, ...ours, refs: [] });

/** Each point is a line, ended by its own break, so that a point nobody has written yet is one too. */
const joined = (points: readonly string[]): string => points.map((p) => `${p}\n`).join('');
const split = (points = ''): string[] => points.split('\n').slice(0, -1);

export const slideRow = (id: string): TableRow => ({ id, cells: { title: '', points: '' }, ...ours, refs: [] });

export function keptOf({ outline, email }: Content): Kept {
  if (email) return { subject: text(email.subject), body: text(email.body) };
  return { slides: { block: 'table', rows: outline.slides.map((s) => ({ ...slideRow(s.id), cells: { title: s.title, points: joined(s.points) }, refs: s.refs })) } };
}

const rowsOf = (kept: Kept): readonly TableRow[] => (kept.slides?.block === 'table' ? kept.slides.rows : []);
const wordsOf = (kept: Kept, key: string): string => (kept[key]?.block === 'text' ? kept[key].text : '');

export interface Slide {
  id: string;
  title: string;
  /** A point still empty is one that somebody is about to write. */
  points: string[];
  refs: TableRow['refs'];
}

export const slidesOf = (kept: Kept): Slide[] => rowsOf(kept).map(({ id, cells, refs }) => ({ id, title: cells.title ?? '', points: split(cells.points), refs }));

export const withSlides = (slides: readonly Slide[]): SectionValue => ({
  block: 'table',
  rows: slides.map(({ id, title, points, refs }) => ({ ...slideRow(id), cells: { title, points: joined(points) }, refs })),
});

/** The slides without the points and the slides that nobody has written anything in. */
export function tidySlides(value: SectionValue): SectionValue {
  if (value.block !== 'table') return value;
  const slides = slidesOf({ slides: value }).map((s) => ({ ...s, points: s.points.filter((p) => p.trim()) }));
  return withSlides(slides.filter((s) => s.title.trim() || s.points.length));
}

export const letterOf = (kept: Kept): { subject: string; body: string } => ({ subject: wordsOf(kept, 'subject'), body: wordsOf(kept, 'body') });

/** What has to be there before it can be kept: a slide's title, the email's subject and text. */
export function lacks(of: Content, kept: Kept): 'slide' | 'email' | null {
  if (of.email) {
    const { subject, body } = letterOf(kept);
    return subject.trim() && body.trim() ? null : 'email';
  }
  return slidesOf(kept).some((s) => !s.title.trim() && s.points.some((p) => p.trim())) ? 'slide' : null;
}

/** The paper as the server keeps it, with these words in it. */
export function contentWith(of: Content, kept: Kept): KickoffOutline | ClientEmail {
  if (of.email) return { ...of.email, ...letterOf(kept) };
  const slides = slidesOf(kept)
    .map((s) => ({ ...s, title: s.title.trim(), points: s.points.map((p) => p.trim()).filter(Boolean).slice(0, MOST.points) }))
    .filter((s) => s.title);
  return { ...of.outline, slides };
}

/** As it is copied: into someone's own email, or beside the slides they build. */
export function plainText(of: Content, kept: Kept, slide: (number: number) => string): string {
  if (of.email) {
    const { subject, body } = letterOf(kept);
    return `${subject}\n\n${body}`;
  }
  return slidesOf(kept)
    .filter((s) => s.title.trim())
    .map((s, i) => [`${slide(i + 1)}: ${s.title}`, ...s.points.filter((p) => p.trim()).map((p) => `- ${p}`)].join('\n'))
    .join('\n\n');
}
