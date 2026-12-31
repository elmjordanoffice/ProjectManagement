import { describe, expect, it } from 'vitest';
import { FSI, formatDateSpan, PDI, type Locale } from './format';
import {
  changeText,
  conversionLine,
  convertedLine,
  stayInBacklogText,
  conversionSummary,
  countOrNone,
  endedReason,
  flowOverTimeRows,
  flowOverTimeSoFar,
  flowOverTimeText,
  flowOverTimeTitle,
  flowPart,
  flowPhrase,
  flowReleaseForecastLines,
  flowRetrospectiveDueText,
  flowRetrospectiveName,
  flowRuleParagraph,
  flowWeeksSoFar,
  inProgressSince,
  itemAgeLine,
  itemAgeRows,
  itemAgeTitle,
  milestonesStayText,
  recordSprintFacts,
  recordSprintLine,
  recordSprintsLine,
  sprintsEndedTexts,
  sprintsAddedText,
  type FlowReleaseForWords,
} from './flowWords';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { approachLine, approachName, releaseMethod, releaseTitle } from './agileWords';

const both = (f: (l: Locale) => string | null) => [f('en'), f('ar')];
/** An English name set apart in an Arabic line. */
const iso = (s: string) => `${FSI}${s}${PDI}`;

describe('the words of continuous flow (sections 5.1, 4.3 and 24.2)', () => {
  it('name the approach in both languages', () => {
    expect(both((l) => approachName(l, 'flow'))).toEqual(['Continuous flow', 'تدفّق مستمر']);
    expect(both((l) => approachLine(l, 'flow'))).toEqual(['Work is pulled through a board with limits, with no sprints.', 'يُسحب العمل عبر لوحة ذات حدود، بلا دورات.']);
    expect([en.agile.pages.flow, ar.agile.pages.flow, en.flow.question, ar.flow.question]).toEqual(['Flow', 'التدفّق', 'Is work piling up anywhere?', 'هل يتراكم العمل في مكان ما؟']);
  });

  it('take Arabic’s plural forms, with their own forms after a preposition or as an object', () => {
    expect([1, 2, 3, 12, 100].map((n) => flowPhrase('ar', 'rows', n))).toEqual(['صف واحد', 'صفان', '3 صفوف', '12 صفًا', '100 صف']);
    expect([1, 2, 3, 12, 100].map((n) => flowPhrase('ar', 'milestones', n))).toEqual(['مَعلَم واحد', 'مَعلَمان', '3 معالم', '12 مَعلَمًا', '100 مَعلَم']);
    expect([1, 2, 3, 12, 100].map((n) => flowPhrase('ar', 'workingDaysOf', n))).toEqual(['يوم عمل واحد', 'يومَي عمل', '3 أيام عمل', '12 يوم عمل', '100 يوم عمل']);
    expect([1, 2, 3, 12, 100].map((n) => flowPhrase('ar', 'weeksOf', n))).toEqual(['أسبوع واحد', 'أسبوعين', '3 أسابيع', '12 أسبوعًا', '100 أسبوع']);
    expect([1, 2].map((n) => flowPhrase('en', 'rows', n))).toEqual(['1 row', '2 rows']);
  });

  it('give a count that can be nought a sentence of its own in both languages', () => {
    expect(both((l) => countOrNone(l, (l === 'ar' ? ar : en).flow.convert.summary, 0))).toEqual(['No row of the plan changes.', 'لا يتغيّر أي صف في الخطة.']);
    expect(both((l) => flowOverTimeSoFar(l, 0))).toEqual(['This chart starts after five working days on which an item moved. None so far.', 'يبدأ هذا الرسم بعد خمسة أيام عمل انتقل فيها بند. ولم يمضِ منها يوم بعد.']);
    expect(both((l) => flowWeeksSoFar(l, [0, 0, 0, 0, 0, 0]))).toEqual(['None of the last six weeks holds a finished item yet.', 'لا أسبوع من آخر ستة فيه بند عمل منجز بعد.']);
  });
});

