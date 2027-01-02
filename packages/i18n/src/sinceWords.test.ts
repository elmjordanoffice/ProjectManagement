import { describe, expect, it } from 'vitest';
import { ISOLATE_END, ISOLATE_START, type Locale } from './format';
import { ar, en } from './index';
import { earlierNotListedText, movedText, overdueSinceText, sinceDetail, sinceLineText, type SinceLineForWords, type SinceMovedWord } from './sinceWords';

/** Text with its isolating marks taken out, to compare with the words as written. */
const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '');
const both = (fn: (locale: Locale) => string) => [plain(fn('en')), plain(fn('ar'))];

const SAR = { currency: 'SAR', digits: 2 };

/** One line of every kind, with the demo's names. */
const LINES: SinceLineForWords[] = [
  { kind: 'task_comment', task: 'Write the solution design document' },
  { kind: 'comment', on: 'status', reply: false },
  { kind: 'comment', on: 'risk', name: 'Scope disputes because Annex A is missing.', reply: true },
  { kind: 'comment', on: 'decision', name: 'Add a second developer', reply: false },
  { kind: 'comment', on: 'other', name: 'Weekly status, 10 March 2027', reply: false },
  { kind: 'checkin', task: 'UX design and clickable prototype', said: 'will_miss' },
  { kind: 'task_changed', task: 'Build appointment booking', fields: ['dates', 'duration', 'links'] },
  { kind: 'milestone_done', task: 'Project kick-off' },
  { kind: 'overdue', task: 'Solution design accepted', due: '2027-03-07' },
  { kind: 'baseline', again: true },
  { kind: 'status', status: 'at_risk', since: '2027-03-08', likely: '2027-12-08', before: null },
  { kind: 'note', body: 'Qamar has the solution design for review.' },
  { kind: 'risk', risk: 'The production environment is late because hosting is not approved.', change: 'added' },
  { kind: 'question', asks: 'approve', question: 'Add a second developer to the integration for eight weeks.' },
  { kind: 'answer', choice: 'approve', option: null, question: 'Add a second developer to the integration for eight weeks.' },
  { kind: 'report_prepared', title: 'Weekly status, 11 March 2027', scheduled: true },
  { kind: 'shared', title: 'Weekly status, 10 March 2027' },
  { kind: 'budget', part: 'costs', count: 3, amount: { minor: '40650000', ...SAR } },
  { kind: 'delivery', task: 'Solution design accepted', deliveredOn: '2027-03-01', reviewDue: '2027-03-15' },
  { kind: 'task_moved', moved: [{ task: 'Prepare the training materials', says: 'starts', to: '2027-07-26' }], cause: 'User acceptance testing', today: '2027-07-11' },
];

