import { describe, expect, it } from 'vitest';
import type { MergedChain } from '@almodeer/domain';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { chainDrawing, chainSentence, type ChainSource } from './chainDrawing';

const c = (taskId: string, facts: Partial<ChainSource> = {}): ChainSource => ({ taskId, kept: false, overdue: false, heldUp: false, reasons: [], owners: [], ...facts });

describe('a chain of commitments as the avatar chain draws it', () => {
  it('joins each root through its own steps to the shared path, the roots first', () => {
    const chain: MergedChain = { roots: [{ taskId: 'r1', via: ['v1'] }, { taskId: 'r2', via: [] }], steps: ['s1', 's2'], more: 0, downstream: 3 };
    const index = new Map(['r1', 'v1', 'r2', 's1', 's2'].map((id) => [id, c(id)]));
    const drawn = chainDrawing(chain, index);
    expect(drawn.ids).toEqual(['r1', 'v1', 'r2', 's1', 's2']);
    expect(drawn.links.map((l) => `${l.from}>${l.to}`)).toEqual(['r1>v1', 'v1>s1', 'r2>s1', 's1>s2']);
  });

  it('draws red only the link from late work into work it makes late, and marks each late date', () => {
    const chain: MergedChain = { roots: [{ taskId: 'root', via: [] }], steps: ['next', 'after'], more: 0, downstream: 2 };
    const index = new Map([
      ['root', c('root', { overdue: true, reasons: ['overdue'] })],
      ['next', c('next', { reasons: ['lands_late', 'held_up'] })],
      ['after', c('after', { reasons: ['held_up'] })],
    ]);
    const drawn = chainDrawing(chain, index);
    expect(drawn.links).toEqual([
      { from: 'root', to: 'next', late: true },
      { from: 'next', to: 'after', late: false },
    ]);
    // Work the plan lands late is not late until its day passes.
    expect([...drawn.told]).toEqual([['root', 'late']]);
  });

  it('tells the reader’s own work that earlier work holds up as waiting, and everyone else’s as late', () => {
    const chain: MergedChain = { roots: [{ taskId: 'sdd', via: [] }], steps: ['m2', 'next'], more: 0, downstream: 2 };
    const index = new Map([
      ['sdd', c('sdd', { overdue: true, reasons: ['overdue'], owners: [{ personId: 'yousef' }] })],
      ['m2', c('m2', { overdue: true, heldUp: true, reasons: ['overdue', 'held_up'], owners: [{ personId: 'layla' }] })],
      ['next', c('next', { heldUp: true, reasons: ['held_up'], owners: [{ personId: 'layla' }] })],
    ]);
    expect([...chainDrawing(chain, index, 'layla').told]).toEqual([['sdd', 'late'], ['m2', 'waiting'], ['next', 'waiting']]);
    expect([...chainDrawing(chain, index, 'yousef').told]).toEqual([['sdd', 'late'], ['m2', 'late']]);
    expect([...chainDrawing(chain, index).told]).toEqual([['sdd', 'late'], ['m2', 'late']]);
  });

  it('leaves out what the reader cannot see and never draws a link twice', () => {
    const chain: MergedChain = { roots: [{ taskId: 'a', via: ['gone'] }, { taskId: 'a', via: [] }], steps: ['b'], more: 0, downstream: 1 };
    const drawn = chainDrawing(chain, new Map([['a', c('a')], ['b', c('b')]]));
    expect(drawn.ids).toEqual(['a', 'b']);
    expect(drawn.links).toEqual([{ from: 'a', to: 'b', late: false }]);
  });

  it('counts kept work as on time, however late it was, and an owner’s doubt as no late date', () => {
    const chain: MergedChain = { roots: [{ taskId: 'k', via: [] }], steps: ['r'], more: 0, downstream: 1 };
    const drawn = chainDrawing(chain, new Map([['k', c('k', { kept: true, overdue: true, reasons: ['overdue'] })], ['r', c('r', { reasons: ['at_risk'] })]]));
    expect([...drawn.told]).toEqual([]);
    expect(drawn.links).toEqual([{ from: 'k', to: 'r', late: false }]);
  });
});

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
