import { describe, expect, it } from 'vitest';
import { checkOptions, checkRequestReading, judges, sentenceCount, type OptionsInput, type RequestCheckInput } from './decisions';
import type { RenderedDocuments } from './prompts';

const passage = (id: string, clauseRef: string, text: string) => ({ id, clauseRef, heading: null, pageStart: 1, text, documentId: 'doc' });
const RENDERED: RenderedDocuments = {
  text: '',
  passages: new Map([
    ['P1', passage('p-23', '2.3', 'The Supplier shall train up to forty (40) Client staff as trainers before Go-live.')],
    ['P2', passage('p-24', '2.4', 'Any further training is outside the scope of this Agreement and may be added only through clause 10.')],
    ['P3', passage('p-101', '10.1', 'Either party may request a change in writing.')],
  ]),
};
const REQUEST: RequestCheckInput = { request: 'Please train 60 of our staff as trainers before go-live.', scope: [] };

describe('checking a client request', () => {
  it('keeps quotes found word for word, with their clauses, and counts what it kept and dropped', () => {
    const r = checkRequestReading(
      {
        reading: 'change',
        reason: 'Clause 2.3 covers up to 40 trainers, and further training is outside the scope under clause 2.4.',
        relied: [
          { passage: 'P1', quote: 'train up to forty (40) Client staff as trainers before Go-live' },
          { passage: 'p2', quote: 'is outside the scope of this Agreement and may be added only through clause 10' },
          { passage: 'P1', quote: 'train up to sixty Client staff' },
        ],
        procedure: [{ passage: 'P3', quote: 'Either party may request a change in writing' }],
        summary: 'Training 60 staff as trainers, 20 more than the contract covers.',
      },
      REQUEST,
      RENDERED,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.relied.map((q) => [q.passageId, q.clause])).toEqual([
      ['p-23', '2.3'],
      ['p-24', '2.4'],
    ]);
    expect(r.value.procedure.map((q) => q.clause)).toEqual(['10.1']);
    // "20" is in none of the request, the quotes or the clause numbers, so the summary is dropped.
    expect(r.value.summary).toBeNull();
    // Two quotes and the procedure's, and the reason; of what was dropped one is a quote.
    expect([r.value.kept, r.value.dropped, r.value.quotesDropped]).toEqual([4, 2, 1]);
  });

  it('shows nothing without a clause it relies on, and drops a reason that judges, runs long or invents a number', () => {
    const base = { reading: 'change' as const, procedure: [], summary: '' };
    const quote = [{ passage: 'P1', quote: 'train up to forty (40) Client staff as trainers before Go-live' }];
    expect(checkRequestReading({ ...base, reason: 'Outside clause 2.3.', relied: [{ passage: 'P9', quote: 'nothing' }] }, REQUEST, RENDERED)).toMatchObject({ ok: false, code: 'no_clause' });
    expect(checkRequestReading({ ...base, reason: 'We recommend treating it as a change.', relied: quote }, REQUEST, RENDERED)).toMatchObject({ ok: false, code: 'judging' });
    expect(checkRequestReading({ ...base, reason: 'One. Two. Three.', relied: quote }, REQUEST, RENDERED)).toMatchObject({ ok: false, code: 'too_long' });
    expect(checkRequestReading({ ...base, reason: 'Clause 2.3 covers 45 trainers.', relied: quote }, REQUEST, RENDERED)).toMatchObject({ ok: false, code: 'unsupported_value' });
  });
});

describe('options for a decision', () => {
  const INPUT: OptionsInput = {
    question: 'Who hosts the production environment?',
    context: null,
    refs: [
      { ref: 'G1', text: 'Open issue: Qamar has not approved Bayan Hosting in writing.' },
      { ref: 'T1', text: 'Production environment ready, planned 21 March 2027 to 1 May 2027, deadline 13 May 2027.' },
    ],
    existing: [],
  };

  it('keeps options whose consequences cite known references, and drops one whose consequence invents a date', () => {
    const r = checkOptions(
      {
        options: [
          { label: 'Wait for written approval', reason: 'The approval is still open.', consequences: [{ text: 'Work on the environment starts once Qamar approves.', refs: ['G1'] }] },
          { label: 'Start with Bayan now', reason: 'The deadline is 13 May 2027.', consequences: [{ text: 'The environment can be ready by 1 May 2027.', refs: ['t1'] }] },
          { label: 'Host it ourselves', reason: 'An alternative.', consequences: [{ text: 'Ready by 30 April 2027.', refs: ['T1'] }] },
        ],
        questions: [
          { text: 'Has Qamar approved Bayan Hosting in writing?', refs: ['G1'] },
          { text: 'Can it be ready by 2 May?', refs: ['T1'] },
        ],
      },
      INPUT,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.options.map((o) => [o.label, o.refs])).toEqual([
      ['Wait for written approval', ['G1']],
      ['Start with Bayan now', ['T1']],
    ]);
    expect(r.value.questions.map((q) => q.text)).toEqual(['Has Qamar approved Bayan Hosting in writing?']);
    expect([r.value.kept, r.value.dropped]).toEqual([3, 3]);
  });

  it('never recommends: an option that judges is dropped, and fewer than two shows nothing', () => {
    const r = checkOptions(
      {
        options: [
          { label: 'The best option is to wait', reason: 'Safer.', consequences: [{ text: 'Work waits for approval.', refs: ['G1'] }] },
          { label: 'Wait for written approval', reason: 'The approval is open.', consequences: [{ text: 'Work waits.', refs: ['G1'] }] },
        ],
        questions: [],
      },
      INPUT,
    );
    expect(r).toMatchObject({ ok: false, code: 'too_few' });
  });

  it('counts sentences and spots judging or first-person words in both languages', () => {
    expect(sentenceCount('One. Two? Three!')).toBe(3);
    expect(sentenceCount('جملة أولى. جملة ثانية؟')).toBe(2);
    expect(judges('نوصي بهذا الخيار')).toBe(true);
    expect(judges('You should choose it.')).toBe(true);
    expect(judges('Work waits for the approval.')).toBe(false);
  });
});
