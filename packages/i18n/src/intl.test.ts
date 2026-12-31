import { describe, expect, it } from 'vitest';
import { LOCALES, intlTag } from './format';
import * as browser from './intl';
import * as phone from './intl.native';

describe('how a language counts and joins on the phones, beside a browser', () => {
  const numbers = [...Array.from({ length: 1200 }, (_, n) => n), 1.5, 0.5, 2.25, 3.7, 11.5, 0.9996, 1.0001, -1, -2, -5, 100_003, 1_000_011, 2_000_000];

  it.each(LOCALES)('counts alike: %s', (locale) => {
    const [theirs, ours] = [browser.pluralRules(intlTag(locale)), phone.pluralRules(intlTag(locale))];
    expect(numbers.filter((n) => ours.select(n) !== theirs.select(n))).toEqual([]);
  });

  it.each(LOCALES)('joins alike: %s', (locale) => {
    const items = ['Design', 'التصميم', '4.3', '«الاختبار»', 'Build'];
    for (const type of ['conjunction', 'disjunction'] as const)
      for (let n = 0; n <= items.length; n++) expect(phone.listFormat(intlTag(locale), type).format(items.slice(0, n))).toBe(browser.listFormat(intlTag(locale), type).format(items.slice(0, n)));
  });
});
