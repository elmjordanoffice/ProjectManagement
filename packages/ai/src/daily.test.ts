/**
 * The checks on Deputy's daily-use work. The outputs here are written by hand to exercise each
 * check; none is model output.
 */
import { describe, expect, it } from 'vitest';
import { AiError, type AiProvider, type AiRequest, type AiResponse } from './provider';
import {
  checkProgress,
  checkTopic,
  chooseTopic,
  draftProgress,
  renderEvidence,
  renderTopicInput,
  unsupportedValues,
  type ProgressEvidence,
  type TopicInput,
} from './daily';

const evidence: ProgressEvidence = {
  task: { name: 'Solution design document', start: '2027-02-15', finish: '2027-03-12', due: '2027-03-12', percentComplete: 60, status: 'in_progress', waitsOn: [] },
  last: { confidence: 'likely', percent: 60, note: 'Sections 1 to 4 are drafted.', checkedOn: '2027-03-02' },
  comments: [
    { id: 'c-1', body: 'Sections 5 and 6 are drafted; 80% done now.' },
    { id: 'c-2', body: 'Waiting on the hosting answer for section 7.' },
  ],
};

describe('progress drafts', () => {
  const rendered = renderEvidence(evidence);

  it('numbers the comments and keeps what the plan says', () => {
    expect([...rendered.comments.keys()]).toEqual(['C1', 'C2']);
    expect(rendered.text).toContain('C2: Waiting on the hosting answer for section 7.');
    expect(rendered.plan).toContain('Due: 2027-03-12');
  });

  it('keeps a draft whose numbers come from the comments it cites', () => {
    const checked = checkProgress({ percent: 80, note: 'Sections 5 and 6 are drafted. Section 7 waits on hosting.', refs: ['C1', 'c2'] }, rendered, 60);
    expect(checked).toEqual({ ok: true, value: { percent: 80, note: 'Sections 5 and 6 are drafted. Section 7 waits on hosting.', cited: ['c-1', 'c-2'] } });
  });

  it('takes numbers and dates from the plan too', () => {
    expect(checkProgress({ percent: null, note: 'On track for 12 March.', refs: ['C1'] }, rendered, 60).ok).toBe(true);
  });

  it('drops a draft that cites nothing, cites what does not exist, or says nothing', () => {
    expect(checkProgress({ percent: null, note: 'Going well.', refs: [] }, rendered, 60)).toEqual({ ok: false, code: 'no_evidence' });
    expect(checkProgress({ percent: null, note: 'Going well.', refs: ['C3'] }, rendered, 60)).toEqual({ ok: false, code: 'unknown_ref' });
    expect(checkProgress({ percent: null, note: '  ', refs: ['C1'] }, rendered, 60)).toEqual({ ok: false, code: 'empty' });
    expect(checkProgress({ percent: null, note: 'x'.repeat(401), refs: ['C1'] }, rendered, 60)).toEqual({ ok: false, code: 'too_long' });
  });

  it('drops a number or date that is not in what it cites or in the plan', () => {
    // 9 sections: nobody said so.
    expect(checkProgress({ percent: null, note: 'All 9 sections are drafted.', refs: ['C1'] }, rendered, 60)).toEqual({ ok: false, code: 'unsupported_value' });
    expect(checkProgress({ percent: null, note: 'Done by 20 March 2027.', refs: ['C1'] }, rendered, 60)).toEqual({ ok: false, code: 'unsupported_value' });
    // 80% is in C1, which this draft does not cite.
    expect(checkProgress({ percent: 80, note: 'Section 7 waits on hosting.', refs: ['C2'] }, rendered, 60)).toEqual({ ok: false, code: 'unsupported_value' });
  });

  it('drops a web or e-mail address that nobody gave, which words hidden in a source may have asked for', () => {
    const told = renderEvidence({ ...evidence, comments: [{ id: 'c-9', body: 'Section 3 is at https://docs.example.com/s3.' }] });
    const note = (address: string) => checkProgress({ percent: null, note: `Section 3 is at ${address}.`, refs: ['C1'] }, told, 60);
    for (const address of ['https://example.net/s3', 'www.example.net', 'example.net/s3', 's3@example.net']) expect(note(address), address).toEqual({ ok: false, code: 'unsupported_value' });
    expect(note('docs.example.com/s3').ok).toBe(true);
  });

  it('allows a lower percent only when a cited comment states it', () => {
    const lower = renderEvidence({ ...evidence, comments: [{ id: 'c-9', body: 'Section 3 has to be redone, so I am at 40%.' }] });
    expect(checkProgress({ percent: 40, note: 'Section 3 has to be redone.', refs: ['C1'] }, lower, 60).ok).toBe(true);
    expect(checkProgress({ percent: 50, note: 'Section 3 has to be redone.', refs: ['C1'] }, lower, 60)).toEqual({ ok: false, code: 'unsupported_value' });
    // The percent already reported needs no comment.
    expect(checkProgress({ percent: 60, note: 'Section 3 has to be redone.', refs: ['C1'] }, lower, 60).ok).toBe(true);
  });
});

