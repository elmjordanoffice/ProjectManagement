import { describe, expect, it } from 'vitest';
import { ar, en, FSI, PDI } from '@almodeer/i18n';
import { colors } from '@almodeer/tokens';
import { roleColour } from './colour';
import {
  chainItemName,
  clock,
  lifecycleTitle,
  milestoneExpected,
  milestoneName,
  milestoneRow,
  milestoneSummary,
  milestoneTrackEmpty,
  personWords,
  riskCellName,
  riskStep,
  riskSummary,
  stackWindow,
  stageWords,
  thumbnailName,
  timeBlockName,
  todayRingWords,
  weekday,
  workBarWords,
} from './names';

const EN = { m: en, locale: 'en' as const };
const AR = { m: ar, locale: 'ar' as const };
const plain = (s: string) => s.replaceAll(FSI, '').replaceAll(PDI, '');

describe('the Today ring’s words', () => {
  it('states how many are handled, in both languages', () => {
    expect(todayRingWords(EN, 3, 7)).toEqual({ value: '3 of 7', name: '3 of 7 handled today' });
    expect(todayRingWords(AR, 3, 7)).toEqual({ value: '3 من 7', name: 'أُنجز اليوم 3 من 7' });
  });
});

describe('the work bar’s words', () => {
  const demo = { done: 4, moving: 0, late: 6, atRisk: 2, later: 16 };

  it('reads the demo as the design system words it', () => {
    const words = workBarWords(EN, demo);
    expect(words.summary).toBe('Done 4, moving 0, stuck 8: 6 late and 2 at risk. 16 start later.');
    expect([words.done, words.moving, words.stuck, words.stuckDetail, words.later]).toEqual(['Done 4', 'Moving 0', 'Stuck 8', '6 late, 2 at risk', '16 start later']);
    expect(workBarWords(AR, demo).summary).toBe('أُنجز 4، ويتقدّم 0، و8 فات موعدها أو في خطر: فات موعد 6، و2 في خطر. و16 تبدأ لاحقًا.');
    expect(workBarWords(AR, demo).stuck).toBe('فات موعدها أو في خطر: 8');
  });

  it('leaves out what starts later when nothing does, and picks the plural for one', () => {
    expect(workBarWords(EN, { ...demo, later: 0 }).later).toBeNull();
    expect(workBarWords(EN, { ...demo, later: 0 }).summary.endsWith('at risk.')).toBe(true);
    expect(workBarWords(EN, { ...demo, later: 1 }).later).toBe('1 starts later');
    expect(workBarWords(AR, { ...demo, later: 2 }).later).toBe('اثنان يبدآن لاحقًا');
  });
});