describe('each line of "Since you last looked", in both languages', () => {
  it('ends once, whether or not the name it ends with has a full stop of its own', () => {
    for (const line of LINES) for (const text of both((l) => sinceLineText(l, line))) expect(text).not.toMatch(/[.!?؟…][”»]*\.$/u);
    expect(both((l) => sinceLineText(l, { kind: 'comment', on: 'decision', name: 'Ask Qamar for the specification.', reply: false }))[0]).toBe('New comment on the decision Ask Qamar for the specification.');
  });

  it('fills every placeholder and names what changed, never a person as its subject', () => {
    for (const line of LINES) {
      for (const locale of ['en', 'ar'] as const) {
        const text = sinceLineText(locale, line);
        expect(text, `${line.kind} ${locale}`).not.toMatch(/[{}]/);
        expect(text.length, line.kind).toBeGreaterThan(0);
        expect(text, line.kind).not.toMatch(/Layla|Omar|Hana|Yousef/);
      }
    }
  });

  it('says that a reason ended, with no status, day or finish, while the project has no status yet', () => {
    const [enSaid, arSaid] = both((l) => sinceLineText(l, { kind: 'status', status: null, since: '2027-03-08', likely: null, before: { status: 'off_track', likely: '2027-12-08' } }));
    expect([enSaid, arSaid]).toEqual([en.since.lines.statusNone, ar.since.lines.statusNone]);
    for (const said of [enSaid, arSaid]) expect(said).not.toMatch(/\d|On track|Off track|في المسار الصحيح|خارج المسار/);
  });

  it('says how sure the owner of a commitment is, and not only that something was said', () => {
    expect(both((l) => sinceLineText(l, { kind: 'checkin', task: 'Go-live', said: 'will_miss' }))).toEqual(['Its owner says it will miss its date: Go-live.', 'بحسب المسؤول، لن يُلتزم بموعد «Go-live».']);
    const all = (['sure', 'likely', 'at_risk', 'will_miss'] as const).map((said) => both((l) => sinceLineText(l, { kind: 'checkin', task: 'Go-live', said })).join());
    expect(new Set(all).size).toBe(4);
  });

  it('says what changed in a task and which fields', () => {
    expect(both((l) => sinceLineText(l, LINES[6]!))).toEqual([
      'Changed in Build appointment booking: the dates, the length and the links.',
      'ما تغيّر في «Build appointment booking»: التواريخ والمدة والروابط.',
    ]);
    expect(both((l) => sinceLineText(l, { kind: 'task_changed', task: 'Go-live', fields: ['deadline'] }))).toEqual([
      'Changed in Go-live: the deadline.',
      'ما تغيّر في «Go-live»: الموعد النهائي.',
    ]);
  });

  it('ends with one full stop where the risk it names is written as a sentence', () => {
    const risk = 'Scope disputes because Annex A is missing.';
    expect(both((l) => sinceLineText(l, { kind: 'risk', risk, change: 'added' }))).toEqual(['Risk added: Scope disputes because Annex A is missing.', 'أُضيف خطر: «Scope disputes because Annex A is missing».']);
    expect(both((l) => sinceLineText(l, { kind: 'comment', on: 'risk', name: risk, reply: false }))).toEqual([
      'New comment on the risk Scope disputes because Annex A is missing.',
      'تعليق جديد على الخطر «Scope disputes because Annex A is missing».',
    ]);
  });

  it('says the new day of work that moved because other work did, and never who moved it', () => {
    const [materials, cause] = [{ task: 'Prepare the training materials', says: 'starts', to: '2027-07-26' } as const, 'User acceptance testing'];
    const said = (moved: readonly SinceMovedWord[], by: string | null = cause, today = '2027-07-11') => both((l) => sinceLineText(l, { kind: 'task_moved', moved, cause: by, today }));
    expect(said([materials])).toEqual([
      'Prepare the training materials now starts on 26 July, because User acceptance testing moved.',
      'أصبح موعد بدء «Prepare the training materials» 26 يوليو، لأن موعد «User acceptance testing» تغيّر.',
    ]);
    expect(said([{ ...materials, says: 'ends' }])).toEqual([
      'Prepare the training materials is now due on 26 July, because User acceptance testing moved.',
      'أصبح موعد إنجاز «Prepare the training materials» 26 يوليو، لأن موعد «User acceptance testing» تغيّر.',
    ]);
    // Several tasks were given new days at once: which of them moved it isn't said. A day of another year is said with its year.
    expect(said([{ ...materials, task: 'Go-live', says: 'is' }], null, '2026-12-31')).toEqual(['Go-live is now on 26 July 2027.', 'أصبح موعد «Go-live» 26 يوليو 2027.']);
  });

  it('says each piece of a person’s work that moved by itself, three of them, and counts the rest', () => {
    const moved: SinceMovedWord[] = [
      { task: 'Write the handbook', says: 'ends', to: '2027-08-22' },
      { task: 'Migrate data', says: 'starts', to: '2027-09-12' },
      { task: 'Go-live', says: 'is', to: '2027-10-07' },
      { task: 'Hypercare', says: 'starts', to: '2027-10-10' },
      { task: 'Close the project', says: 'starts', to: '2028-01-04' },
    ];
    const said = (count: number, cause: string | null) => both((l) => sinceLineText(l, { kind: 'task_moved', moved: moved.slice(0, count), cause, today: '2027-07-11' }).replaceAll('\u00a0', ' '));
    expect(said(2, 'User acceptance testing')).toEqual([
      '2 of your tasks have new days, because User acceptance testing moved. Write the handbook is now due on 22 August. Migrate data now starts on 12 September.',
      'مواعيد جديدة لمهمتين من مهامك، لأن موعد «User acceptance testing» تغيّر. أصبح موعد إنجاز «Write the handbook» 22 أغسطس. أصبح موعد بدء «Migrate data» 12 سبتمبر.',
    ]);
    expect(said(4, null)).toEqual([
      '4 of your tasks have new days. Write the handbook is now due on 22 August. Migrate data now starts on 12 September. Go-live is now on 7 October. And 1 more.',
      'مواعيد جديدة لـ4 مهام من مهامك. أصبح موعد إنجاز «Write the handbook» 22 أغسطس. أصبح موعد بدء «Migrate data» 12 سبتمبر. أصبح موعد «Go-live» 7 أكتوبر. ومهمة أخرى.',
    ]);
    expect(said(5, null).map((text) => text.split('. ').at(-1))).toEqual(['And 2 more.', 'ومهمتان أخريان.']);
  });

  it('words an item newly late as the status reason does, with the day it became late beneath', () => {
    expect(both((l) => sinceLineText(l, LINES[8]!))).toEqual([
      'Solution design accepted was due on 7 March 2027 and is not done.',
      'كان موعد «Solution design accepted» في 7 مارس 2027، ولم يُنجَز بعد.',
    ]);
    expect(both((l) => overdueSinceText(l, '2027-03-08'))).toEqual(['Late since 8 March 2027', 'فات موعده منذ 8 مارس 2027']);
  });

  it('says what the status became, and where the likely finish moved from and to', () => {
    expect(both((l) => sinceLineText(l, LINES[10]!))).toEqual([
      'The status is now At risk, since 8 March 2027. At the pace so far, the finish is now 8 December 2027.',
      'حالة المشروع الآن «معرّض للخطر» منذ 8 مارس 2027. بالوتيرة الحالية، موعد الانتهاء الآن 8 ديسمبر 2027.',
    ]);
    const moved: SinceLineForWords = { kind: 'status', status: 'at_risk', since: '2027-03-08', likely: '2027-12-08', before: { status: 'at_risk', likely: '2027-09-26' } };
    expect(both((l) => sinceLineText(l, moved))).toEqual([
      'At the pace so far, the finish moved from 26 September 2027 to 8 December 2027.',
      'بالوتيرة الحالية، انتقل موعد الانتهاء من 26 سبتمبر 2027 إلى 8 ديسمبر 2027.',
    ]);
    const worse: SinceLineForWords = { kind: 'status', status: 'off_track', since: '2027-03-24', likely: '2027-12-08', before: { status: 'at_risk', likely: '2027-12-08' } };
    expect(both((l) => sinceLineText(l, worse))).toEqual(['The status is now Off track, since 24 March 2027.', 'حالة المشروع الآن «خارج المسار» منذ 24 مارس 2027.']);
    const leader: SinceLineForWords = { kind: 'status', status: 'at_risk', since: '2027-03-08', likely: null, before: { status: 'on_track', likely: null } };
    expect(both((l) => sinceLineText(l, leader))).toEqual(['The status is now At risk, since 8 March 2027.', 'حالة المشروع الآن «معرّض للخطر» منذ 8 مارس 2027.']);
  });

  it('says that a project finished, on the day it did, and gives no date it was once expected on', () => {
    const done: SinceLineForWords = { kind: 'status', status: 'finished', since: '2026-10-28', likely: null, finished: { on: '2026-10-28', days: 28 }, before: { status: 'on_track', likely: null } };
    expect(both((l) => sinceLineText(l, done))).toEqual(['Finished on 28 October 2026, 28 days after its contract date.', expect.stringMatching(/28 أكتوبر 2026.*28/)]);
    // Something still counts against it: its status is said too, when it changed.
    expect(sinceLineText('en', { ...done, status: 'at_risk' })).toBe('Finished on 28 October 2026, 28 days after its contract date. The status is now At risk, since 28 October 2026.');
    expect(sinceLineText('en', { ...done, status: 'at_risk', before: { status: 'at_risk', likely: null } })).toBe('Finished on 28 October 2026, 28 days after its contract date.');
    expect(both((l) => sinceLineText(l, { ...done, finished: { on: null, days: null } }))).toEqual(['The project has finished.', 'انتهى المشروع.']);
  });

  it('words a question to the sponsor by what is asked, and its answer for the managers', () => {
    expect(both((l) => sinceLineText(l, LINES[13]!))).toEqual([
      'For your approval: Add a second developer to the integration for eight weeks.',
      'مطلوبة موافقتك: Add a second developer to the integration for eight weeks.',
    ]);
    expect(both((l) => sinceLineText(l, { kind: 'question', asks: 'escalate', question: 'Ask Qamar for the interface specification.' }))).toEqual([
      'Escalated to you: Ask Qamar for the interface specification.',
      'مطلوب منك تولّي الأمر: Ask Qamar for the interface specification.',
    ]);
    expect(both((l) => sinceLineText(l, { kind: 'answer', choice: null, option: 'Wait for the specification', question: 'How do we start the integration?' }))).toEqual([
      'Decided, choosing Wait for the specification: How do we start the integration?',
      'اتُّخذ القرار باختيار «Wait for the specification»: How do we start the integration?',
    ]);
  });

  it('says of a decision what was chosen and why, in the reader’s own words where code worded the option or the question', () => {
    expect(both((l) => sinceLineText(l, { kind: 'answer', choice: null, option: 'Build against stubs.', question: 'How do we start the integration?', reason: 'It keeps the team working.' }))).toEqual([
      'Decided, choosing Build against stubs: How do we start the integration? Why: It keeps the team working.',
      'اتُّخذ القرار باختيار «Build against stubs»: How do we start the integration? السبب: It keeps the team working.',
    ]);
    const [enSlip, arSlip] = both((l) => sinceLineText(l, { kind: 'answer', choice: null, option: 'approve', coded: { id: 'approve' }, slip: true, question: 'Go-live', reason: 'Agreed by phone.' }));
    expect(enSlip).toBe(`Decided, choosing ${en.money.options.approve.label}: Go-live will miss its date. What now? Why: Agreed by phone.`);
    expect(arSlip).toBe(`اتُّخذ القرار باختيار «${ar.money.options.approve.label}»: «Go-live» لن يُنجَز في موعده. فما العمل؟ السبب: Agreed by phone.`);
    // An approval may come with no reason.
    expect(sinceLineText('en', { kind: 'answer', choice: 'approve', option: null, question: 'Add a second developer.', reason: null })).toBe('Approved: Add a second developer.');
  });

  it('gives the budget as totals, with the count in the form Arabic needs', () => {
    const costs = (count: number) => sinceLineText('ar', { kind: 'budget', part: 'costs', count, amount: { minor: '40650000', ...SAR } });
    expect([1, 2, 3, 11, 100].map(costs)).toEqual([
      'تغيّرت التكاليف المسجّلة مرة واحدة، ومجموعها الآن 406,500\u00a0ريال.',
      'تغيّرت التكاليف المسجّلة مرتين، ومجموعها الآن 406,500\u00a0ريال.',
      'تغيّرت التكاليف المسجّلة 3 مرات، ومجموعها الآن 406,500\u00a0ريال.',
      'تغيّرت التكاليف المسجّلة 11 مرة، ومجموعها الآن 406,500\u00a0ريال.',
      'تغيّرت التكاليف المسجّلة 100 مرة، ومجموعها الآن 406,500\u00a0ريال.',
    ]);
    expect(sinceLineText('en', LINES[17]!)).toBe('Costs entered changed 3 times. They now total SAR\u00a0406,500.');
    expect(sinceLineText('en', { kind: 'budget', part: 'lines', count: 1, amount: { minor: '360000000', ...SAR } })).toBe('The budget lines changed once. The budget is now SAR\u00a03,600,000.');
  });

  it('keeps an English title its own direction inside an Arabic line', () => {
    expect(sinceLineText('ar', LINES[16]!)).toBe(`وصلك: «${ISOLATE_START}Weekly status, 10 March 2027${ISOLATE_END}».`);
  });
});

