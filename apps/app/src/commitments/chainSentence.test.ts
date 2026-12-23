import { describe, expect, it } from 'vitest';
import type { MergedChain } from '@almodeer/domain';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { chainSentence } from './chainSentence';

describe('the sentence over a chain', () => {
  const names: Record<string, string> = { sdd: 'Write the solution design document', ux: 'UX design' };
  const nameOf = (id: string) => names[id]!;
  const one: MergedChain = { roots: [{ taskId: 'sdd', via: [] }], steps: ['a', 'b'], more: 0, downstream: 19 };
  const two: MergedChain = { ...one, roots: [{ taskId: 'sdd', via: [] }, { taskId: 'ux', via: [] }] };

  it('names the work that holds the chain up, as a sentence in each language', () => {
    expect(chainSentence('en', en, one, nameOf)).toBe('Write the solution design document holds up 19 commitments.');
    expect(chainSentence('en', en, two, nameOf)).toBe('“Write the solution design document” and “UX design” hold up 19 commitments.');
  });

  it('quotes and isolates each task name on an Arabic page, so an English name keeps its order in the sentence', () => {
    const quoted = (name: string) => `«${FSI}${name}${PDI}»`;
    expect(chainSentence('ar', ar, one, nameOf)).toBe(`يعطّل ${quoted(names.sdd!)} 19 التزامًا.`);
    expect(chainSentence('ar', ar, two, nameOf)).toBe(`يعطّل ${quoted(names.sdd!)} و${quoted(names.ux!)} معًا 19 التزامًا.`);
  });
});