describe('milestone names', () => {
  it('say whether a milestone is done, next, upcoming or late', () => {
    expect(milestoneName(EN, { name: 'Go-live', date: '22 Aug 2027', state: 'upcoming', late: false })).toBe('Go-live: planned for 22 Aug 2027');
    expect(milestoneName(EN, { name: 'Design', date: '1 Mar 2027', state: 'now', late: true })).toBe('Design: late, planned for 1 Mar 2027');
    expect(milestoneName(EN, { name: 'Kickoff', date: '10 Jan 2027', state: 'done', late: true })).toBe('Kickoff: done, 10 Jan 2027');
    expect(plain(milestoneName(AR, { name: 'Go-live', date: '22 أغسطس 2027', state: 'now', late: false }))).toBe('«Go-live»: التالي، مخطط له في 22 أغسطس 2027');
  });

  it('say what an expected date rests on, on a track’s row and read out', () => {
    const goLive = { done: false, date: '2027-09-26', due: '2027-08-31', restToPlan: '2027-09-26', atPace: '2027-12-08' };
    const flat = (s: string) => plain(s).replaceAll('\u00A0', ' ');
    expect(flat(milestoneRow(EN, goLive))).toBe('Expected 26 Sep if the rest goes to plan, or 8 Dec at the pace so far · due 31 Aug');
    expect(flat(milestoneRow(AR, goLive))).toBe('متوقَّع 26 سبتمبر إذا سار باقي العمل وفق الخطة، أو 8 ديسمبر بالوتيرة الحالية · الاستحقاق 31 أغسطس');
    // Both dates of the contract while neither is settled.
    expect(flat(milestoneRow(EN, { ...goLive, due: '2027-06-15', other: { date: '2027-06-22' }, restToPlan: '2027-07-11', atPace: null }))).toBe(
      'Expected 11 Jul if the rest goes to plan · due 15 Jun or 22 Jun; the contract gives two dates',
    );
    expect(flat(milestoneRow(EN, { ...goLive, restToPlan: null, atPace: null }))).toBe('Due 31 Aug');
    expect(flat(milestoneRow(EN, { done: true, date: '2027-02-04' }))).toBe('Done 4 Feb');
    expect(milestoneRow(EN, { done: true, date: null })).toBe('Done');
    expect(milestoneName(EN, { name: 'Go-live', date: milestoneExpected(EN, goLive, 'medium')!, state: 'upcoming', late: false }, 'expected')).toBe(
      'Go-live: expected on 26 Sep 2027 if the rest goes to plan, or 8 Dec 2027 at the pace so far',
    );
    expect(milestoneSummary(EN, 1, 8, { name: 'Design', date: milestoneExpected(EN, { ...goLive, atPace: null }, 'medium')! }, 'expected')).toBe('1 of 8 milestones done. Next: Design, expected on 26 Sep 2027 if the rest goes to plan.');
  });

  it('isolates an English name in an Arabic sentence', () => {
    expect(milestoneName(AR, { name: 'Go-live', date: 'x', state: 'upcoming', late: false })).toContain(`«${FSI}Go-live${PDI}»`);
  });

  it('counts the milestones done, with the next one when there is one', () => {
    expect(milestoneSummary(EN, 1, 4, { name: 'Design', date: '1 Mar 2027' })).toBe('1 of 4 milestones done. Next: Design, planned for 1 Mar 2027.');
    expect(milestoneSummary(EN, 1, 1)).toBe('1 of 1 milestone done.');
    expect(milestoneSummary(AR, 2, 11)).toBe('المعالم المنجزة: 2 من 11.');
  });

  it('asks only those who can add a milestone to add one', () => {
    expect(milestoneTrackEmpty(EN, true)).toBe('Add a milestone to see the timeline.');
    expect(milestoneTrackEmpty(EN, false)).toBe('No milestones yet.');
    expect(milestoneTrackEmpty(AR, false)).toBe('لا معالم بعد.');
  });
});

describe('people', () => {
  it('give their planned week, and a word when it is full or over', () => {
    expect(personWords(EN, { name: 'Layla Haddad', assigned: 3, capacity: 5 })).toEqual({ load: '3 days · 5 free', word: null, name: 'Layla Haddad: 3 days · 5 free' });
    expect(personWords(EN, { name: 'Sami Odeh', assigned: 5, capacity: 5 }).word).toBe('Full');
    expect(personWords(EN, { name: 'Sami Odeh', assigned: 7, capacity: 5 }).name).toBe('Sami Odeh · Over capacity: 7 days · 5 free');
    expect(personWords(AR, { name: 'Sami Odeh', assigned: 7, capacity: 5 }).word).toBe('فوق الطاقة');
  });

  it('add why the person needs the reader, and work without a known week', () => {
    expect(personWords(EN, { name: 'Huda', reason: 'Waits on your answer' }).name).toBe('Huda · Waits on your answer');
    // The words under the avatar come first, in their order, so the name read out holds what is on screen.
    expect(personWords(EN, { name: 'Sami Odeh', assigned: 7, capacity: 5, reason: 'Waits on you' }).name).toBe('Sami Odeh · Over capacity · Waits on you: 7 days · 5 free');
    expect(personWords(EN, { name: 'Huda', assigned: 0, capacity: 5 }).load).toBe('No work this week');
  });
});

