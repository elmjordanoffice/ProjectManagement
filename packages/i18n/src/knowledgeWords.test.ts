import { describe, expect, it } from 'vitest';
import { FSI, PDI, pluralise, type Locale } from './format';
import {
  closeNotesLine,
  costOrSavingAmount,
  costOrSavingLine,
  fitReasonLine,
  knowledgePhrase,
  librarySentence,
  momentWords,
  offersSentence,
  orgLessonsSentence,
  recordedLine,
  stageBarsText,
  reviewLine,
  shownOfLine,
  stageBarsTitle,
  termName,
} from './knowledgeWords';
import { ar } from './messages/ar';
import { en } from './messages/en';

const both = (f: (l: Locale) => string | null) => [f('en'), f('ar')];
const iso = (s: string) => `${FSI}${s}${PDI}`;
const forms = (l: Locale, kind: Parameters<typeof knowledgePhrase>[1]) => [1, 2, 3, 12, 100].map((n) => knowledgePhrase(l, kind, n));

describe('the plural forms of section 2', () => {
  it('count lessons, guides, terms, contacts and client questions in Arabic as the table writes them', () => {
    expect(forms('ar', 'lessons')).toEqual(['درس واحد', 'درسان', '3 دروس', '12 درسًا', '100 درس']);
    expect(forms('ar', 'guides')).toEqual(['دليل واحد', 'دليلان', '3 أدلة', '12 دليلًا', '100 دليل']);
    expect(forms('ar', 'terms')).toEqual(['مصطلح واحد', 'مصطلحان', '3 مصطلحات', '12 مصطلحًا', '100 مصطلح']);
    expect(forms('ar', 'contacts')).toEqual(['جهة اتصال واحدة', 'جهتا اتصال', '3 جهات اتصال', '12 جهة اتصال', '100 جهة اتصال']);
    expect(forms('ar', 'questions')).toEqual(['سؤال واحد من العملاء', 'سؤالان من العملاء', '3 أسئلة من العملاء', '12 سؤالًا من العملاء', '100 سؤال من العملاء']);
    expect(forms('en', 'templateFiles')).toEqual(['1 template file', '2 template files', '3 template files', '12 template files', '100 template files']);
  });
});