describe('Run → Flow (section 14)', () => {
  it('titles flow over time by the column that grew, or says it has too little to draw', () => {
    expect(both((l) => flowOverTimeTitle(l, { drawn: true, growth: { column: 'In review', from: 0, to: 2 } }))).toEqual([
      '“In review” has grown from 0 to 2 items in two weeks.',
      `زاد ما في «${iso('In review')}» من 0 إلى بندين خلال أسبوعين.`,
    ]);
    expect(both((l) => flowOverTimeTitle(l, { drawn: true, growth: null }))).toEqual(['No column has grown in two weeks.', 'لم يزد ما في أي عمود خلال أسبوعين.']);
    expect(both((l) => flowOverTimeTitle(l, { drawn: false, growth: null }))).toEqual([
      'Too few days to draw yet',
      'الأيام أقل من أن تُرسم بعد',
    ]);
    expect(both((l) => flowOverTimeSoFar(l, 2))).toEqual(['This chart starts after five working days on which an item moved. 2 so far.', 'يبدأ هذا الرسم بعد خمسة أيام عمل انتقل فيها بند. ومضى منها يومان.']);
    expect(flowPart('en', 'Done', 4)).toBe('Done 4');
    expect(flowOverTimeRows('en', [{ day: '2027-03-09', parts: [{ column: 'To do', count: 2 }] }, { day: '2027-03-10', parts: [{ column: 'To do', count: 1 }, { column: 'Done', count: 1 }] }])).toEqual([
      '10 Mar 2027: To do 1, Done 1',
      '9 Mar 2027: To do 2',
    ]);
    expect(both((l) => flowOverTimeText(l, 2, [{ column: 'Done', count: 1 }]))).toEqual([
      'In the last 2 weeks, the items in each column at each working day’s end. On the last day: Done 1.',
      `في آخر أسبوعين، ما في كل عمود في نهاية كل يوم عمل. وفي آخر يوم: ${iso('Done')} 1.`,
    ]);
  });

  it('titles item age by the item in progress longest, by item and never by person', () => {
    expect(both((l) => itemAgeTitle(l, { name: 'Load the clinic list', days: 2 }))).toEqual([
      'Load the clinic list has been in progress for 2 working days, the longest.',
      // The quotation marks inside the name's own direction, so an English name that wraps keeps them at its ends.
      `البند ${iso('«Load the clinic list»')} قيد التنفيذ منذ يومَي عمل، وهو الأطول.`,
    ]);
    expect(both((l) => itemAgeTitle(l, null))).toEqual(['Nothing is in progress', 'لا شيء قيد التنفيذ']);
    expect(both((l) => itemAgeLine(l, 6, 12))).toEqual(['Most finished items, 85 of every 100, took 6 working days or less.', 'أُنجز أغلب البنود، 85 من كل 100، في 6 أيام عمل أو أقل.']);
    expect(both((l) => itemAgeLine(l, null, 3))).toEqual([
      'Once ten items have finished, a line here shows how long most of them took. 3 so far.',
      'بعد إنجاز عشرة بنود يظهر هنا خط يبيّن المدة التي استغرقها أغلبها. والمنجز حتى الآن 3 بنود.',
    ]);
    expect(itemAgeRows('en', [{ name: 'A', days: 9, column: 'In review', olderThanMost: true }])).toEqual(['A: 9 working days, In review · Older than most']);
  });
});

