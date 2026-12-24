import { describe, expect, it } from 'vitest';
import type { ClientEmail, KickoffOutline } from '@almodeer/domain';
import { contentWith, keptOf, lacks, letterOf, plainText, slidesOf, tidySlides, withSlides, type Content } from './kickoffContent';

const ref = { kind: 'fact' as const, id: '0199a000-0000-7000-8000-000000000001', label: 'Clause 2.1' };
const outline: KickoffOutline = {
  language: 'en',
  slides: [
    { id: 's1', title: 'Welcome', points: ['Who is here'], refs: [] },
    { id: 's2', title: 'Key dates', points: ['Design', 'Go-live'], refs: [ref] },
  ],
  unverified: ['23'],
};
const email: ClientEmail = { language: 'en', subject: 'Hello', body: 'Dear Salma,\n\nWe start soon.', refs: [ref], unverified: [] };
const deck: Content = { outline, email: null };
const letter: Content = { outline: null, email };
const slide = (n: number) => `Slide ${n}`;

describe('the papers for the kick-off as they are written over', () => {
  it('come back as they were where nothing was typed', () => {
    expect(contentWith(deck, keptOf(deck))).toEqual(outline);
    expect(contentWith(letter, keptOf(letter))).toEqual(email);
  });
  it('keep a slide’s sources with it wherever it moves, and leave out what nobody wrote', () => {
    const [first, second] = slidesOf(keptOf(deck));
    const slides = [{ ...second!, points: [' Design ', '', 'Go-live'] }, first!, { id: 'new', title: '', points: [''], refs: [] }];
    expect(contentWith(deck, { slides: withSlides(slides) })).toEqual({ ...outline, slides: [outline.slides[1], outline.slides[0]] });
  });
  it('are the same words with a point just begun in them, so it stays while they are kept', () => {
    const [first, second] = slidesOf(keptOf(deck));
    const begun = withSlides([first!, { ...second!, points: ['Design', '', 'Go-live'] }, { id: 'new', title: '', points: [], refs: [] }]);
    expect(tidySlides(begun)).toEqual(keptOf(deck).slides);
    expect(slidesOf({ slides: withSlides([{ id: 'x', title: 'Next steps', points: [''], refs: [] }]) })[0]?.points).toEqual(['']);
  });
  it('wait for a title, a subject and a text', () => {
    expect(lacks(deck, keptOf(deck))).toBeNull();
    expect(lacks(deck, { slides: withSlides([{ id: 'x', title: ' ', points: ['A point'], refs: [] }]) })).toBe('slide');
    expect(lacks(deck, { slides: withSlides([{ id: 'x', title: '', points: [], refs: [] }]) })).toBeNull();
    const kept = keptOf(letter);
    expect(lacks(letter, kept)).toBeNull();
    expect(lacks(letter, { ...kept, subject: { ...kept.body!, text: ' ' } as never })).toBe('email');
  });
  it('are copied as plain words', () => {
    expect(plainText(letter, keptOf(letter), slide)).toBe('Hello\n\nDear Salma,\n\nWe start soon.');
    expect(plainText(deck, keptOf(deck), slide)).toBe('Slide 1: Welcome\n- Who is here\n\nSlide 2: Key dates\n- Design\n- Go-live');
    expect(letterOf(keptOf(letter)).subject).toBe('Hello');
  });
});
