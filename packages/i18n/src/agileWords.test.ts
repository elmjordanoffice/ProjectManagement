import { describe, expect, it } from 'vitest';
import {
  agileCheckReason,
  agileReadinessReasonText,
  agileSinceLineText,
  approachLine,
  approachName,
  backlogSentenceText,
  burndownAddedLabel,
  burndownListRows,
  burndownTextEquivalent,
  burndownTitle,
  burndownUnderLine,
  columnLimitText,
  comingOverText,
  comingUpText,
  countedInItemsText,
  countPhrase,
  doneOfText,
  estimatedText,
  momentWarningText,
  moveQuestion,
  releaseForecastLines,
  releaseLeftText,
  releaseNameOf,
  releaseMethod,
  releaseMilestoneLine,
  releaseTitle,
  releaseUnderLine,
  retroSentenceText,
  reviewSentenceText,
  sprintCardText,
  sprintRuleParagraph,
  standupSummaryText,
  boardSentenceText,
  epicsSentenceText,
  releasesSentenceText,
  suggestionWords,
  templateWords,
  velocityListRows,
  velocityTitle,
  waitingForAcceptanceText,
  type BurndownForWords,
  type ReleaseForWords,
} from './agileWords';
import { ISOLATE_END, ISOLATE_START, type Locale } from './format';

/** Text with its isolating marks taken out, to compare with the words as written. */
const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '');
const both = (fn: (locale: Locale) => string) => [plain(fn('en')), plain(fn('ar'))];

/** Sprint 4 of Wadi Ghaim refill app on 10 March 2027 (docs/delivery-and-agile.md section 12.1). */
const SPRINT4: BurndownForWords = { case: 'running', number: 4, unit: 'points', start: 19, now: 9, addedTotal: 2, added: [{ day: '2027-03-03', amount: 2 }], ideal: 3.8, daysToGo: 2, done: null, scope: null };
const RELEASE1: ReleaseForWords = { name: 'Release 1', number: 1, case: 'forecast', unit: 'points', scope: 96, done: 60, leftWithBefore: 36, perSprint: 16, lastThree: [13, 18, 17], sprintsNeeded: 3, likely: '2027-04-22', plannedOn: '2027-04-08', deliveredOn: null };

describe('the counted phrases of section 2, in their plural forms', () => {
  const forms = (kind: Parameters<typeof countPhrase>[1], form: 'subject' | 'of' = 'subject') => [1, 2, 3, 12, 100].map((n) => countPhrase('ar', kind, n, form));

  it('take one, two, few, many and other in Arabic, as the design’s table writes them', () => {
    expect(forms('items')).toEqual(['بند واحد', 'بندان', '3 بنود', '12 بندًا', '100 بند']);
    expect(forms('points')).toEqual(['نقطة واحدة', 'نقطتان', '3 نقاط', '12 نقطة', '100 نقطة']);
    expect(countPhrase('ar', 'points', 3.8)).toBe('3.8 نقطة');
    expect(forms('sprints')).toEqual(['دورة واحدة', 'دورتان', '3 دورات', '12 دورة', '100 دورة']);
    expect(forms('stories')).toEqual(['قصة واحدة', 'قصتان', '3 قصص', '12 قصة', '100 قصة']);
    expect(forms('bugs')).toEqual(['عطل واحد', 'عطلان', '3 أعطال', '12 عطلًا', '100 عطل']);
    expect(forms('releases')).toEqual(['إصدار واحد', 'إصداران', '3 إصدارات', '12 إصدارًا', '100 إصدار']);
    expect(forms('answers')).toEqual(['إجابة واحدة', 'إجابتان', '3 إجابات', '12 إجابة', '100 إجابة']);
    expect(forms('workingDays')).toEqual(['يوم عمل واحد', 'يوما عمل', '3 أيام عمل', '12 يوم عمل', '100 يوم عمل']);
  });

  it('take the other form for two after a preposition or as an object, «من أصل بندين»', () => {
    expect([countPhrase('ar', 'items', 2, 'of'), countPhrase('ar', 'points', 2, 'of'), countPhrase('ar', 'sprints', 2, 'of'), countPhrase('ar', 'answers', 2, 'of')]).toEqual(['بندين', 'نقطتين', 'دورتين', 'إجابتين']);
    expect([countPhrase('en', 'points', 1), countPhrase('en', 'points', 0.5), countPhrase('en', 'items', 2, 'of')]).toEqual(['1 point', '0.5 points', '2 items']);
  });
});