describe('around the lines', () => {
  it('puts who and when beneath a line, and when alone where no one is named', () => {
    expect(sinceDetail('en', 'Layla Haddad', '10 Mar, 14:05')).toBe('Layla Haddad · 10 Mar, 14:05');
    expect(sinceDetail('en', null, '10 Mar, 14:05')).toBe('10 Mar, 14:05');
    expect(plain(sinceDetail('ar', 'Layla Haddad', '10 مارس، 14:05'))).toBe('Layla Haddad · 10 مارس، 14:05');
  });

  it('counts the earlier changes not listed in the form each count needs', () => {
    expect([1, 2, 5, 11, 100].map((n) => earlierNotListedText('ar', n))).toEqual([
      'تغيير أقدم لا يظهر هنا، ويُمحى مع الباقي.',
      'تغييران أقدم لا يظهران هنا، ويُمحيان مع الباقي.',
      'تغييرات أقدم لا تظهر هنا: 5. وتُمحى مع الباقي.',
      'تغييرات أقدم لا تظهر هنا: 11. وتُمحى مع الباقي.',
      'تغييرات أقدم لا تظهر هنا: 100. وتُمحى مع الباقي.',
    ]);
    expect([1, 12].map((n) => earlierNotListedText('en', n))).toEqual([
      '1 earlier change is not listed, and clears with the rest.',
      '12 earlier changes are not listed, and clear with the rest.',
    ]);
  });

  it('says under a visual’s title what moved since the last look, and on what day', () => {
    expect(both((l) => movedText(l, 'plan', 2, '2027-03-05'))).toEqual([
      'Since you last looked, on 5 March 2027: 2 changes to the milestones.',
      'منذ زيارتك الأخيرة في 5 مارس 2027: تغييران على المعالم.',
    ]);
    expect([1, 3, 11].map((n) => movedText('ar', 'run', n, '2027-03-05'))).toEqual([
      'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في 5 مارس 2027: التزام واحد.',
      'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في 5 مارس 2027: 3 التزامات.',
      'ما فات موعده من الالتزامات منذ زيارتك الأخيرة في 5 مارس 2027: 11 التزامًا.',
    ]);
    expect(movedText('en', 'run', 1, '2027-03-05')).toBe('Since you last looked, on 5 March 2027: 1 more late commitment.');
  });

  it('uses the words the design gives for the list’s states', () => {
    expect([en.since.title, en.since.markAll, en.since.firstVisit, en.since.nothingNew, en.since.olderNotListed]).toEqual([
      'Since you last looked',
      'Mark all as seen',
      'Nothing yet. From now on, this lists what changes between your visits.',
      'Nothing has changed since your last visit.',
      'Older changes are not listed.',
    ]);
    expect([ar.since.title, ar.since.markAll, ar.since.firstVisit, ar.since.nothingNew, ar.since.olderNotListed]).toEqual([
      'منذ آخر زيارة لك',
      'اطّلعتُ على الكل',
      'لا شيء بعد. من الآن فصاعدًا تظهر هنا التغييرات بين زياراتك.',
      'لم يتغيّر شيء منذ زيارتك الأخيرة.',
      'التغييرات الأقدم لا تظهر هنا.',
    ]);
  });
});
