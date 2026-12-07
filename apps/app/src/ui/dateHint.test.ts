import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { parseDay } from '../lib/dates';

/** The dates written in a line: "24 March 2027", "24 مارس 2027" or "2027-03-24". */
const examples = (line: string) => line.match(/\d{1,2} \S+ \d{4}|\d{4}-\d{2}-\d{2}/g) ?? [];

describe('the hint under an empty date field', () => {
  it.each([
    ['English', en.common.dateHint],
    ['Arabic', ar.common.dateHint],
  ])('gives examples in %s that the field reads back as the same day', (_, hint) => {
    const found = examples(hint);
    // A written form and the ISO form, so either way of typing is shown.
    expect(found).toHaveLength(2);
    for (const example of found) expect(parseDay(example), example).toBe('2027-03-24');
  });
});