describe('new projects and the approach', () => {
  it('names the approaches as the owner chose, with the line under each', () => {
    expect(both((l) => approachName(l, 'step_by_step'))).toEqual(['Step by step', 'خطوة بخطوة']);
    expect(both((l) => approachName(l, 'sprints'))).toEqual(['Sprints', 'دورات قصيرة']);
    expect(both((l) => approachName(l, 'mixed'))).toEqual(['Mixed', 'مختلط']);
    expect(both((l) => approachLine(l, 'mixed'))).toEqual(['Phases and contract milestones outside; sprints inside the phases you choose.', 'مراحل ومعالم العقد في الإطار، ودورات قصيرة داخل المراحل التي تختارها.']);
    // Every built-in template starts with an empty Schedule; what is Blank's own is that it sets no way of working.
    expect(both((l) => templateWords(l, 'blank').line)).toEqual(['Choose how the work runs in the next step.', 'تُختار طريقة العمل في الخطوة التالية.']);
    // The others are named by the way of working they set, in the words used for it everywhere.
    for (const way of ['step_by_step', 'sprints', 'mixed', 'flow'] as const) expect(both((l) => templateWords(l, way).name)).toEqual(both((l) => approachName(l, way)));
  });

  it('says what Deputy suggests, and how many sentences were kept and dropped', () => {
    expect(both((l) => suggestionWords(l, { approach: 'mixed', kept: 2, dropped: 0 }).head!)).toEqual(['Deputy suggests: Mixed.', 'يقترح النائب: مختلط.']);
    expect(both((l) => suggestionWords(l, { approach: 'mixed', kept: 1, dropped: 1 }).checks!)).toEqual(['Kept 1, dropped 1', 'أُبقي 1، وأُسقط 1']);
    expect(both((l) => suggestionWords(l, null).title)).toEqual(['Choose how the work will run.', 'اختر طريقة العمل.']);
  });
});

describe('the backlog', () => {
  it('counts items open, names the first release’s likely date, and says when it counts items', () => {
    expect(both((l) => backlogSentenceText(l, { case: 'open', open: 3, total: 4, release: { name: 'Release 1', likely: '2027-04-22' } }, true))).toEqual([
      '3 of 4 items are not done yet. Release 1 is likely done by 22 April 2027 at the pace so far.',
      '3 من أصل 4 بنود لم تُنجَز بعد. ويُتوقَّع إنجاز «Release 1» بحلول 22 أبريل 2027 بالوتيرة الحالية.',
    ]);
    expect(both((l) => backlogSentenceText(l, { case: 'empty' }, false))).toEqual(['The backlog is empty.', 'قائمة العمل فارغة.']);
    expect(both((l) => countedInItemsText(l, 2))).toEqual(['Counted in items: 2 items have no estimate.', 'بالعدد: بندان بلا تقدير.']);
    expect(both((l) => doneOfText(l, 'points', 60, 96))).toEqual(['60 of 96 points', 'أُنجز 60 من 96 نقطة']);
    expect(both((l) => estimatedText(l, 5))).toEqual(['Estimated 5 points by the team', 'قدّره الفريق بـ5 نقاط']);
  });
});

