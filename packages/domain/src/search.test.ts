import { describe, expect, it } from 'vitest';
import { comparedWords, entryWords, fold, heldIn, matchRank, phrasesOf, rowNumberIn, sharesWordRun, snippetOf, stemOf, textMatches } from './search';

describe('search matching', () => {
  it('ignores case and spacing', () => {
    expect(textMatches('solution  DESIGN', 'Write the solution design document')).toBe(true);
    expect(textMatches('booking', 'Build appointment booking')).toBe(true);
    expect(textMatches('booking', 'Write the solution design document')).toBe(false);
  });

  it('ignores the Arabic differences people do not type', () => {
    expect(fold('إدارة')).toBe(fold('اداره'));
    expect(textMatches('اداره المخاطر', 'سجلّ إدارة المخاطر')).toBe(true);
    expect(textMatches('مستشفي', 'مستشفى')).toBe(true);
    expect(textMatches('تصميم', 'كتابة وثيقة التَّصميم')).toBe(true);
  });

  it('finds a name that was copied from a page, with what the page put into its line', () => {
    expect(textMatches('Go-\u2060live', 'Go-live')).toBe(true);
    expect(textMatches('\u2068CR-\u20601\u2069', 'CR-1: Show results in Arabic first')).toBe(true);
  });

  it('matches everything when nothing is typed, and nothing in empty text', () => {
    expect(textMatches('  ', 'anything')).toBe(true);
    expect(textMatches('risk', null, undefined, '')).toBe(false);
  });

  it('reads a row number in either script, with or without the hash', () => {
    expect(rowNumberIn('12')).toBe(12);
    expect(rowNumberIn('#7')).toBe(7);
    expect(rowNumberIn('١٢')).toBe(12);
    expect(rowNumberIn('0')).toBeNull();
    expect(rowNumberIn('12a')).toBeNull();
    expect(rowNumberIn('row 12')).toBeNull();
  });

  it('ranks a text that starts with the words before one that only contains them', () => {
    expect(matchRank('risk', 'Risk register')).toBe(0);
    expect(matchRank('risk', 'Commitments at risk')).toBe(1);
  });
});

describe('words compared for a shared run', () => {
  it('reads the same word the same way on both sides: apostrophes dropped, hyphens and slashes between words', () => {
    expect(comparedWords("The hospital’s API can't arrive before go-live/sign-off.")).toEqual(['the', 'hospitals', 'api', 'cant', 'arrive', 'before', 'go', 'live', 'sign', 'off']);
    expect(comparedWords("hospital's")).toEqual(comparedWords('hospital’s'));
  });

  it('folds Arabic as the database does: marks, hamza and alef forms, ta marbuta and Arabic-Indic digits', () => {
    expect(comparedWords('تُسلَّم إدارة الشاشة ٣')).toEqual(comparedWords('تسلم ادارة الشاشه 3'));
    expect(comparedWords('مسؤول على')).toEqual(comparedWords('مسوول علي'));
  });

  it('finds a run of six words of a note in a longer text, and not a shorter one', () => {
    const note = 'The booking screen can’t be finished until the hospital’s API arrives';
    expect(sharesWordRun('{"title":"The booking screen can\'t be finished until it is designed"}', note, 6)).toBe(true);
    expect(sharesWordRun('The booking screen cannot be finished until the API arrives', note, 6)).toBe(false);
    expect(sharesWordRun('anything', 'too short', 6)).toBe(false);
  });
});

