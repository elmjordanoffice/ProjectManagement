import { describe, expect, it } from 'vitest';
import { messages } from '@almodeer/i18n';
import { keysOf, partName } from './parts';

const rows = (...blocks: string[]) => ({ kind: 'pieces' as const, blocks, heading: '', lead: null, pieces: [] });

describe('a report’s parts on its paper', () => {
  it('are in the order they stand there, each once, and those with nothing to say come last', () => {
    expect(keysOf({ parts: [rows('you_owe'), rows('status', 'budget'), rows('sprint'), rows('milestones', 'we_owe'), rows('sprint')], quiet: [{ blocks: ['changes', 'payments'], words: { text: 'Nothing this period.' } }] })).toEqual(['you_owe', 'status', 'budget', 'sprint', 'milestones', 'we_owe', 'changes', 'payments']);
  });

  it('are called as the reader’s own language calls them', () => {
    expect([partName(messages('en'), 'milestones'), partName(messages('ar'), 'milestones')]).toEqual(['Milestones', messages('ar').reports.blocks.milestones]);
  });
});