describe('the burndown on 10 March 2027', () => {
  it('reads "9 points left with 2 working days to go."', () => {
    expect(both((l) => burndownTitle(l, SPRINT4, '2027-03-11'))).toEqual(['9 points left with 2 working days to go.', 'المتبقي 9 نقاط، وأمام الدورة يوما عمل.']);
  });

  it('says what a straight line would leave by now, 3.8, and what was added', () => {
    expect(both((l) => burndownUnderLine(l, SPRINT4)!)).toEqual([
      'A straight line from the start would leave 3.8 by now. 2 points were added after the start.',
      'ولو سار العمل بخط مستقيم منذ بدايتها لبقي 3.8 حتى الآن. وما أُضيف بعد بدايتها: نقطتان.',
    ]);
    expect(both((l) => burndownUnderLine(l, { ...SPRINT4, addedTotal: 0, added: [] })!)).toEqual(['A straight line from the start would leave 3.8 by now.', 'ولو سار العمل بخط مستقيم منذ بدايتها لبقي 3.8 حتى الآن.']);
    expect(both((l) => burndownAddedLabel(l, 2, '2027-03-03'))).toEqual(['+2 added 3 Mar', '+2 بعد البدء · 3 مارس']);
    expect(plain(burndownTextEquivalent('en', SPRINT4, '2027-03-10'))).toBe('Sprint 4: started with 19 points; 2 points added on 3 March 2027; 9 points left on 10 March 2027; 2 working days to go.');
  });

  it('words its last day, nothing left, past its last day and closed, and counts items when it must', () => {
    expect(both((l) => burndownTitle(l, { ...SPRINT4, case: 'last_day', daysToGo: 1 }, '2027-03-11'))).toEqual(['9 points left on the sprint’s last day.', 'المتبقي 9 نقاط في آخر أيام الدورة.']);
    expect(both((l) => burndownTitle(l, { ...SPRINT4, case: 'nothing_left', now: 0 }, '2027-03-11'))).toEqual(['Every item in the sprint is done, with 2 working days to go.', 'أُنجزت كل بنود الدورة، وأمامها يوما عمل.']);
    expect(both((l) => burndownTitle(l, { ...SPRINT4, case: 'past_end' }, '2027-03-11'))).toEqual(['Sprint 4 ended on 11 March 2027 with 9 points left.', 'انتهت الدورة 4 في 11 مارس 2027، والمتبقي 9 نقاط.']);
    expect(both((l) => burndownTitle(l, { ...SPRINT4, case: 'closed', done: 10, scope: 21 }, '2027-03-11'))).toEqual(['Sprint 4 closed with 10 of 21 points done.', 'أُغلقت الدورة 4 وقد أُنجز 10 من 21 نقطة.']);
    expect(both((l) => burndownTitle(l, { ...SPRINT4, unit: 'items', now: 3 }, '2027-03-11'))).toEqual(['3 items left with 2 working days to go.', 'المتبقي 3 بنود، وأمام الدورة يوما عمل.']);
    expect(both((l) => burndownTitle(l, { ...SPRINT4, case: 'not_started' }, '2027-03-11'))).toEqual(['The burndown starts when the sprint starts.', 'يبدأ الرسم حين تبدأ الدورة.']);
  });
});