describe('Knowledge → Lessons (section 3.2)', () => {
  it('answers with the lessons, their projects and those added in the last 30 days, in words when none was', () => {
    expect(both((l) => orgLessonsSentence(l, { lessons: 3, projects: 1, recent: 0 }))).toEqual([
      '3 lessons shared from 1 project; none added in the last 30 days.',
      '3 دروس للمؤسسة كلها من مشروع واحد، ولم يُضَف أيٌّ منها في آخر 30 يومًا.',
    ]);
    expect(orgLessonsSentence('ar', { lessons: 12, projects: 2, recent: 1 })).toBe('12 درسًا للمؤسسة كلها من مشروعين، أُضيف منها 1 في آخر 30 يومًا.');
    expect(both((l) => orgLessonsSentence(l, { lessons: 0, projects: 0, recent: 0 }))).toEqual(['No lesson shared with the organisation yet.', 'لم يُشارَك أي درس مع المؤسسة بعد.']);
  });

  it('says “most” only of more than half of the lessons, names the stages that tie, and says nothing with none', () => {
    const at = (initiating: number, planning: number, executing: number, closing: number) => ({ initiating, planning, executing, closing });
    // Four of seven are most of them; three of seven are only more than any other stage has.
    expect(both((l) => stageBarsTitle(l, at(1, 1, 4, 1)))).toEqual(['Most were recorded in the management stage Delivering.', 'سُجّل أكثرها في مرحلة الإدارة «⁨التنفيذ⁩».']);
    expect(both((l) => stageBarsTitle(l, at(1, 2, 3, 1)))).toEqual(['More in the management stage Delivering than in any other.', 'سُجّل في مرحلة الإدارة «⁨التنفيذ⁩» أكثر مما سُجّل في أي مرحلة أخرى.']);
    // Half is not most, and neither is a majority of those with a stage when others have none.
    expect(stageBarsTitle('en', at(0, 1, 3, 2))).toBe('More in the management stage Delivering than in any other.');
    expect(stageBarsTitle('en', at(1, 1, 4, 1), 10)).toBe('More in the management stage Delivering than in any other.');
    expect(both((l) => stageBarsTitle(l, at(0, 3, 3, 1)))).toEqual([
      'More in the management stages Planning and Delivering than in any other, the same number in each.',
      'أكثر مراحل الإدارة دروسًا: التخطيط والتنفيذ، بالتساوي.',
    ]);
    expect(both((l) => stageBarsTitle(l, at(2, 2, 2, 2)))).toEqual(['The same number in every stage.', 'توزّعت على المراحل كلها بالتساوي.']);
    expect(both((l) => String(stageBarsTitle(l, at(0, 0, 0, 0))))).toEqual(['null', 'null']);
  });

  it('titles the four bars by the stage with the most', () => {
    const counts = { initiating: 0, planning: 0, executing: 3, closing: 0 };
    expect(both((l) => stageBarsTitle(l, counts))).toEqual(['Most were recorded in the management stage Delivering.', 'سُجّل أكثرها في مرحلة الإدارة «⁨التنفيذ⁩».']);
    expect(stageBarsText('en', counts)).toBe('Lessons by the management stage they were recorded in: Starting up: 0; Planning: 0; Delivering: 3; Closing: 0.');
    expect(recordedLine('en', '2026-11-23', 'executing')).toBe('Recorded on 23 November 2026, in the management stage Delivering');
  });

  it('writes a cost or saving with its amount and how it was worked out', () => {
    expect(costOrSavingLine('en', { kind: 'cost', amountMinor: 6_400_000, currency: 'SAR', how: 'four weeks of the test environment and the team on standby' }, 2)).toBe(
      'Cost: SAR 64,000.00, four weeks of the test environment and the team on standby',
    );
    expect(costOrSavingLine('en', { kind: 'saving', amountMinor: 1_800_000, currency: 'SAR', how: null }, 2)).toBe('Saving: SAR 18,000.00');
    // Without its note, which stands on a line of its own where it may be in the other language.
    expect(costOrSavingAmount('en', { kind: 'cost', amountMinor: 6_400_000, currency: 'SAR' }, 2)).toBe('Cost: SAR 64,000.00');
    expect(costOrSavingLine('ar', { kind: 'saving', amountMinor: 1_800_000, currency: 'SAR', how: null }, 2)).toMatch(/^الوفر: /);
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

  it('count the offers, with a sentence of its own for none', () => {
    expect(both((l) => offersSentence(l, 3))).toEqual(['3 lessons from other projects may help here.', 'قد يفيد هنا 3 دروس من مشاريع أخرى.']);
    expect(both((l) => offersSentence(l, 0))).toEqual(['No lesson from other projects fits this one yet.', 'لا يناسب هذا المشروع أي درس من مشاريع أخرى بعد.']);
    // Once some are answered, the count of offers still matches the cards listed, and says how many wait for an answer.
    expect(both((l) => offersSentence(l, 3, 1))).toEqual(['3 lessons from other projects may help here. 1 is not answered yet.', 'قد يفيد هنا 3 دروس من مشاريع أخرى، ولم يُجَب عن واحد منها بعد.']);
    expect(both((l) => offersSentence(l, 3, 0))).toEqual(['3 lessons from other projects may help here. Each one is answered.', 'قد يفيد هنا 3 دروس من مشاريع أخرى، وأُجيب عنها كلها.']);
    expect(pluralise('ar', ar.knowledge.phrases.more, 2)).toBe('درسان آخران');
  });
});

describe('the Library (section 15)', () => {
  it('counts each kind and those due for a check, with sentences of their own for none', () => {
    const c = { guide: 1, term: 2, contact: 1, client_question: 1, template_file: 1, due: 1 };
    expect(both((l) => librarySentence(l, c))).toEqual([
      '1 guide, 2 terms, 1 contact, 1 client question and 1 template file; 1 due for a check.',
      'دليل واحد، ومصطلحان، وجهة اتصال واحدة، وسؤال واحد من العملاء، وملف قالب واحد؛ وحان موعد التحقق من واحد منها.',
    ]);
    expect(librarySentence('en', { ...c, due: 2 })).toBe('1 guide, 2 terms, 1 contact, 1 client question and 1 template file; 2 due for a check.');
    expect(pluralise('ar', ar.knowledge.library.tileDue, 1)).toBe('واحد حان موعد التحقق منه');
    expect(librarySentence('en', { ...c, due: 0 })).toBe('1 guide, 2 terms, 1 contact, 1 client question and 1 template file; none due for a check.');
    expect(both((l) => librarySentence(l, { guide: 0, term: 0, contact: 0, client_question: 0, template_file: 0, due: 0 }))).toEqual(['Nothing in the Library yet.', 'لا شيء في المكتبة بعد.']);
  });

  it('names a term in the reader’s language, everything else by its title', () => {
    const goLive = { kind: 'term', title: 'Go-live', fields: { english: 'Go-live', arabic: 'التشغيل' } };
    expect(both((l) => termName(l, goLive))).toEqual(['Go-live', 'التشغيل']);
    expect(both((l) => termName(l, { kind: 'guide', title: 'Hosting', fields: { arabic: 'التشغيل' } }))).toEqual(['Hosting', 'Hosting']);
    // A term kept without one of its two names goes by its title.
    expect(both((l) => termName(l, { kind: 'term', title: 'Go-live', fields: { english: 'Go-live', arabic: ' ' } }))).toEqual(['Go-live', 'Go-live']);
    expect(both((l) => termName(l, { kind: 'term', title: 'Go-live' }))).toEqual(['Go-live', 'Go-live']);
  });

  it('writes a review date still to come as coming, and one that has passed as when the check fell due', () => {
    expect(both((l) => reviewLine(l, { reviewOn: '2027-03-01', due: true }))).toEqual(['Due for a check since 1 March 2027', 'حان موعد التحقق منه منذ 1 مارس 2027']);
    expect(both((l) => reviewLine(l, { reviewOn: '2028-03-10', due: false }))).toEqual(['Review on 10 March 2028', 'موعد المراجعة: 10 مارس 2028']);
  });

  it('says how many files are listed out of how many, only when some are left out', () => {
    expect(both((l) => shownOfLine(l, 20, 43))).toEqual(['Showing 20 of 43', 'يُعرض 20 من 43']);
    expect(shownOfLine('en', 12, 12)).toBeNull();
  });

  it('keeps contacts to facts, with no guess at anyone’s gender in Arabic', () => {
    expect(en.knowledge.library.fields.askAboutHint).toBe('What they can help with, not what you think of them.');
    expect(ar.knowledge.library.fields.askAbout).toBe('ما يمكن السؤال عنه');
    expect(JSON.stringify(ar.knowledge)).not.toMatch(/اسأله|رأيك فيه/);
  });
});

describe('the moments that draft a lesson (section 13.3)', () => {
  it('word what happened from the record, with no author', () => {
    expect(momentWords.missedDate('en', { milestone: 'Go-live', date: '2026-09-30', clause: 'Clause 4.3' })).toBe(
      'Go-live was due on 30 September 2026 (Clause 4.3) and was not delivered by then.',
    );
    expect(momentWords.missedDate('en', { milestone: 'Go-live', date: '2026-09-30', clause: null })).toBe('Go-live was due on 30 September 2026 and was not delivered by then.');
    expect(momentWords.missedDuty('en', { duty: 'Send the Client a written progress report', date: '2027-02-28', clause: '6.2' })).toBe(
      'Send the Client a written progress report was due on 28 February 2027 (Clause 6.2) and was not marked done by then.',
    );
    expect(momentWords.slip('en', { task: 'Release to patients', old: '2026-09-30', new: '2026-10-28', reason: 'Hosting approved late' })).toBe(
      'Release to patients moved from 30 September 2026 to 28 October 2026: Hosting approved late.',
    );
    expect(momentWords.slip('en', { task: 'Release to patients', old: '2026-09-30', new: null, reason: 'Accepted the slip.' })).toBe('Release to patients slipped past 30 September 2026: Accepted the slip.');
    expect(momentWords.changeSigned('en', { number: 1, title: 'Show results in Arabic first.', date: '2026-06-09' })).toBe('CR-1, Show results in Arabic first, was signed on 9 June 2026.');
    expect(momentWords.changeSigned('ar', { number: 2, title: 'Add a results history screen', date: '2026-10-20' })).toContain('CR-2');
  });

  it('offer a closed sprint’s held-back notes, one or many', () => {
    expect(closeNotesLine('en', 2)).toBe('2 “What held us back” notes have not become anything yet. Make each a lesson?');
    expect(closeNotesLine('ar', 2)).toBe('ملاحظتان في «ما أعاقنا» لم تتحولا إلى شيء بعد. تحويل كل منهما إلى درس؟');
  });
});