describe('where a text holds what was typed', () => {
  const held = (text: string, query: string) => heldIn(text, query).map(({ start, end }) => text.slice(start, end));

  it('cuts a word to what its other forms start with, and leaves a short one whole', () => {
    expect(['hosting', 'hosted', 'approval', 'approved', 'approve', 'documents', 'planning', 'deliveries', 'integration'].map(stemOf)).toEqual(['host', 'host', 'approv', 'approv', 'approv', 'document', 'plan', 'deliver', 'integrat']);
    expect(['late', 'final', 'speed', 'process', 'used', 'version', 'data'].map(stemOf)).toEqual(['late', 'final', 'speed', 'process', 'used', 'version', 'data']);
    // As app.arabic_light cuts them.
    expect(['الاستضافه', 'والمستندات', 'موعد'].map(stemOf)).toEqual(['استضاف', 'مستند', 'موعد']);
  });

  it('marks every place, and the other forms of a word', () => {
    expect(held('The production environment will be hosted by Bayan Hosting in its Riyadh data centre', 'hosting')).toEqual(['hosted', 'Hosting']);
    expect(held('approve the hosting environment within ten working days', 'approval')).toEqual(['approve']);
    expect(held('يعتمد العميل الاستضافة خلال عشرة أيام عمل', 'استضافه')).toEqual(['الاستضافة']);
  });

  it('marks words typed together as one, and the rest of them where they stand apart', () => {
    expect(held('Solution design review of the design', 'solution design')).toEqual(['Solution design', 'design']);
  });

  it('marks part of a word that was typed, and reads signs as they are typed', () => {
    expect(held('Rehearsal', 'hears')).toEqual(['hears']);
    expect(held('Budget (2027)', '(2027')).toEqual(['(2027']);
  });

  it('marks nothing for an empty field, for a text without the words, or for the small words of a question', () => {
    expect(held('Rami Aoun', '  ')).toEqual([]);
    expect(held('Rami Aoun', 'hosting')).toEqual([]);
    expect(held('What was said when the client called', 'when did the client approve it?')).toEqual(['client']);
  });
});

describe('what a result shows of a record', () => {
  const hosting = { onPartyId: '01a2309f-0000-7000-8000-000000000001', onPersonId: null, needed: 'The signed hosting form', neededBy: '2027-03-15', direction: 'we_wait' };

  it('takes an entry’s description, note and written fields, and never a key, a date or an id it keeps beside them', () => {
    expect(entryWords({ kind: 'dependency', description: 'Qamar approves the hosting company.', note: null, fields: hosting })).toEqual([
      { field: null, text: 'Qamar approves the hosting company.' },
      { field: 'needed', text: 'The signed hosting form' },
    ]);
    expect(entryWords({ kind: 'dependency', description: null, note: ' ', fields: { ...hosting, needed: null } })).toEqual([]);
    expect(entryWords({ kind: 'risk', description: null, note: null, fields: { likelihood: 4, impact: 'high', cause: null, effect: null, response: null, earlySign: 'No test endpoint by April' } })).toEqual([
      { field: 'earlySign', text: 'No test endpoint by April' },
    ]);
  });

  it('shows the words that hold what was typed, and says which field they are', () => {
    const words = entryWords({ kind: 'dependency', description: 'Qamar approves the company.', note: null, fields: hosting });
    expect(snippetOf(words, 'signed form')).toEqual({ field: 'needed', text: 'The signed hosting form' });
    expect(snippetOf(words, 'approves')).toEqual({ field: null, text: 'Qamar approves the company.' });
    expect(snippetOf(words, 'zebra')).toBeNull();
    expect(snippetOf([], 'signed')).toBeNull();
  });

  it('takes a document’s sentences, and none of the keys, hashes, terms and dates it keeps beside them', () => {
    const content = {
      type: 'payment_request',
      due: { basis: 'calendar_days', term: 'payment_term:{"trigger":"each invoice"}', on: '2026-06-01' },
      hash: 'b427ad931f2e606dd8f15b9cb9a2bcc18f0f87ce15224383b7692d12d39ad7f4',
      lines: [{ text: 'The agreement was signed.', currency: 'SAR' }, { text: 'قُبل التسليم.', id: 'milestone.01a29dd0_88cd.done_on' }],
      total: 120000000,
    };
    expect(phrasesOf(content)).toEqual(['The agreement was signed.', 'قُبل التسليم.']);
    expect(phrasesOf(null)).toEqual([]);
  });

  it('goes through a word without an end once, not again from each of its letters', () => {
    const spent = process.cpuUsage();
    expect(phrasesOf({ note: 'a'.repeat(100_000) })).toEqual([]);
    expect(phrasesOf({ note: `${'a'.repeat(100_000)} ends` })).toHaveLength(1);
    expect(process.cpuUsage(spent).user / 1_000_000).toBeLessThan(5);
  });
});
