import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { answerText, clauseLabel, columnLabel, criteriaLines, estimateChipName, jiraUndoRefusal, linesOf, movesAt, parseEstimate, releaseLabel, seenBy, sprintLabel } from './words';

describe('names the team left to the reader’s language', () => {
  it('says "Sprint 4" and "Release 1" unless the team named them', () => {
    // The word and its number never part across two lines.
    expect(sprintLabel('en', { number: 4, name: null })).toBe('Sprint\u00a04');
    expect(sprintLabel('ar', { number: 4, name: null })).toBe('الدورة\u00a04');
    expect(sprintLabel('en', { number: 4, name: 'Payments' })).toBe('Payments');
    // The team's own name is set apart in an Arabic line, as typed names are.
    expect(sprintLabel('ar', { number: 4, name: 'Pick-up' })).toBe(`${FSI}Pick-up${PDI}`);
    expect(releaseLabel('ar', { number: 1, name: 'Beta' })).toBe(`${FSI}Beta${PDI}`);
    expect(releaseLabel('en', { number: 1, name: null })).toBe('Release\u00a01');
    expect(releaseLabel('ar', { number: 1, name: null })).toBe('الإصدار\u00a01');
  });

  it('names a milestone’s clause in the reader’s language, on one line', () => {
    expect(clauseLabel('en', 'Clause 3.2')).toBe('Clause\u00a03.2');
    expect(clauseLabel('ar', 'Clause 3.2')).toBe('البند\u00a03.2');
  });

  it('gives a preset column its name in each language until the team renames it', () => {
    expect(columnLabel('en', { name: null, preset: 'in_review' })).toBe('In review');
    expect(columnLabel('ar', { name: null, preset: 'in_review' })).toBe('قيد المراجعة');
    expect(columnLabel('en', { name: 'Checking', preset: 'in_review' })).toBe('Checking');
  });
});

describe('an item’s words', () => {
  it('names a chip by the number it shows, in both languages', () => {
    expect(estimateChipName('en', 1)).toBe('1 point');
    expect(estimateChipName('en', 8)).toBe('8 points');
    expect(estimateChipName('ar', 1)).toBe('1 · نقطة واحدة');
    expect(estimateChipName('ar', 2)).toBe('2 · نقطتان');
    expect(estimateChipName('ar', 5)).toBe('5 نقاط');
  });

  it('names the product owner after a noun, and the recorder too', () => {
    expect(answerText('en', en, { outcome: 'accepted', reason: null, productOwner: 'Reem Khatib', recordedBy: null })).toBe('Accepted by Reem Khatib');
    expect(answerText('en', en, { outcome: 'accepted', reason: null, productOwner: 'Reem Khatib', recordedBy: 'Layla Haddad' })).toBe('Accepted by Reem Khatib, as recorded by Layla Haddad');
    expect(answerText('en', en, { outcome: 'returned', reason: 'The card payment step is missing.', productOwner: 'Reem Khatib', recordedBy: null })).toBe(
      'Returned by Reem Khatib: The card payment step is missing.',
    );
    expect(answerText('ar', ar, { outcome: 'accepted', reason: null, productOwner: 'Reem Khatib', recordedBy: null })).toBe('قُبل · ⁨Reem Khatib⁩');
  });
});

describe('ordering without dragging', () => {
  it('offers only the moves that change something', () => {
    expect(movesAt(0, 1)).toEqual([]);
    expect(movesAt(0, 4)).toEqual(['down', 'bottom']);
    expect(movesAt(1, 4)).toEqual(['up', 'down', 'top', 'bottom']);
    expect(movesAt(3, 4)).toEqual(['up', 'top']);
    expect(movesAt(1, 2)).toEqual(['up', 'top']);
  });
});

describe('what is typed', () => {
  it('keeps acceptance criteria one to a line, 12 of 300 characters at most', () => {
    expect(criteriaLines('  First\n\nSecond  \n')).toEqual(['First', 'Second']);
    expect(criteriaLines(Array.from({ length: 14 }, (_, i) => `Line ${i}`).join('\n'))).toHaveLength(12);
    expect(criteriaLines('x'.repeat(400))[0]).toHaveLength(300);
  });

  it('takes an estimate from 0 to 100 with one decimal, in either numerals', () => {
    expect(parseEstimate('3')).toBe(3);
    expect(parseEstimate('2.5')).toBe(2.5);
    expect(parseEstimate('2,5')).toBe(2.5);
    expect(parseEstimate('٥')).toBe(5);
    expect(parseEstimate('2.25')).toBeNull();
    expect(parseEstimate('101')).toBeNull();
    expect(parseEstimate('-1')).toBeNull();
    expect(parseEstimate('')).toBeNull();
    expect(parseEstimate('three')).toBeNull();
  });
});

describe('names pasted into the backlog', () => {
  it('are an item each, without the empty lines and without a sheet’s other cells', () => {
    expect(linesOf('Pay by card\tStory\t5\r\n\n  See a refill’s status  \n')).toEqual(['Pay by card', 'See a refill’s status']);
  });
});

describe('why undoing a Jira import was refused (section 16.3)', () => {
  it('says what stopped it, and that the request never arrived when no answer came back', () => {
    expect(jiraUndoRefusal(en, 'changedElsewhere')).toBe(en.jira.cannotUndo);
    expect(jiraUndoRefusal(en, 'alreadyUndone')).toBe('That import is undone already.');
    expect(jiraUndoRefusal(en, 'notAllowed')).toBe(en.common.notAllowed);
    expect(jiraUndoRefusal(en, null)).toBe(en.common.errorBody);
    expect(jiraUndoRefusal(ar, 'INTERNAL_SERVER_ERROR')).toBe(ar.jira.undoFailed);
    expect(jiraUndoRefusal(ar, null)).not.toBe(ar.jira.cannotUndo);
  });
});

describe('who reads the backlog', () => {
  const item = (...sharedWith: string[]) => ({ sharedWith });
  it('is said over the list however few of its items they read, so that a row only ever says who does not', () => {
    expect(seenBy([item('Wadi'), item('Wadi'), item()])).toEqual({ parties: ['Wadi'], all: false });
    // After an import most of the backlog is the team's alone: still the same side is marked.
    expect(seenBy([item('Wadi'), item(), item(), item()])).toEqual({ parties: ['Wadi'], all: false });
    expect(seenBy([item('Wadi'), item('Bayan', 'Wadi')])).toEqual({ parties: ['Wadi', 'Bayan'], all: false });
    expect(seenBy([item('Wadi'), item('Wadi')])).toEqual({ parties: ['Wadi'], all: true });
    expect(seenBy([item(), item()]).parties).toEqual([]);
  });
});
