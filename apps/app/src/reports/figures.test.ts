import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { amountInput, figureInputOf, flaggedList, readFigureInput, sourceTarget } from './figures';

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