describe('done per sprint and the releases', () => {
  it('reads "The last three sprints finished 13, 18 and 17 points: 16 on average."', () => {
    expect(both((l) => velocityTitle(l, { case: 'measured', unit: 'points', closed: 3, lastThree: [13, 18, 17], average: 16 }))).toEqual([
      'The last three sprints finished 13, 18 and 17 points: 16 on average.',
      'أنجزت آخر ثلاث دورات 13 و18 و17 نقطة، بمتوسط 16.',
    ]);
    expect(both((l) => velocityTitle(l, { case: 'too_few', unit: 'points', closed: 2, lastThree: [], average: null }))).toEqual(['2 sprints have closed. The average needs three.', 'أُغلقت دورتان. ويحتاج المتوسط إلى ثلاث.']);
  });

  it('titles Release 1 by its likely date against its due date, and Release 2 by 3 June 2027', () => {
    expect(both((l) => releaseTitle(l, RELEASE1, '2027-04-29'))).toEqual(['Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.', 'يُتوقَّع إنجاز «Release 1» بحلول 22 أبريل 2027 بالوتيرة الحالية، قبل موعده 29 أبريل 2027.']);
    expect(plain(releaseTitle('en', { ...RELEASE1, name: 'Release 2', likely: '2027-06-03' }, '2027-07-01'))).toBe('Release 2 is likely done by 3 June 2027 at the pace so far, before its due date, 1 July 2027.');
    expect(plain(releaseTitle('en', { ...RELEASE1, likely: '2027-07-15' }, '2027-04-29'))).toBe('Release 1 is likely done by 15 July 2027 at the pace so far, after its due date, 29 April 2027.');
    expect(both((l) => releaseTitle(l, { ...RELEASE1, case: 'too_early' }, '2027-04-29'))).toEqual([
      'Too early to forecast: done per sprint is measured once three sprints have closed.',
      'من السابق لأوانه التوقّع: يُقاس المنجز في كل دورة بعد إغلاق ثلاث دورات.',
    ]);
    expect(both((l) => releaseUnderLine(l, RELEASE1))).toEqual(['60 of 96 points are done. It was planned for 8 April 2027.', 'أُنجز 60 من 96 نقطة. وكان موعده المخطَّط 8 أبريل 2027.']);
  });

  it('explains the forecast in plain words', () => {
    const m = releaseMethod('en', RELEASE1)!;
    expect(m.lines.map((x) => plain(`${x.lead} ${x.body}`))).toEqual([
      'Done per sprint: 16 points. The average of the points finished in the last three sprints, 13, 18 and 17.',
      'Left: 36 points. The points not done in Release 1 and in the releases before it.',
      'At that pace, the 36 points take 3 sprints after this one, so the release is likely done by 22 April 2027. It was planned for 8 April 2027.',
    ]);
    expect(plain(releaseMethod('ar', RELEASE1)!.lines[2]!.body)).toBe('تحتاج النقاط المتبقية، 36 نقطة، إلى 3 دورات بعد الدورة الحالية، فيُتوقَّع إنجاز الإصدار بحلول 22 أبريل 2027. وكان موعده المخطَّط 8 أبريل 2027.');
    expect(releaseMethod('en', { ...RELEASE1, case: 'too_early' })).toBeNull();
  });

  it('adds the releases to the finish forecast’s method, version 2’s paragraph to the rule, and the release to the sponsor’s block 2', () => {
    expect(both((l) => releaseForecastLines(l, [RELEASE1])[0]!)).toEqual([
      'Releases: Release 1 is likely done by 22 April 2027 at the average of the last three sprints, 16 points.',
      'الإصدارات: يُتوقَّع إنجاز «Release 1» بحلول 22 أبريل 2027 بمتوسط آخر ثلاث دورات، 16 نقطة.',
    ]);
    // A release with no name of its own reads by its number, never as an empty name.
    expect(both((l) => releaseForecastLines(l, [{ ...RELEASE1, name: '', number: 2 }])[0]!)).toEqual([
      'Releases: Release 2 is likely done by 22 April 2027 at the average of the last three sprints, 16 points.',
      'الإصدارات: يُتوقَّع إنجاز «الإصدار 2» بحلول 22 أبريل 2027 بمتوسط آخر ثلاث دورات، 16 نقطة.',
    ]);
    expect(releaseTitle('en', { ...RELEASE1, name: '' }, null)).toBe('Release 1 is likely done by 22 April 2027 at the pace so far.');
    expect(sprintRuleParagraph('en').heading).toBe('Work in sprints.');
    expect(sprintRuleParagraph('ar').body).toContain('بمتوسط ما أُنجز في آخر ثلاث دورات');
    expect(both((l) => releaseMilestoneLine(l, { milestone: 'First release accepted', release: 'Release 1', unit: 'points', done: 60, scope: 96, likely: '2027-04-22', due: '2027-04-29' }))).toEqual([
      'First release accepted · Release 1, 60 of 96 points · likely 22 Apr at the pace so far · due 29 Apr',
      'First release accepted · Release 1، أُنجز 60 من 96 نقطة · المتوقَّع 22 أبريل بالوتيرة الحالية · موعده 29 أبريل',
    ]);
  });
});

