import { describe, expect, it } from 'vitest';
import { FSI, PDI, type Locale } from './format';
import {
  costOrSavingAmount,
  fitReasonLine,
  momentWords,
  recordedLine,
  shownOfLine,
  termName,
} from './knowledgeWords';
import { knowledgePageWords } from './knowledgePageWords';
import { ar } from './messages/ar';

const both = (f: (l: Locale) => string | null) => [f('en'), f('ar')];
const iso = (s: string) => `${FSI}${s}${PDI}`;

describe('Knowledge → Lessons (section 3.2)', () => {
  it('says the management stage a lesson was recorded in', () => {
    expect(recordedLine('en', '2026-11-23', 'executing')).toBe('Recorded on 23 November 2026, in the management stage Delivering');
  });

  it('writes a cost or saving with its amount', () => {
    // Without its note, which stands on a line of its own where it may be in the other language.
    expect(both((l) => costOrSavingAmount(l, { kind: 'cost', amountMinor: 6_400_000, currency: 'SAR' }, 2))).toEqual(['Cost: SAR\u00a064,000', 'التكلفة: 64,000\u00a0ريال']);
    // Halalas are said where there are some.
    expect(costOrSavingAmount('en', { kind: 'saving', amountMinor: 6_400_050, currency: 'SAR' }, 2)).toBe('Saving: SAR\u00a064,000.50');
  });
});

describe('lessons offered, and why (section 14)', () => {
  it('say why in words', () => {
    expect(both((l) => fitReasonLine(l, { kind: 'client', client: 'Qamar Health Cluster' }))).toEqual([
      'Same client, Qamar Health Cluster.',
      `العميل نفسه: ${iso('Qamar Health Cluster')}.`,
    ]);
    const title = 'The production environment is late because hosting is not approved.';
    // A title quoted inside the sentence leaves its own stop to the sentence's.
    expect(fitReasonLine('en', { kind: 'term', term: 'hosting', record: { kind: 'risk', title } })).toBe('Mentions hosting, like the risk “The production environment is late because hosting is not approved”.');
    expect(fitReasonLine('ar', { kind: 'term', term: 'hosting', record: { kind: 'task', title: 'إعداد الاستضافة' } })).toBe(`يذكر ${iso('hosting')}، كما تذكره المهمة «${iso('إعداد الاستضافة')}».`);
    // An English title in an Arabic line is set apart whole, the closing mark and the stop outside it.
    expect(fitReasonLine('ar', { kind: 'term', term: 'hosting', record: { kind: 'risk', title } })).toBe(`يذكر ${iso('hosting')}، كما يذكره الخطر «${iso(title.slice(0, -1))}».`);
    expect(fitReasonLine('en', { kind: 'approach', approachName: 'Sprints' })).toBe('Ran the same way: Sprints.');
  });
});

describe('the Library (section 15)', () => {
  it('names a term in the reader’s language, everything else by its title', () => {
    const goLive = { kind: 'term', title: 'Go-live', fields: { english: 'Go-live', arabic: 'التشغيل' } };
    expect(both((l) => termName(l, goLive))).toEqual(['Go-live', 'التشغيل']);
    expect(both((l) => termName(l, { kind: 'guide', title: 'Hosting', fields: { arabic: 'التشغيل' } }))).toEqual(['Hosting', 'Hosting']);
    // A term kept without one of its two names goes by its title.
    expect(both((l) => termName(l, { kind: 'term', title: 'Go-live', fields: { english: 'Go-live', arabic: ' ' } }))).toEqual(['Go-live', 'Go-live']);
    expect(both((l) => termName(l, { kind: 'term', title: 'Go-live' }))).toEqual(['Go-live', 'Go-live']);
  });

  it('says how many files are listed out of how many, only when some are left out', () => {
    expect(both((l) => shownOfLine(l, 20, 43))).toEqual(['Showing 20 of 43', 'يُعرض 20 من 43']);
    expect(shownOfLine('en', 12, 12)).toBeNull();
  });

  it('keeps contacts to facts, with no guess at anyone’s gender in Arabic', () => {
    expect(knowledgePageWords('en').add.askHelp).toBe('What they can help with, not what you think of them.');
    expect(knowledgePageWords('ar').add.ask).toBe('ما يمكن السؤال عنه');
    expect(JSON.stringify([ar.knowledge, knowledgePageWords('ar')])).not.toMatch(/اسأله|رأيك فيه/);
  });
});

describe('the moments that draft a lesson (section 13.3)', () => {
  it('word what happened from the record, with no author', () => {
    expect(momentWords.missedDate('en', { milestone: 'Go-live', date: '2026-09-30', clause: 'Clause 4.3' })).toBe(
      'Go-live was due on 30 September 2026 (Clause 4.3) and was not delivered by then.',
    );
    expect(momentWords.missedDate('en', { milestone: 'Go-live', date: '2026-09-30', clause: null })).toBe('Go-live was due on 30 September 2026 and was not delivered by then.');
    // The clause is named in the reader's language, whichever the contract's is.
    expect(momentWords.missedDate('ar', { milestone: 'Go-live', date: '2026-09-30', clause: 'Annex B, M2' })).toContain('الملحق ب، ');
    expect(momentWords.missedDuty('en', { duty: 'Send the Client a written progress report', date: '2027-02-28', clause: '6.2' })).toBe(
      'Send the Client a written progress report was due on 28 February 2027 (Clause 6.2) and was not marked done by then.',
    );
    // In the app's digits, and an annex as an annex, however the contract writes them.
    expect(momentWords.missedDuty('ar', { duty: 'تقرير', date: '2027-02-28', clause: '٦-٢' })).toContain('(البند 6-2)');
    expect(momentWords.missedDuty('en', { duty: 'A report', date: '2027-02-28', clause: 'Annex B, B.3' })).toContain('(Annex B, B.3)');
    expect(momentWords.slip('en', { task: 'Release to patients', old: '2026-09-30', new: '2026-10-28', reason: 'Hosting approved late' })).toBe(
      'Release to patients moved from 30 September 2026 to 28 October 2026: Hosting approved late.',
    );
    expect(momentWords.slip('en', { task: 'Release to patients', old: '2026-09-30', new: null, reason: 'Accepted the slip.' })).toBe('Release to patients slipped past 30 September 2026: Accepted the slip.');
    expect(momentWords.changeSigned('en', { number: 1, title: 'Show results in Arabic first.', date: '2026-06-09' })).toBe('CR-1, Show results in Arabic first, was signed on 9 June 2026.');
    expect(momentWords.changeSigned('ar', { number: 2, title: 'Add a results history screen', date: '2026-10-20' })).toContain('CR-2');
  });
});