describe('chains, stages, risks, documents and time', () => {
  it('names a chain item with its owner and date, and says when it is late', () => {
    expect(chainItemName(EN, { name: 'Data migration', owner: 'Rami Aoun', date: '10 Mar', late: true })).toBe('Data migration, Rami Aoun, 10 Mar: late');
    expect(chainItemName(EN, { name: 'Data migration', owner: 'Rami Aoun' })).toBe('Data migration, Rami Aoun');
  });

  it('titles the lifecycle track with the stage and the next one', () => {
    const names = ['Starting up', 'Planning', 'Delivering', 'Closing'];
    expect(lifecycleTitle(EN, 1, names)).toBe('Stage 2 of 4, with Delivering next.');
    expect(lifecycleTitle(EN, 3, names)).toBe('Stage 4 of 4, the last.');
    expect(lifecycleTitle(AR, 0, ['الانطلاق', 'التخطيط', 'التسليم', 'الإغلاق'])).toBe('المرحلة 1 من 4، وتليها مرحلة التخطيط.');
    expect(stageWords(EN, { name: 'Planning', state: 'current', readiness: '3 of 5 ready' })).toBe('Planning: Now, 3 of 5 ready');
    expect(stageWords(EN, { name: 'Closing', state: 'ahead' })).toBe('Closing: Ahead');
  });

  it('names a risk cell with its count and the word that needs attention, with Arabic plurals', () => {
    expect(riskStep(EN, 2, 3)).toBe('Medium');
    expect(riskStep(EN, 4, 5)).toBe('4');
    expect(riskCellName(EN, { likelihood: 'High', impact: 'High', count: 2, attention: 'overdue' })).toBe('Likelihood High, impact High: 2 risks · Overdue');
    expect(riskCellName(AR, { likelihood: 'مرتفع', impact: 'مرتفع', count: 2, attention: null })).toBe('الاحتمال مرتفع، الأثر مرتفع: خطران');
    expect(riskCellName(AR, { likelihood: '1', impact: '1', count: 11, attention: 'incomplete' })).toBe('الاحتمال 1، الأثر 1: 11 خطرًا · غير مكتمل');
    expect(riskSummary(EN, 0)).toBe('No risks in the register yet.');
    expect(riskSummary(AR, 3)).toBe('3 مخاطر على الخريطة.');
  });

  it('names a document tile with its kind and state', () => {
    expect(thumbnailName(EN, { title: 'Contract', kind: 'Contract', state: 'Read' })).toBe('Contract, Contract, Read');
    expect(thumbnailName(EN, { title: 'Minutes', kind: 'Other' })).toBe('Minutes, Other');
  });

  it('names a time block by its time, or as the whole day', () => {
    expect(clock('en', 570)).toBe('09:30');
    expect(clock('ar', 570)).toBe('09:30');
    expect(timeBlockName(EN, { title: 'Design review', start: 600, end: 660 })).toBe('10:00–11:00, Design review');
    expect(timeBlockName(EN, { title: 'Go-live due' })).toBe('All day, Go-live due');
    expect(timeBlockName(AR, { title: 'مراجعة', start: 600 })).toBe('10:00، مراجعة');
    expect(weekday('en', '2027-03-08')).toBe('Mon');
    expect(weekday('ar', '2027-03-08')).toBe('الاثنين');
  });
});

describe('the action stack', () => {
  it('shows the first cards until it is opened', () => {
    expect(stackWindow([1, 2, 3, 4, 5], 3, false)).toEqual({ shown: [1, 2, 3], hidden: 2 });
    expect(stackWindow([1, 2, 3, 4, 5], 3, true)).toEqual({ shown: [1, 2, 3, 4, 5], hidden: 0 });
    expect(stackWindow([1], 3, false)).toEqual({ shown: [1], hidden: 0 });
    expect(stackWindow([], 3, false)).toEqual({ shown: [], hidden: 0 });
  });
});

describe('mark colours', () => {
  it('maps each role to the theme’s colour, and keeps orange out of data', () => {
    const light = colors('light');
    expect(roleColour(light, 'ink')).toBe(light.ink);
    expect(roleColour(colors('dark'), 'fill')).toBe(colors('dark').fill);
    for (const role of ['ink', 'inkMuted', 'fill', 'line', 'link', 'red', 'amber'] as const) expect(roleColour(light, role)).not.toBe(light.deputy);
  });
});