describe('what a release and the next sprint are still waiting for', () => {
  it('says what is not finished and what waits for the product owner apart, and leaves a zero part out', () => {
    expect(releaseLeftText('en', { notDone: 9, waiting: 4 })).toBe('9 items are not finished and 4 wait for the product owner.');
    expect(releaseLeftText('en', { notDone: 1, waiting: 1 })).toBe('1 item is not finished and 1 waits for the product owner.');
    expect(releaseLeftText('en', { notDone: 2, waiting: 0 })).toBe('2 items are not finished.');
    expect(releaseLeftText('en', { notDone: 0, waiting: 1 })).toBe('1 item waits for the product owner.');
    expect(releaseLeftText('en', { notDone: 0, waiting: 0 })).toBeNull();
    expect(releaseLeftText('ar', { notDone: 9, waiting: 4 })).toBe('9 بنود لم تكتمل، و 4 بنود تنتظر مالك المنتج.');
    expect(releaseLeftText('ar', { notDone: 2, waiting: 1 })).toBe('بندان لم يكتملا، وبند واحد ينتظر مالك المنتج.');
    expect(releaseLeftText('ar', { notDone: 0, waiting: 2 })).toBe('بندان ينتظران مالك المنتج.');
  });

  it('names what may come over when the sprint before closes, in points only when every item has an estimate', () => {
    expect(comingOverText('en', { from: 4, items: 3, unit: 'points', amount: 9 })).toBe('3 unfinished items from Sprint 4, 9 points, may come over when it closes.');
    expect(comingOverText('en', { from: 4, items: 1, unit: 'items', amount: 1 })).toBe('1 unfinished item from Sprint 4 may come over when it closes.');
    expect(comingOverText('ar', { from: 4, items: 3, unit: 'points', amount: 9 })).toBe('قد تنتقل 3 بنود لم تكتمل من الدورة 4، بمجموع 9 نقاط، عند إغلاقها.');
    expect(comingOverText('ar', { from: 4, items: 2, unit: 'items', amount: 2 })).toBe('قد ينتقل بندان لم يكتملا من الدورة 4 عند إغلاقها.');
  });
});

describe('the board and the ceremonies', () => {
  it('warns at a full column and never refuses', () => {
    expect(both((l) => columnLimitText(l, 4, 3)!)).toEqual(['Over its limit: 4 of 3', 'فوق الحد: 4 من 3']);
    expect(both((l) => columnLimitText(l, 3, 3)!)).toEqual(['At its limit: 3 of 3', 'عند الحد: 3 من 3']);
    expect(columnLimitText('en', 2, null)).toBeNull();
    expect(both((l) => moveQuestion(l, l === 'ar' ? 'قيد المراجعة' : 'In review', 3))).toEqual(['In review already holds 3, its limit. Move it anyway?', 'يضم «قيد المراجعة» 3 بنود، وهو حدّه الأقصى. هل تنقله رغم ذلك؟']);
  });

  it('sums up the stand-up as "3 of 4 answers are in", naming nobody who has not answered', () => {
    expect(both((l) => standupSummaryText(l, { case: 'some_in', asked: 4, answered: 3, toCome: 1, stuck: 1 }))).toEqual([
      '3 of 4 answers are in. 1 answer is still to come. 1 item is stuck.',
      'وصلت 3 من أصل 4 إجابات. لم تصل بعد: إجابة واحدة. متعثّر: بند واحد.',
    ]);
    expect(both((l) => standupSummaryText(l, { case: 'all_in', asked: 4, answered: 4, toCome: 0, stuck: 1 }))).toEqual(['All 4 answers are in. 1 item is stuck.', 'وصلت الإجابات كلها: 4 إجابات. متعثّر: بند واحد.']);
    // Until an answer is in, nothing is said of what is stuck.
    expect(both((l) => standupSummaryText(l, { case: 'none_in', asked: 2, answered: 0, toCome: 2, stuck: 0 }))).toEqual(['No answer is in yet. 2 answers are still to come.', 'لم تصل بعد أي إجابة من أصل إجابتين.']);
    expect(both((l) => standupSummaryText(l, { case: 'none_in', asked: 4, answered: 0, toCome: 4, stuck: 0 }))).toEqual(['No answer is in yet. 4 answers are still to come.', 'لم تصل بعد أي إجابة من أصل 4 إجابات.']);
    expect(both((l) => standupSummaryText(l, { case: 'some_in', asked: 4, answered: 1, toCome: 3, stuck: 0 }))[0]).toBe('1 of 4 answers are in. 3 answers are still to come. Nothing is stuck.');
  });

  it('words the review with accepted and returned items, and the retrospective as counts', () => {
    expect(both((l) => reviewSentenceText(l, { number: 4, unit: 'points', done: 12, scope: 21, accepted: 2, returned: 1, case: 'answered' }))).toEqual([
      'Sprint 4: 12 of 21 points done; 2 items accepted, 1 item returned.',
      'الدورة 4: أُنجز 12 من 21 نقطة، وقُبل بندان، وأُعيد بند واحد.',
    ]);
    expect(plain(reviewSentenceText('en', { number: 4, unit: 'points', done: 12, scope: 21, accepted: 3, returned: 0, case: 'answered' }))).toBe('Sprint 4: 12 of 21 points done; 3 items accepted.');
    expect(both((l) => reviewSentenceText(l, { number: 4, unit: 'points', done: 12, scope: 21, accepted: 0, returned: 0, case: 'none_answered' }))).toEqual([
      'Sprint 4: 12 of 21 points done; the product owner has not answered yet.',
      'الدورة 4: أُنجز 12 من 21 نقطة، ولم يُجب مالك المنتج بعد.',
    ]);
    expect(both((l) => retroSentenceText(l, { helped: 2, held_back: 1, try: 1 }))).toEqual(['2 helped, 1 held us back, 1 to try.', 'ما ساعدنا:\u00a02، وما أعاقنا:\u00a01، وما سنجرّبه:\u00a01.']);
    expect(both((l) => waitingForAcceptanceText(l, 4))).toEqual(['4 items wait for your acceptance.', 'بانتظار قبولك: 4 بنود.']);
  });
});

