import { describe, expect, it } from 'vitest';
import { en, talkWords } from '@almodeer/i18n';
import type { OpenRecord } from './data';
import { lineOf, recordOpens, recordStands, recordTitle } from './record';

const TODAY = '2027-03-10';
const w = talkWords('en', TODAY, 'Asia/Riyadh');
const task = (over: Partial<Extract<OpenRecord, { type: 'plan_task' }>> = {}): Extract<OpenRecord, { type: 'plan_task' }> =>
  ({ open: true, type: 'plan_task', id: 't1', name: 'Write the test plan', owners: ['Yousef Karim'], status: 'not_started', due: '2027-03-18', overdue: false, delivered: null, ...over }) as Extract<OpenRecord, { type: 'plan_task' }>;
const stands = (record: OpenRecord) => recordStands('en', en, w, record, TODAY, (days) => `${days} days late`);

describe('A record as the conversation shows it', () => {
  it('says nothing of a record the reader can’t open but that it is there', () => {
    expect(recordTitle('en', { open: false }, 'A record you can’t open')).toBe('A record you can’t open');
  });

  it('says whose a commitment is and its day; late, how late instead', () => {
    expect(stands(task())).toMatchObject({ stone: 'open', late: null });
    expect(stands(task()).words).toMatch(/Yousef Karim.* · by 18\sMarch$/);
    const late = stands(task({ due: '2027-03-08', overdue: true }));
    expect(late).toMatchObject({ stone: 'late', late: '2 days late' });
    expect(late.words).not.toContain('March');
  });

  it('says that a task is done, whatever its day was', () => {
    expect(stands(task({ status: 'done', due: '2027-03-01', overdue: true }))).toMatchObject({ stone: 'done', late: null });
  });

  it('opens a task over the page and anything else on its own; a request has a page for the managers alone', () => {
    expect(recordOpens(task(), false)).toEqual({ task: 't1' });
    const request = { open: true, type: 'change_request', id: 'r1', request: 'A dark mode', from: null, decided: false } as unknown as OpenRecord;
    expect(recordOpens(request, true)).toEqual({ href: '/plan/scope/changes/r1' });
    expect(recordOpens(request, false)).toBeNull();
  });

  it('opens each paper that was sent where it is read', () => {
    const paper = (outgoingKind: string, changeRequestId: string | null = null) => ({ open: true, type: 'outgoing', id: 'o1', title: 'Paper', outgoingKind, reportKind: null, sentOn: TODAY, changeRequestId }) as unknown as OpenRecord;
    expect(['report', 'closure_pack', 'payment_request', 'change_request'].map((kind) => recordOpens(paper(kind), false))).toEqual([{ href: '/report/reports/o1' }, { href: '/report/stages/closure/o1' }, { href: '/plan/documents/outgoing/o1' }, { href: '/plan/documents/outgoing/o1' }]);
    // The managers read a request for a change on its own page.
    expect(recordOpens(paper('change_request', 'r1'), true)).toEqual({ href: '/plan/scope/changes/r1' });
  });

  it('puts a message on one line, with each record it names by its title, or its files by their names', () => {
    const file = { name: 'Results.xlsx' } as never;
    expect(lineOf('en', { words: 'It waits.\n\nFor the lab.', records: [], files: [] }, 'closed')).toBe('It waits. For the lab.');
    expect(lineOf('en', { words: null, records: [], files: [file, file] }, 'closed')).toBe('Results.xlsx, Results.xlsx');
    expect(lineOf('ar', { words: null, records: [], files: [file, file] }, 'closed')).toBe('Results.xlsx، Results.xlsx');
  });
});
