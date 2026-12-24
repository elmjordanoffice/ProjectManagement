import { describe, expect, it } from 'vitest';
import { ar } from './messages/ar';
import { en } from './messages/en';

/** The pages whose buttons are read out with more than they show: `write` on the button, `writeSaid` for whoever hears it. */
const PAGES = ['budgetPage', 'scopePage', 'benefitPage', 'stagesView'] as const;

/** Someone who speaks to their screen says what they see, so what is heard has to begin with it (WCAG 2.5.3). */
describe('what a button is called', () => {
  it.each([
    ['en', en],
    ['ar', ar],
  ] as const)('begins with the words it shows (%s)', (_, words) => {
    const pairs: string[] = [];
    const wrong: string[] = [];
    const read = (at: Record<string, unknown>, path: string) => {
      for (const [key, value] of Object.entries(at)) {
        if (value && typeof value === 'object') read(value as Record<string, unknown>, `${path}.${key}`);
        const shown = key.endsWith('Said') ? at[key.slice(0, -4)] : undefined;
        if (typeof value !== 'string' || typeof shown !== 'string' || shown.includes('{')) continue;
        pairs.push(`${path}.${key}`);
        if (!value.startsWith(shown)) wrong.push(`${path}.${key}: “${value}” over “${shown}”`);
      }
    };
    for (const page of PAGES) read(words[page] as unknown as Record<string, unknown>, page);
    expect(pairs.length).toBeGreaterThan(2);
    expect(wrong).toEqual([]);
  });
});