describe('the Scrum moments', () => {
  it('give Today’s cards and their warnings with their options', () => {
    expect(both((l) => sprintCardText(l, { kind: 'plan_sprint', number: 5, on: '2027-03-14' }))).toEqual(['Plan Sprint 5, which starts on 14 March 2027.', 'خطّط للدورة 5، التي تبدأ في 14 مارس 2027.']);
    expect(both((l) => sprintCardText(l, { kind: 'review_and_retrospective', number: 4, on: '2027-03-11' }))).toEqual([
      'Sprint 4 ends on 11 March 2027: record its review and retrospective.',
      'تنتهي الدورة 4 في 11 مارس 2027: سجّل مراجعتها ووقفة التحسين.',
    ]);
    expect(both((l) => sprintCardText(l, { kind: 'close_sprint', number: 4 }))).toEqual(['Close Sprint 4.', 'أغلق الدورة 4.']);
    expect(both((l) => momentWarningText(l, { key: 'planning_unestimated', number: 5, on: '2027-03-14', unestimated: 1, options: ['estimate', 'plan_without'] }).text)).toEqual([
      'Sprint 5 starts on 14 March 2027 and 1 of the first items has no estimate.',
      'تبدأ الدورة 5 في 14 مارس 2027، وبند واحد من البنود الأولى بلا تقدير.',
    ]);
    expect(momentWarningText('en', { key: 'review_left', number: 4, on: '2027-03-11', left: 9, unit: 'points', options: ['move_now', 'at_close'] })).toEqual({ text: 'Sprint 4 ends on 11 March 2027 with 9 points left.', options: ['Move what will not land now', 'At the close'] });
    expect(both((l) => momentWarningText(l, { key: 'close_overdue', number: 4, on: '2027-03-11', options: ['close'] }).text)).toEqual(['Sprint 4 ended on 11 March 2027 and is not closed.', 'انتهت الدورة 4 في 11 مارس 2027 ولم تُغلَق بعد.']);
    expect(plain(momentWarningText('en', { key: 'release_left', release: 'Release 1', on: '2027-04-08', left: 36, unit: 'points', options: ['deliver_sheet'] }).text)).toBe('Release 1 is planned for 8 April 2027 and 36 points are not done.');
    expect(both((l) => comingUpText(l, { kind: 'review', number: 4, on: '2027-03-11' }))).toEqual(['Sprint 4 review · 11 Mar 2027', 'مراجعة الدورة 4 · 11 مارس 2027']);
  });
});