describe('the forecast in continuous flow (section 14.4)', () => {
  const r: FlowReleaseForWords = {
    name: 'Release 1',
    number: 1,
    case: 'forecast',
    unit: 'items',
    scope: 9,
    done: 4,
    leftWithBefore: 5,
    perSprint: null,
    lastThree: [],
    sprintsNeeded: null,
    likely: '2027-05-06',
    plannedOn: '2027-04-29',
    deliveredOn: null,
    flow: { perWeek: 0.7, weeks: [1, 1, 1, 1, 0, 0], weeksNeeded: 8 },
  };

  it('is too early until four weeks hold a finished item, then gives the release’s likely date', () => {
    expect(both((l) => releaseTitle(l, { ...r, case: 'too_early', likely: null }, '2027-04-29'))).toEqual([
      'Too early to forecast: items finished per week are measured once four weeks have finished items.',
      'من السابق لأوانه التوقّع: يُقاس ما يُنجز أسبوعيًا بعد أربعة أسابيع فيها بنود عمل منجزة.',
    ]);
    expect(releaseTitle('en', r, '2027-04-29')).toBe('Release 1 is likely done by 6 May 2027 at the pace so far, after its due date, 29 April 2027.');
    expect(both((l) => flowWeeksSoFar(l, [1, 0, 1, 0, 1, 0]))).toEqual(['So far, 3 of the last six weeks hold a finished item.', 'الأسابيع التي فيها بنود عمل منجزة من آخر ستة حتى الآن: 3 أسابيع.']);
  });

  it('explains its method in plain words, and gives the status’s line and the rule’s paragraph in its flow form', () => {
    const m = releaseMethod('en', r)!;
    expect(m.lines.map((x) => `${x.lead} ${x.body}`)).toEqual([
      'Finished per week: 0.7 items. The average of the items finished in each of the last six weeks, 1, 1, 1, 1, 0 and 0.',
      'Left: 5 items. The items not done in Release 1 and in the releases before it.',
      'At that pace, the 5 items take 8 weeks from the start of next week, so the release is likely done by 6 May 2027. It was planned for 29 April 2027.',
    ]);
    expect(releaseMethod('ar', r)!.lines[2]!.body).toBe('يحتاج ما بقي من بنود العمل، وهو 5 بنود، إلى 8 أسابيع من بداية الأسبوع القادم، فيُتوقَّع إنجاز الإصدار بحلول 6 مايو 2027. وكان موعده المخطَّط 29 أبريل 2027.');
    expect(releaseMethod('en', { ...r, case: 'too_early' })).toBeNull();
    expect(flowReleaseForecastLines('en', [r])).toEqual(['Releases: Release 1 is likely done by 6 May 2027 at the items finished per week over the last six weeks, 0.7 items.']);
    expect(both((l) => flowRuleParagraph(l).heading)).toEqual(['Work in continuous flow.', 'العمل في تدفّق مستمر.']);
    expect(flowRuleParagraph('ar').body).toContain('بمتوسط ما أُنجز أسبوعيًا في آخر ستة أسابيع');
  });

  it('reads an item in progress with no deadline as in progress since a day, never as overdue', () => {
    expect(both((l) => inProgressSince(l, '2027-03-02'))).toEqual(['In progress since 2 March 2027', 'قيد التنفيذ منذ 2 مارس 2027']);
  });

  it('names a retrospective of continuous flow and offers it four weeks on', () => {
    expect(both((l) => flowRetrospectiveName(l, 2))).toEqual(['Retrospective 2', 'وقفة التحسين 2']);
    expect(both((l) => flowRetrospectiveDueText(l, '2027-03-01'))).toEqual(['Four weeks have passed since 1 March 2027.', 'مضت أربعة أسابيع منذ 1 مارس 2027.']);
  });
});