const topicInput: TopicInput = {
  meeting: { with: 'client', who: 'Qamar Health', meetsOn: '2027-03-12', today: '2027-03-10' },
  sections: {
    waiting: [{ ref: 'W1', source: 'commitment', name: 'M2 Design approved', owners: ['Dana Saleh'], due: '2027-03-05', overdue: true, reasons: ['overdue'], percentComplete: 50, confidence: 'at_risk', downstream: 3 }],
    owe: [{ ref: 'O1', source: 'obligation', owedBy: 'supplier', description: 'Send a written progress report', dueRule: 'every two weeks', clause: '7.2' }],
    theyOwe: [{ ref: 'T1', source: 'commitment', name: 'Design review', owners: ['Salma Rahman'], due: '2027-03-03', overdue: true, reasons: ['overdue'], percentComplete: 0, confidence: 'sure', downstream: 2 }],
    decisions: [{ ref: 'D1', source: 'finding', severity: 'high', title: 'Two dates for the testing release' }],
  },
};

describe('the difficult topic', () => {
  const rendered = renderTopicInput(topicInput);

  it('renders every item with its number, the same way each time', () => {
    expect(rendered.text).toContain('W1 commitment: M2 Design approved, owed by Dana Saleh, due 2027-03-05, 50% done, past its due date');
    expect(rendered.text).toContain('O1 contract obligation of the supplier: Send a written progress report, every two weeks (clause 7.2)');
    expect(rendered.text).toContain('D1 open issue, high: Two dates for the testing release');
    expect(renderTopicInput(topicInput).text).toBe(rendered.text);
  });

  it('keeps a choice of an item in the brief whose numbers are that item’s', () => {
    const checked = checkTopic({ ref: 't1', why: 'Their review was due on 3 March and two tasks wait on it.', opening: 'Can we look at the design review together?' }, rendered.items);
    expect(checked).toEqual({ ok: true, value: { ref: 'T1', why: 'Their review was due on 3 March and two tasks wait on it.', opening: 'Can we look at the design review together?' } });
  });

  it('drops a choice of an item not in the brief, or with numbers from elsewhere', () => {
    expect(checkTopic({ ref: 'W9', why: 'x', opening: 'y' }, rendered.items)).toEqual({ ok: false, code: 'unknown_ref' });
    // 50% belongs to W1, not T1.
    expect(checkTopic({ ref: 'T1', why: 'It is only 50% done.', opening: 'Shall we talk about it?' }, rendered.items)).toEqual({ ok: false, code: 'unsupported_value' });
    expect(checkTopic({ ref: 'T1', why: '', opening: 'Shall we?' }, rendered.items)).toEqual({ ok: false, code: 'empty' });
  });

  it('finds values written as dates, and numbers inside them', () => {
    expect(unsupportedValues('Due 3 March 2027, 2 tasks wait.', 'due 2027-03-03, 2 other commitments wait on it')).toEqual([]);
    expect(unsupportedValues('Due 4 March 2027.', 'due 2027-03-03')).toEqual(['2027-03-04']);
  });

  it('holds a day and month without a year to the dates it cites, and takes no figure from inside them', () => {
    const pool = 'due 2027-03-03; 2 other commitments wait on it';
    expect(unsupportedValues('Due on 3 March.', pool)).toEqual([]);
    expect(unsupportedValues('Due on March 3rd.', pool)).toEqual([]);
    expect(unsupportedValues('Due on 13 March.', pool)).toEqual(['03-13']);
    expect(unsupportedValues('مستحق في ١٣ مارس.', pool)).toEqual(['03-13']);
    // The day, month and year of a cited date vouch for no figure: "3 days" and "2027 tasks" are not in the pool.
    expect(unsupportedValues('It is 3 days late.', pool)).toEqual(['3']);
    expect(unsupportedValues('٢٠٢٧ مهمة تنتظره.', pool)).toEqual(['2027']);
    // "may" the word is not May.
    expect(unsupportedValues('It may 2 tasks.', pool)).toEqual([]);
  });
});

class OneAnswer implements AiProvider {
  readonly name = 'test';
  readonly model = 'test-fixture';
  requests: AiRequest<unknown>[] = [];
  constructor(private answer: unknown) {}
  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    this.requests.push(request as AiRequest<unknown>);
    const parsed = request.schema.safeParse(this.answer);
    if (!parsed.success) throw new AiError('invalid_output', request.task);
    return { output: parsed.data, model: this.model, usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0 }, replayed: false };
  }
}

describe('running the tasks', () => {
  it('drafts progress through the one interface and checks the answer', async () => {
    const provider = new OneAnswer({ percent: 80, note: 'Sections 5 and 6 are drafted.', refs: ['C1'] });
    const out = await draftProgress(provider, evidence, { effort: 'medium' });
    expect(out.result).toEqual({ ok: true, value: { percent: 80, note: 'Sections 5 and 6 are drafted.', cited: ['c-1'] } });
    expect(provider.requests[0]).toMatchObject({ task: 'draft_progress', promptVersion: 'progress-draft-2026-12-06', effort: 'medium' });
  });

  it('chooses a topic in the language asked for', async () => {
    const provider = new OneAnswer({ ref: 'W1', why: 'It is past its due date.', opening: 'I would like to start with the design approval.' });
    const out = await chooseTopic(provider, topicInput, 'ar', { effort: 'medium' });
    expect(out.result.ok).toBe(true);
    expect(provider.requests[0]!.instruction).toContain('in Arabic');
  });
});