describe('rings, "Since you last looked" and readiness', () => {
  it('give the reasons of the new ring checks', () => {
    expect(plain(agileCheckReason('en', { key: 'items_without_criteria', state: 'attention', count: 1, items: [{ name: 'Pay on pick-up or online' }] })!.line)).toBe('1 item in the sprint with no acceptance criteria: Pay on pick-up or online.');
    expect(plain(agileCheckReason('ar', { key: 'items_without_criteria', state: 'attention', count: 1, items: [{ name: 'Pay on pick-up or online' }] })!.heading)).toBe('بنود في الدورة بلا معايير قبول: بند واحد');
    expect(plain(agileCheckReason('en', { key: 'releases_after_due', state: 'late', count: 1, items: [{ name: 'Release 1', likely: '2027-07-15', due: '2027-04-29', source: 'Clause 3.2' }] })!.items[0]!)).toBe('Release 1, likely 15 July 2027 at the pace so far, due 29 April 2027 (Clause 3.2)');
    expect(plain(agileCheckReason('en', { key: 'sprints_unrecorded', state: 'attention', count: 1, items: [{ name: '', number: 3, lacks: ['retrospective'] }] })!.items[0]!)).toBe('Sprint 3: no retrospective');
    expect(agileCheckReason('en', { key: 'columns_over_limit', state: 'fine', count: 0, items: [] })).toBeNull();
  });

  it('word each new kind of line, with no person as its subject', () => {
    expect(both((l) => agileSinceLineText(l, { kind: 'sprint_started', number: 4, goal: 'Pharmacists approve refills in the app.' }))).toEqual([
      'Sprint 4 started. Goal: Pharmacists approve refills in the app.',
      'بدأت الدورة 4. الهدف: Pharmacists approve refills in the app.',
    ]);
    expect(both((l) => agileSinceLineText(l, { kind: 'item_answered', item: 'Pay on pick-up or online', outcome: 'returned', reason: 'The card payment step is missing.' }))).toEqual([
      'Returned: Pay on pick-up or online. The card payment step is missing.',
      'أُعيد: «Pay on pick-up or online». The card payment step is missing.',
    ]);
    expect(both((l) => agileSinceLineText(l, { kind: 'client_reordered', count: 2 }))).toEqual(['2 shared items were reordered.', 'أُعيد ترتيب بندين مشارَكين.']);
    expect(both((l) => agileSinceLineText(l, { kind: 'rule_changed', on: '2027-03-10', version: 2 }))).toEqual(['How the status is set changed on 10 March 2027: version 2 of the rule.', 'تغيّرت طريقة تحديد الحالة في 10 مارس 2027: النسخة 2 من القاعدة.']);
    expect(plain(agileSinceLineText('en', { kind: 'newly_shared', what: 'release', name: 'Release 1' }))).toBe('Shared with you: Release 1 and the items in it.');
  });

  it('give the four readiness keys their reasons', () => {
    expect(both((l) => agileReadinessReasonText(l, { reason: 'release_unestimated', count: 2, release: 'Release 1' }))).toEqual(['2 items in Release 1 have no estimate.', 'بلا تقدير في «Release 1»: بندان.']);
    expect(both((l) => agileReadinessReasonText(l, { reason: 'product_owner_missing', count: null, release: null }))).toEqual(['No product owner is named yet.', 'لم يُسمَّ مالك المنتج بعد.']);
    expect(both((l) => agileReadinessReasonText(l, { reason: 'sprints_unreviewed', count: 1, release: null }))).toEqual(['1 closed sprint has no review or retrospective.', 'دورات مغلقة بلا مراجعة أو وقفة تحسين: دورة واحدة.']);
  });
});

describe('the agile charts as lists, their text equivalents in reading order (section 12)', () => {
  const unbidi = (s: string) => s.replace(/[⁦-⁩]/g, '');

  it('lists Sprint 4’s burndown day by day, then today', () => {
    const left = [
      { day: '2027-02-28', left: 19 },
      { day: '2027-03-01', left: 19 },
      { day: '2027-03-09', left: 9 },
    ];
    expect(burndownListRows('en', { unit: 'points', left, now: 9 }, '2027-03-10')).toEqual([
      '28 February 2027: 19 points left',
      '1 March 2027: 19 points left',
      '9 March 2027: 9 points left',
      '10 March 2027: 9 points left',
    ]);
    expect(burndownListRows('en', { unit: 'items', left: left.slice(0, 1), now: null }, '2027-03-10')).toEqual(['28 February 2027: 19 items left']);
    expect(burndownListRows('ar', { unit: 'points', left: left.slice(0, 1), now: null }, '2027-03-10').map(unbidi)[0]).toContain('19');
  });

  it('lists each closed sprint’s planned and done', () => {
    const sprints = [
      { number: 1, planned: 16, done: 13 },
      { number: 2, planned: 18, done: 18 },
      { number: 3, planned: null, done: 17 },
    ];
    expect(velocityListRows('en', { unit: 'points', sprints })).toEqual(['Sprint 1: 16 planned, 13 points done', 'Sprint 2: 18 planned, 18 points done', 'Sprint 3: 17 points done']);
    expect(velocityListRows('ar', { unit: 'points', sprints }).map(unbidi)[0]).toContain('الدورة 1');
  });

  it('names a release by its own name, or "Release {n}" in the reader’s language', () => {
    expect(releaseNameOf('en', { name: '', number: 1 })).toBe('Release 1');
    expect(releaseNameOf('en', { name: 'Pick-up', number: 1 })).toBe('Pick-up');
    expect(unbidi(releaseNameOf('ar', { name: '', number: 2 }))).toBe('الإصدار 2');
  });
});

