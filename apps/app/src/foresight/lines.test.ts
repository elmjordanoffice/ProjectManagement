import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import type { NotHeardLine } from './data';
import { askNote, lineWords } from './lines';

const TODAY = '2027-03-10';
const QAMAR = { id: 'party-qamar', name: 'Qamar Health Cluster' };
const line = (over: Partial<NotHeardLine>): NotHeardLine =>
  ({
    key: 'k',
    kind: 'commitment',
    recordId: 'r',
    name: 'Record',
    neededOn: '2027-03-15',
    lastWordOn: null,
    parentKey: null,
    party: null,
    due: null,
    sentOn: null,
    clause: null,
    silenceAccepts: false,
    documentKind: null,
    sequence: null,
    asked: null,
    messageId: null,
    ask: null,
    ...over,
  }) as NotHeardLine;

describe('a Not heard yet line in words (docs/foresight.md section 8.2)', () => {
  it('names its record once, as its title, and says what has not been heard with the date it is needed by', () => {
    const dependency = line({ kind: 'dependency', name: 'The client’s written approval of the hosting company.', neededOn: '2027-03-15', lastWordOn: '2027-02-24' });
    expect(lineWords(en, 'en', dependency, false, TODAY)).toEqual({
      title: 'The client’s written approval of the hosting company',
      sentence: 'Needed by 15 March 2027; nothing recorded since 24 February 2027.',
      overdue: false,
    });
    const commitment = line({ kind: 'commitment', name: 'Build secure messaging', neededOn: '2027-03-21' });
    expect(lineWords(en, 'en', commitment, false, TODAY)).toMatchObject({ title: 'Build secure messaging', sentence: 'No check-in yet. Due 21 March 2027.' });
  });

  it('says a party’s line as its sentence alone, with the date it is needed by, and "Overdue" once that date has passed', () => {
    const party = line({ kind: 'party', name: QAMAR.name, party: QAMAR, neededOn: '2027-02-28', lastWordOn: '2027-02-17' });
    expect(lineWords(en, 'en', party, false, TODAY)).toEqual({ title: null, sentence: 'Nothing recorded from Qamar Health Cluster since 17 February 2027. Needed by 28 February 2027.', overdue: true });
    expect(en.notHeard.overdue).toBe('Overdue');
    // In Arabic the party's name keeps its own direction, and "Overdue" takes no gender.
    expect(lineWords(ar, 'ar', party, false, TODAY).sentence).toBe('لم يُسجَّل شيء من \u2068Qamar Health Cluster\u2069 منذ 17 فبراير 2027. الموعد المطلوب 28 فبراير 2027.');
    expect(ar.notHeard.overdue).toBe('فات الموعد');
  });

  it('beneath its party’s line, a duty leaves the party out; standing alone, it names it', () => {
    const duty = line({ kind: 'duty', name: 'Give access to test environments', party: QAMAR, clause: '5.2', neededOn: '2027-02-07' });
    expect(lineWords(en, 'en', duty, true, TODAY).sentence).toBe('Under clause 5.2, due by 7 February 2027; nothing records that it was done.');
    expect(lineWords(en, 'en', duty, false, TODAY).sentence).toBe('Owed by Qamar Health Cluster under clause 5.2, due by 7 February 2027; nothing records that it was done.');
    expect(lineWords(ar, 'ar', duty, true, TODAY)).toMatchObject({ title: 'Give access to test environments', sentence: 'بموجب البند 5.2، موعده 7 فبراير 2027، ولا شيء يُسجّل أنه تم.', overdue: true });
  });
});

describe('the note an owner reads when asked for word (section 8.3)', () => {
  const plain = (text: string) => text.replace(/[\u2066-\u2069]/g, '');
  it('names who asked and the commitment, in English', () => {
    expect(plain(askNote(en, 'en', 'Layla Haddad', 'Write the solution design document'))).toBe('Layla Haddad asks for word on Write the solution design document.');
  });

  it('in Arabic takes no gender from who asked, keeps the name on one line and the marks at the task’s own ends', () => {
    const note = askNote(ar, 'ar', 'Layla Haddad', 'Write the solution design document');
    expect(plain(note)).toBe('طلبُ إفادة من Layla\u00A0Haddad عن «Write the solution design document».');
    expect(note).toContain('\u2068«Write the solution design document»\u2069');
    expect(note).not.toMatch(/يطلب|تطلب/);
  });
});