describe('converting (section 15)', () => {
  it('says what happens to each row as a noun phrase, agreeing with no one', () => {
    expect(both((l) => changeText(l, { change: 'item', sprint: 2 }))).toEqual(['To the backlog, in Sprint 2', 'إلى قائمة العمل، في الدورة 2']);
    expect(both((l) => changeText(l, { change: 'phase_in_sprints', sprints: 3 }))).toEqual(['In sprints: 3 sprints', 'بالدورات: 3 دورات']);
    expect(both((l) => changeText(l, { change: 'task', duration: 2, startsNoEarlier: '2027-03-14' }))).toEqual([
      'A task of 2 working days, starting no earlier than 14 March 2027',
      'مهمة مدتها يوما عمل، لا تبدأ قبل 14 مارس 2027',
    ]);
    expect(both((l) => changeText(l, { change: 'task', duration: 1, startsNoEarlier: null }))).toEqual([
      'A task of 1 working day',
      'مهمة مدتها يوم عمل واحد',
    ]);
    expect(both((l) => changeText(l, { change: 'epic' }))).toEqual(['An epic, holding what is under it', 'محور يضم ما تحته']);
    expect(both((l) => changeText(l, { change: 'milestone_out' }))).toEqual(['Out of its phase, right after it', 'خارج مرحلته، بعدها مباشرة']);
    expect(both((l) => changeText(l, { change: 'leaves_sprint' }))).toEqual(['Out of the sprint, on the board', 'خارج الدورة، على اللوحة']);
    expect(both((l) => changeText(l, { change: 'to_sprint', sprint: 5 }))).toEqual(['Into Sprint 5', 'إلى الدورة 5']);
    expect(both((l) => changeText(l, { change: 'phase', duration: 20 }))).toEqual(['A phase of 20 working days', 'مرحلة مدتها 20 يوم عمل']);
  });

  it('lists the sprints laid out and ended, the milestones that stay, and the rows that change', () => {
    // Short spans: the month and year once where the two dates share them.
    expect(sprintsAddedText('en', [{ number: 1, startsOn: '2027-03-14', endsOn: '2027-03-25' }])).toBe('1 sprint is laid out: Sprint 1, 14–25 March 2027.');
    expect(sprintsAddedText('ar', [{ number: 1, startsOn: '2027-03-14', endsOn: '2027-03-25' }, { number: 2, startsOn: '2027-03-28', endsOn: '2027-04-08' }])).toBe(
      'تُضاف دورتان: الدورة 1، 14–25 مارس 2027؛ الدورة 2، 28 مارس – 8 أبريل 2027.',
    );
    expect(formatDateSpan('en', '2026-12-28', '2027-01-08')).toBe('28 December 2026 – 8 January 2027');
    // From continuous flow, the one sprint starts today and takes the items in progress; what is not in progress stays in the backlog.
    expect(both((l) => sprintsAddedText(l, [{ number: 4, startsOn: '2027-03-17', endsOn: '2027-03-30' }], true))).toEqual([
      'Sprint 4 runs 17–30 March 2027, from today. It holds the items in progress.',
      'تمتد الدورة 4 17–30 مارس 2027، بدءًا من اليوم، وتضم البنود قيد التنفيذ.',
    ]);
    expect(both((l) => stayInBacklogText(l, 4))).toEqual(['4 items not in progress stay in the backlog, as they are.', 'تبقى 4 بنود في قائمة العمل كما هي، لأنها ليست قيد التنفيذ.']);
    expect(stayInBacklogText('en', 0)).toBeNull();
    expect(sprintsAddedText('en', [])).toBeNull();
    const ends = (...of: [number, 'closed' | 'cancelled'][]) => (['en', 'ar'] as const).map((l) => sprintsEndedTexts(l, of.map(([number, becomes]) => ({ number, becomes }))));
    expect(ends([4, 'closed'], [5, 'cancelled'])).toEqual([
      ['Sprint 4 closes today, as on its last day.', 'Sprint 5 ends before it starts.'],
      ['تُغلق الدورة 4 اليوم، كما تُغلق في آخر أيامها.', 'تنتهي الدورة 5 قبل أن تبدأ.'],
    ]);
    // Those that never started are one line for as long as they follow each other.
    expect(ends([5, 'cancelled'], [6, 'cancelled'])).toEqual([['Sprints 5 to 6 end before they start.'], ['تنتهي الدورتان 5 و6 قبل أن تبدآ.']]);
    expect(ends([4, 'closed'], [5, 'cancelled'], [6, 'cancelled'], [7, 'cancelled'], [9, 'cancelled'])).toEqual([
      ['Sprint 4 closes today, as on its last day.', 'Sprints 5 to 7 end before they start.', 'Sprint 9 ends before it starts.'],
      ['تُغلق الدورة 4 اليوم، كما تُغلق في آخر أيامها.', 'تنتهي الدورات من 5 إلى 7 قبل أن تبدأ.', 'تنتهي الدورة 9 قبل أن تبدأ.'],
    ]);
    expect(both((l) => milestonesStayText(l, 2))).toEqual(['2 milestones at the top stay where they are.', 'يبقى مَعلَمان في مكانهما أعلى الجدول الزمني.']);
    expect(milestonesStayText('en', 0)).toBeNull();
    expect(both((l) => conversionSummary(l, 3))).toEqual(['3 rows of the plan change. Nothing is deleted.', 'تتغيّر 3 صفوف في الخطة، ولا يُحذف شيء.']);
  });

  it('records each conversion with who made it and how many rows changed, the name after a noun', () => {
    expect(both((l) => conversionLine(l, { from: 'step_by_step', to: 'mixed', on: '2027-03-10', by: 'Layla Haddad', rows: 1 }).line)).toEqual([
      'From Step by step to Mixed, on 10\u00A0March\u00A02027 by Layla Haddad',
      `من «${iso('خطوة بخطوة')}» إلى «${iso('مختلط')}» · 10\u00A0مارس\u00A02027 · ${iso('Layla\u00A0Haddad')}`,
    ]);
    expect(both((l) => conversionLine(l, { from: 'mixed', to: 'step_by_step', on: '2027-03-10', by: 'Layla', rows: 2 }).rows)).toEqual(['2 rows changed', 'تغيّر صفان']);
    // What it changed, with no count of nought.
    expect(both((l) => conversionLine(l, { from: 'step_by_step', to: 'mixed', on: '2027-03-10', by: 'Layla', rows: 1, sprintsAdded: 3, sprintsEnded: 0 }).rows)).toEqual([
      '1 row changed · 3 sprints laid out',
      'تغيّر صف واحد · أُضيفت 3 دورات',
    ]);
    // How the work runs, when a conversion made it so, says the conversion's day.
    expect(both((l) => convertedLine(l, { on: '2027-03-10', by: 'Layla Haddad' }))).toEqual(['Converted on 10\u00A0March\u00A02027 by Layla Haddad', `حُوِّل · 10\u00A0مارس\u00A02027 · ${iso('Layla\u00A0Haddad')}`]);
  });

  it('keeps the sprint records read-only under their own heading', () => {
    expect([en.flow.records.heading, ar.flow.records.heading]).toEqual(['From when the project worked in sprints', 'من فترة العمل في دورات']);
    expect([en.flow.convert.unscheduledName, ar.flow.convert.unscheduledName]).toEqual(['Not yet scheduled', 'لم تُجدوَل بعد']);
    const [first, second] = [{ number: 1, startsOn: '2027-03-14', endsOn: '2027-03-25' }, { number: 2, startsOn: '2027-03-28', endsOn: '2027-04-08' }];
    expect(both((l) => recordSprintsLine(l, [first, second]))).toEqual(['Sprints 1 to 2 · 14 March – 8 April 2027', 'الدورات من 1 إلى 2 · 14 مارس – 8 أبريل 2027']);
    expect(both((l) => recordSprintsLine(l, [first]))).toEqual(both((l) => recordSprintLine(l, first)));
    expect(both((l) => recordSprintLine(l, { number: 3, startsOn: '2027-02-14', endsOn: '2027-02-25' }))).toEqual([
      'Sprint 3 · 14–25 February 2027',
      'الدورة 3 · 14–25 فبراير 2027',
    ]);
    // A sprint a conversion ended before it started says so, with the conversion's day; one ended once started says it ended.
    const never = { state: 'cancelled' as const, count: null, accepted: 0, returned: 0, started: false, cancelledOn: '2027-03-10' };
    expect(both((l) => recordSprintFacts(l, { ...never, cancelReason: endedReason('en', 'step_by_step') }).join(' · '))).toEqual([
      'Not started: the work changed to Step by step on 10 March 2027.',
      `لم تبدأ: تغيّرت طريقة العمل إلى «${iso('خطوة بخطوة')}» في 10 مارس 2027.`,
    ]);
    expect(recordSprintFacts('en', { ...never, started: true, cancelReason: endedReason('ar', 'flow') })).toEqual(['Ended: the work changed to Continuous flow on 10 March 2027.']);
    expect(recordSprintFacts('en', { ...never, cancelReason: 'The client paused the work.' })).toEqual(['Not started: The client paused the work.']);
    expect(recordSprintFacts('en', { state: 'closed', count: { unit: 'points', done: 17, total: 20, added: 0 }, cancelReason: null, accepted: 3, returned: 1 })).toEqual(['Done: 17 of 20 points', '3 accepted, 1 returned']);
    expect((['en', 'ar'] as const).map((l) => recordSprintFacts(l, { state: 'closed', count: { unit: 'points', done: 7, total: 21, added: 2 }, cancelReason: null, accepted: 0, returned: 0 }))).toEqual([
      ['Done: 7 of 21 points', '2 points were added on the way'],
      ['المنجز: 7 من 21 نقطة', 'أُضيفت نقطتان في أثناء الدورة'],
    ]);
    expect(recordSprintFacts('ar', { state: 'cancelled', count: null, cancelReason: 'The work changed to Step by step.', accepted: 0, returned: 0 })).toEqual([
      `انتهت: ${iso(endedReason('ar', 'step_by_step'))}`,
    ]);
    expect(endedReason('ar', 'step_by_step')).toBe(`تغيّرت طريقة العمل إلى «${FSI}خطوة بخطوة${PDI}».`);
    // Written by a conversion in one language, it reads in the reader's; a reason a person typed stays as typed.
    const ended = (reason: string) => ({ state: 'cancelled' as const, count: null, cancelReason: reason, accepted: 0, returned: 0 });
    expect(recordSprintFacts('ar', ended(endedReason('en', 'flow')))).toEqual([`انتهت: ${iso(endedReason('ar', 'flow'))}`]);
    expect(recordSprintFacts('en', ended(endedReason('ar', 'mixed')))).toEqual(['Ended: The work changed to Mixed.']);
    expect(recordSprintFacts('ar', ended('The client paused the work.'))).toEqual([`انتهت: ${iso('The client paused the work.')}`]);
    // A sprint a conversion ended says why once: "Ended: The work changed to Step by step."
    expect(both((l) => recordSprintFacts(l, ended(endedReason(l, 'step_by_step'))).join(' · '))).toEqual([
      'Ended: The work changed to Step by step.',
      `انتهت: ${iso(endedReason('ar', 'step_by_step'))}`,
    ]);
  });
});