describe('the answers the Board, Epics and Releases views give first (sections 6.2, 8.4 and 9.3)', () => {
  const both = <T,>(f: (l: 'en' | 'ar') => T) => [f('en'), f('ar')].map((x) => (typeof x === 'string' ? x.replace(/[\u2068\u2069]/g, '') : x));

  it('says how much of the sprint the board holds done, a column over its limit and what is stuck', () => {
    expect(both((l) => boardSentenceText(l, { total: 9, done: 4, stuck: 1, over: null }))).toEqual(['4 of 9 items are done. 1 item is stuck.', 'أُنجز 4 من أصل 9 بنود. متعثّر: بند واحد.']);
    expect(both((l) => boardSentenceText(l, { total: 9, done: 4, stuck: 0, over: { column: l === 'en' ? 'In review' : 'قيد المراجعة', count: 4, limit: 3 } }))).toEqual([
      '4 of 9 items are done. In review is over its limit: 4 of 3.',
      'أُنجز 4 من أصل 9 بنود. قيد المراجعة فوق الحد: 4 من 3.',
    ]);
    expect(boardSentenceText('en', { total: 0, done: 0, stuck: 0, over: null })).toBe('No item in this sprint yet.');
  });

  it('adds to continuous flow’s answer only a column over its limit and what is stuck, or nothing', () => {
    expect(boardSentenceText('en', { total: 8, done: 1, stuck: 0, over: null }, true)).toBe('');
    expect(both((l) => boardSentenceText(l, { total: 8, done: 1, stuck: 1, over: { column: l === 'en' ? 'In progress' : 'قيد التنفيذ', count: 4, limit: 3 } }, true))).toEqual([
      'In progress is over its limit: 4 of 3. 1 item is stuck.',
      'قيد التنفيذ فوق الحد: 4 من 3. متعثّر: بند واحد.',
    ]);
  });

  it('counts the epics done', () => {
    expect(both((l) => epicsSentenceText(l, { total: 3, done: 1 }))).toEqual(['1 of 3 epics are done.', 'أُنجز 1 من أصل 3 محاور.']);
    expect(epicsSentenceText('ar', { total: 2, done: 0 })).toBe('أُنجز 0 من أصل محورين.');
  });

  it('gives every release’s likely date in one sentence, the first against its due date', () => {
    const r = [
      { name: 'Release 1', case: 'forecast' as const, likely: '2027-04-22', due: '2027-04-29' },
      { name: 'Release 2', case: 'forecast' as const, likely: '2027-06-03', due: '2027-07-01' },
    ];
    expect(releasesSentenceText('en', r)).toBe('At the pace so far, Release 1 is likely done by 22 Apr, before its due date; Release 2 by 3 Jun.');
    expect(both((l) => releasesSentenceText(l, [{ ...r[0]!, name: l === 'en' ? 'Release 1' : 'الإصدار 1' }, { ...r[1]!, name: l === 'en' ? 'Release 2' : 'الإصدار 2', likely: '2027-07-15' }]))).toEqual([
      'At the pace so far, Release 1 is likely done by 22 Apr, before its due date; Release 2 by 15 Jul, after its due date.',
      'بالوتيرة الحالية، يُتوقَّع إنجاز «الإصدار 1» بحلول 22 أبريل، قبل موعده؛ و«الإصدار 2» بحلول 15 يوليو، بعد موعده.',
    ]);
    expect(releasesSentenceText('en', [{ ...r[0]!, case: 'too_early', likely: null }])).toBe('Too early to forecast: done per sprint is measured once three sprints have closed.');
    expect(releasesSentenceText('en', [{ ...r[0]!, case: 'delivered' }])).toBe('Every release is delivered.');
  });
});
