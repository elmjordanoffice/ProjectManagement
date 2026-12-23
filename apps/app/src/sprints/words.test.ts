import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { answerText, cardFlags, clauseLabel, columnLabel, criteriaLines, estimateChipName, estimateLabel, goalLine, jiraUndoRefusal, movesAt, parseEstimate, releaseLabel, sprintLabel, switchLabel } from './words';

const plain = { stuck: false, answer: null, addedAfterStart: false, carriedFrom: null, status: 'in_progress' as const };

describe('names the team left to the reader’s language', () => {
  it('says "Sprint 4" and "Release 1" unless the team named them', () => {
    // The word and its number never part across two lines.
    expect(sprintLabel('en', { number: 4, name: null })).toBe('Sprint\u00a04');
    expect(sprintLabel('ar', { number: 4, name: null })).toBe('الدورة\u00a04');
    expect(sprintLabel('en', { number: 4, name: 'Payments' })).toBe('Payments');
    // The team's own name is set apart in an Arabic line, as typed names are.
    expect(sprintLabel('ar', { number: 4, name: 'Pick-up' })).toBe(`${FSI}Pick-up${PDI}`);
    expect(releaseLabel('ar', { number: 1, name: 'Beta' })).toBe(`${FSI}Beta${PDI}`);
    // A goal typed in English keeps its own direction and its full stop inside an Arabic line.
    expect(goalLine('en', en, 'Reorder in one tap.')).toBe('Goal: Reorder in one tap.');
    expect(goalLine('ar', ar, 'Reorder in one tap.')).toContain(`${FSI}Reorder in one tap.${PDI}`);
    expect(releaseLabel('en', { number: 1, name: null })).toBe('Release\u00a01');
    expect(releaseLabel('ar', { number: 1, name: null })).toBe('الإصدار\u00a01');
  });

  it('says what the sprint page looked at when none of its three lists holds an item, and claims no more', () => {
    expect(en.sprints.sprint.nothingListed).toBe('No item is stuck, waiting for the product owner or added late.');
    expect(ar.sprints.sprint.nothingListed).toBe('لا بند متعثّر، ولا بند ينتظر مالك المنتج، ولا بند أُضيف بعد البدء.');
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

  it('carries each column’s count and limit on a phone’s switch: "In review 3/3"', () => {
    expect(switchLabel('en', en, { name: null, preset: 'in_review', count: 3, limit: 3 })).toBe('In review 3/3');
    expect(switchLabel('en', en, { name: null, preset: 'in_review', count: 4, limit: 3 })).toBe('In review 4/3');
    expect(switchLabel('en', en, { name: null, preset: 'to_do', count: 0, limit: null })).toBe('To do 0');
    // In Arabic a count against its limit reads as a count, never «1/3», which reads as a third.
    expect(switchLabel('ar', ar, { name: null, preset: 'in_review', count: 1, limit: 3 })).toBe('قيد المراجعة · 1 من 3');
    expect(switchLabel('ar', ar, { name: null, preset: 'in_review', count: 3, limit: 3 })).toBe('قيد المراجعة · عند الحد: 3 من 3');
    expect(switchLabel('ar', ar, { name: null, preset: 'in_review', count: 4, limit: 3 })).toBe('قيد المراجعة · فوق الحد: 4 من 3');
  });
});

describe('an item’s words', () => {
  it('shows an estimate as points, or says there is none', () => {
    expect(estimateLabel('en', en, 5)).toBe('5 points');
    expect(estimateLabel('en', en, 1)).toBe('1 point');
    expect(estimateLabel('ar', ar, 3)).toBe('3 نقاط');
    expect(estimateLabel('en', en, null)).toBe('No estimate');
    // A chip's name holds the number it shows, in both languages.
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

  it('says on its card what applies, each in words, "Stuck" in amber', () => {
    expect(cardFlags('en', en, plain)).toEqual([]);
    expect(cardFlags('en', en, { ...plain, stuck: true, addedAfterStart: true, carriedFrom: 3 })).toEqual([
      { key: 'stuck', label: 'Stuck', tone: 'amber' },
      { key: 'added', label: 'Added after the start', tone: 'grey' },
      { key: 'carried', label: 'Carried over from Sprint 3', tone: 'grey' },
    ]);
    expect(cardFlags('en', en, { ...plain, status: 'done', stuck: true, answer: { outcome: 'accepted' } }).map((f) => f.label)).toEqual(['Accepted']);
    expect(cardFlags('en', en, { ...plain, answer: { outcome: 'returned' } }).map((f) => f.label)).toEqual(['Returned']);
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
