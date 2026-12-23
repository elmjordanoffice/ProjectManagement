import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { amountInput, figureInputOf, flaggedList, readFigureInput, sourceTarget, timelineMarks, timelineWords } from './figures';

describe('a figure a manager changes by hand (section 12.4)', () => {
  it('reads a date, an amount and a count for their units', () => {
    expect(readFigureInput('date', '20 May 2027', 2)).toBe('2027-05-20');
    expect(readFigureInput('date', '٢٠٢٧-٠٥-٢٠', 2)).toBe('2027-05-20');
    expect(readFigureInput('minor', '406,500.00', 2)).toBe('40650000');
    expect(readFigureInput('minor', '406500', 2)).toBe('40650000');
    expect(readFigureInput('minor', '٤٠٦٬٥٠٠٫٥', 2)).toBe('40650050');
    expect(readFigureInput('count', '12', 2)).toBe(12);
  });

  it('refuses what is not a value of its unit', () => {
    expect(readFigureInput('date', 'soon', 2)).toBeNull();
    expect(readFigureInput('minor', '406.505', 2)).toBeNull();
    expect(readFigureInput('minor', '4,06,500', 2)).toBeNull();
    expect(readFigureInput('count', '1.5', 2)).toBeNull();
    expect(readFigureInput('status', 'fine', 2)).toBeNull();
    // The status is the rule's, never typed by hand.
    expect(readFigureInput('status', 'at_risk', 2)).toBeNull();
    expect(readFigureInput('text', '   ', 2)).toBeNull();
  });

  it('starts the field from the value shown, with an amount’s decimal point', () => {
    expect(amountInput('40650000', 2)).toBe('406500.00');
    expect(amountInput('5', 2)).toBe('0.05');
    expect(figureInputOf('minor', '360000000', 2)).toBe('3600000.00');
    expect(figureInputOf('date', '2027-03-07', 2)).toBe('2027-03-07');
    expect(figureInputOf('count', null, 2)).toBe('');
  });
});

describe('where a figure’s source opens (section 12.3)', () => {
  it('opens a milestone’s task, the status’s reasons and the budget summary', () => {
    expect(sourceTarget({ measure: 'task', taskId: 't1' })).toEqual({ kind: 'task', taskId: 't1' });
    expect(sourceTarget({ measure: 'status', snapshotId: null })).toEqual({ kind: 'reasons' });
    expect(sourceTarget({ measure: 'forecast', taskId: 't9' })).toEqual({ kind: 'reasons' });
    expect(sourceTarget({ measure: 'budget_summary' })).toEqual({ kind: 'href', href: '/plan/budget' });
    // A value of a saved custom report opens the report it came from.
    expect(sourceTarget({ measure: 'risks_open', savedReportId: 'r1', keys: ['yes'] })).toEqual({ kind: 'href', href: '/report/reports/custom/r1' });
    expect(sourceTarget({ measure: 'register_entry', entryId: 'e1' })).toEqual({ kind: 'href', href: '/plan/risks?entry=e1' });
    expect(sourceTarget({ measure: 'payment_request', outgoingId: 'o1' })).toEqual({ kind: 'href', href: '/plan/documents/outgoing/o1' });
    expect(sourceTarget(null)).toBeNull();
  });
});

describe('the reports timeline (docs/design-system.md section 14.4)', () => {
  const report = (id: string, status: string, extra: Partial<{ occursOn: string | null; sentOn: string | null; late: boolean }> = {}) => ({
    id,
    status,
    occursOn: extra.occursOn ?? null,
    sentOn: extra.sentOn ?? null,
    period: { to: '2027-03-10' },
    late: extra.late ?? false,
    title: id,
  });

  it('draws sent reports as dots, waiting ones as rings, the next scheduled date as a ring and a date gone by unsent in red, each once', () => {
    const marks = timelineMarks(
      [report('sent', 'sent', { sentOn: '2027-03-08', occursOn: '2027-03-11' }), report('waiting', 'draft', { occursOn: '2027-03-25', late: true })],
      [{ id: 'rule', label: 'Progress report', next: '2027-04-08', nextReportId: null, late: ['2027-03-25', '2027-02-25'] }],
    );
    expect(marks.map((m) => [m.on, m.kind, m.filled, m.late])).toEqual([
      ['2027-02-25', 'scheduled', false, true],
      ['2027-03-08', 'sent', true, false],
      ['2027-03-25', 'waiting', false, true],
      ['2027-04-08', 'scheduled', false, false],
    ]);
  });

  it('leaves out a next date whose report is already prepared', () => {
    const marks = timelineMarks([report('next', 'draft', { occursOn: '2027-04-08' })], [{ id: 'rule', label: 'Progress report', next: '2027-04-08', nextReportId: 'next', late: [] }]);
    expect(marks.map((m) => m.id)).toEqual(['next']);
  });

  it('tells the managers what is late, waits and is scheduled, and everyone else only what was sent to them', () => {
    const drafts = [report('draft', 'draft'), report('approved', 'approved')];
    const marks = timelineMarks([...drafts, report('sent', 'sent')], [{ id: 'rule', label: 'Progress report', next: '2027-04-08', nextReportId: null, late: ['2027-02-25'] }]);
    const of = { marks, sent: 1, scheduled: 1, drafts };
    expect(timelineWords(en, 'en', { ...of, manages: true })).toEqual({ title: '1 report is late.', summary: '1 sent, 1 waiting, 1 scheduled.' });
    expect(timelineWords(en, 'en', { ...of, marks: [], manages: true }).title).toBe('No report is late.');
    // A client or the sponsor is sent no draft and no schedule, so nothing is said of them, not even that there are none.
    const reader = { manages: false, marks: timelineMarks([report('sent', 'sent')], []), sent: 1, scheduled: 0, drafts: [] };
    expect(timelineWords(en, 'en', reader)).toEqual({ title: '1 report has been sent and shared with you.', summary: '' });
    expect(timelineWords(ar, 'ar', reader)).toEqual({ title: 'أُرسل إليك تقرير واحد وشورك معك.', summary: '' });
  });
});

describe('the approval dialog’s list of flagged items (section 12.5)', () => {
  it('names each flagged block by its heading and each flagged entry by its line, once', () => {
    const blocks = [
      { key: 'status', heading: 'Status and finish forecast', lines: [{ recordId: null, text: 'At risk, since 8 March 2027.', flagged: false }] },
      {
        key: 'risks',
        heading: 'Top risks',
        lines: [
          { recordId: 'safe', text: 'Scope disputes because Annex A is missing.', flagged: false },
          { recordId: 'penalty', text: 'A late go-live triggers the delay penalty.', flagged: true },
        ],
      },
    ];
    expect(flaggedList(blocks, { blocks: ['status'], entries: ['penalty'] })).toEqual([
      { id: 'status', text: 'Status and finish forecast' },
      { id: 'penalty', text: 'A late go-live triggers the delay penalty.' },
    ]);
  });
});
