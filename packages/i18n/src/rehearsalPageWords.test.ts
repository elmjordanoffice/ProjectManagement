import { describe, expect, it } from 'vitest';
import { agreeLetter, rehearsalPageWords, sponsorLetter } from './rehearsalPageWords';
import { slipText, type SlipBit } from './slipWords';

const TODAY = '2027-03-10';
const en = rehearsalPageWords('en', TODAY);
const ar = rehearsalPageWords('ar', TODAY);
const bare = (said: string | readonly SlipBit[]) => (typeof said === 'string' ? said : slipText(said)).replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');
const both = (say: (w: typeof en) => string | readonly SlipBit[]) => [bare(say(en)), bare(say(ar))];

const design = { key: 'no_room_before_date', facts: { task: 'Solution design accepted', date: '2027-03-07', finish: '2027-04-04', side: 'after', workingDays: 20 } } as const;
const approval = { key: 'dependency_soon', facts: { number: 'D1', title: 'The client’s written approval of the hosting company.', date: '2027-03-15' } } as const;

describe('when a way to fail bites', () => {
  it('is now for a date that has passed, and in so many days for one ahead', () => {
    expect(both((w) => w.whenOf(design))).toEqual(['Now. Solution design accepted was due on 7 March and lands on 4 April, 28 days late, if the rest goes to plan.', 'الآن، فقد كان موعد «Solution design accepted» 7 مارس، وأقرب موعد لإنجازه 4 أبريل، متأخر 28 يومًا إن سار الباقي حسب الخطة.']);
    expect(both((w) => w.whenOf({ ...design, facts: { ...design.facts, date: '2027-04-30', finish: '2027-05-30' } }))[0]).toBe('Solution design accepted is due on 30 April and lands on 30 May, 30 days late, if the rest goes to plan.');
    expect(both((w) => w.whenOf(approval))).toEqual(['In 5 days. Dependency D1 is needed by 15 March.', 'بعد 5 أيام، فالاعتمادية D1 مطلوبة بحلول 15 مارس.']);
    expect(both((w) => w.wholeWhen(approval).before)).toEqual(['In 5 days. Needed by 15 March: The client’s written approval of the hosting company', 'بعد 5 أيام. مطلوب بحلول 15 مارس: The client’s written approval of the hosting company']);
    expect(both((w) => w.whenOf({ ...approval, facts: { ...approval.facts, date: '2027-01-25' } }))[0]).toBe('Now. Dependency D1 was needed by 25 January.');
    expect(['2027-03-10', '2027-03-11', '2027-03-12'].map((date) => bare(ar.whenOf({ ...approval, facts: { ...approval.facts, date } })).split('،')[0])).toEqual(['اليوم', 'غدًا', 'بعد يومين']);
  });

  it('leaves the work out where the name over it has said which', () => {
    expect(both((w) => w.whenOf(design, true))).toEqual(['Now. It was due on 7 March and lands on 4 April, 28 days late, if the rest goes to plan.', 'الآن، فقد كان الموعد 7 مارس، وأقرب موعد لإنجازه 4 أبريل، متأخر 28 يومًا إن سار الباقي حسب الخطة.']);
    expect(both((w) => w.whenOf({ ...design, facts: { ...design.facts, date: '2027-04-30', finish: '2027-05-30' } }, true))).toEqual(['Due on 30 April. It lands on 30 May, 30 days late, if the rest goes to plan.', 'الموعد 30 أبريل، وأقرب موعد لإنجازه 30 مايو، متأخر 30 يومًا إن سار الباقي حسب الخطة.']);
    expect(bare(en.wholeWhen(approval, true).before)).toBe('In 5 days. Dependency D1 is needed by 15 March');
  });

  it('has how late it lands stand out, and says nothing of the kind of what keeps its date', () => {
    const said = en.whenOf({ ...design, facts: { ...design.facts, date: '2027-04-30', finish: '2027-05-30' } }, true);
    expect(said.filter((bit) => bit.late)).toEqual([{ words: '30 days late', strong: true, late: true }]);
    expect(bare(en.whenOf({ ...design, facts: { ...design.facts, date: '2027-04-30', finish: '2027-04-28', side: 'before' } }, true))).toBe('Due on 30 April. It lands on 28 April if the rest goes to plan.');
    expect(both((w) => w.whenOf({ key: 'forecast_after_date', facts: { task: 'Go-live', date: '2027-08-31', likely: '2027-12-08' } }))).toEqual(['8 December at the pace so far, 99 days late. The contract says 31 August.', '8 ديسمبر بالوتيرة الحالية، متأخر 99 يومًا، والموعد في العقد 31 أغسطس.']);
  });

  it('says both dates of what the contract gives two, and how late against each', () => {
    const release = { ...design, facts: { task: 'Release', date: '2027-06-15', altDate: '2027-06-22', finish: '2027-07-11', side: 'after' as const } };
    expect(both((w) => w.whenOf(release, true))).toEqual(['Due on 15 or 22 June. It lands on 11 July, 19 or 26 days late, if the rest goes to plan.', 'الموعد 15 أو 22 يونيو، وأقرب موعد لإنجازه 11 يوليو، متأخر 19 أو 26 يومًا إن سار الباقي حسب الخطة.']);
  });

  it('gives both of two dates, the month once where they share it', () => {
    const two = (date: string, altDate: string) => ({ key: 'two_dates', facts: { task: 'Release', date, altDate } });
    expect(both((w) => w.whenOf(two('2027-06-15', '2027-06-22')))).toEqual(['15 or 22 June. The contract holds both.', '15 أو 22 يونيو، والموعدان كلاهما في العقد.']);
    expect(bare(en.whenOf(two('2027-06-22', '2027-05-30')))).toBe('30 May or 22 June. The contract holds both.');
  });

  it('says so where there is no date', () => {
    expect(both((w) => w.whenOf({ key: 'holidays_missing', facts: {} }))).toEqual(['No date. The Schedule holds no holidays.', 'بلا موعد، فالجدول الزمني لا يتضمن أي عطلة.']);
    expect(bare(en.whenOf({ key: 'assumption_under_critical_task', facts: { number: 'A2' } }))).toBe('No date. Assumption A2 is still open.');
    expect(bare(en.whenOf({ key: 'party_task_on_critical_path', facts: { workingDays: 3 } }))).toBe('3 working days from holding go-live.');
    // What decides the end has one name on every page; Almodeer's own sentence for the sign keeps the word behind it.
    expect(bare(en.whenOf({ key: 'party_task_on_critical_path', facts: {} }))).toBe('Holds go-live.');
  });

  it('names the clause its date stands on where it stands open', () => {
    expect(en.wholeWhen({ ...design, facts: { ...design.facts, source: 'Annex B, M2' } })).toMatchObject({ source: 'Annex B, M2', after: '.' });
    const { before, source, after } = en.wholeWhen({ key: 'holidays_missing', facts: { source: 'Clause 1.3' } });
    expect(`${slipText(before)} (${source})${after}`).toBe('No date. The contract leaves public holidays out of its working days (Clause 1.3) and the Schedule holds none.');
    expect(both((w) => w.wholeWhen({ key: 'penalty_on_tight_date', facts: { task: 'Go-live', date: '2027-08-31', penalty: 'Clause 9.1' } }).before)).toEqual(['Go-live is due on 31 August. A delay penalty applies', 'موعد «Go-live» 31 أغسطس. وعليه غرامة تأخير']);
    expect(en.wholeWhen({ key: 'holidays_missing', facts: {} })).toEqual({ before: [{ words: 'No date. The Schedule holds no holidays' }], source: null, after: '.' });
  });

  it('says of an assumption that nobody has checked it, since its title alone reads as good news', () => {
    expect(both((w) => w.nameOf({ key: 'assumption_under_critical_task', facts: { title: 'The test environments are ready.' } }))).toEqual(['Not checked: The test environments are ready', 'لم يُتحقَّق منه بعد: The test environments are ready']);
  });

  it('never leaves a gap, whatever sign it is', () => {
    for (const key of ['party_task_on_critical_path', 'no_room_before_date', 'penalty_on_tight_date', 'assumption_under_critical_task', 'dependency_soon', 'two_dates', 'holidays_missing', 'acceptance_without_silence_rule', 'one_person_many_critical', 'lesson_offered', 'outside_view', 'forecast_after_date'])
      for (const w of [en, ar]) {
        const facts = { task: 'Go-live', party: 'Qamar', date: '2027-08-31', altDate: '2027-09-05', finish: '2027-09-26', likely: '2027-12-08', number: 'A2', title: 'A title.', name: 'Yousef Karim', count: 4, after: 2, project: 'Another' };
        for (const said of [w.nameOf({ key, facts }), w.whenOf({ key, facts }), w.wholeWhen({ key, facts }).before]) expect(bare(said), key).toMatch(/^[^{}]+$/);
        expect(w.nameOf({ key, facts })).not.toMatch(/\.$/);
      }
  });
});

describe('what the room says of itself', () => {
  it('counts what is left to answer, and how far the work between the dates moves', () => {
    expect(both((w) => w.left(3, 'ways'))).toEqual(['3 to answer', '3 طرق بلا إجابة']);
    expect(bare(ar.left(2, 'signs'))).toBe('مؤشران بلا إجابة');
    expect(both((w) => w.betweenOf({ least: 35, most: 35 }))).toEqual(['The work between: 35 days late', 'العمل بينها: متأخر 35 يومًا']);
    expect(both((w) => w.betweenOf({ least: 9, most: 35 }))).toEqual(['The work between: 9 to 35 days late', 'العمل بينها: متأخر ما بين 9 و35 يومًا']);
    expect(both((w) => w.betweenOf({ least: 2, most: 5 }))).toEqual(['The work between: 2 to 5 days late', 'العمل بينها: متأخر ما بين 2 و5 أيام']);
    expect(both((w) => w.betweenOf({ least: -1, most: 2 }))).toEqual(['The work between: 0 to 2 days late', 'العمل بينها: متأخر يومين على الأكثر']);
    expect(both((w) => w.betweenOf({ least: 0, most: 1 }))).toEqual(['The work between: up to 1 day late', 'العمل بينها: متأخر يومًا واحدًا على الأكثر']);
    expect(bare(en.betweenOf({ least: -3, most: 0 }))).toBe('The work between: on time');
    expect(both((w) => w.keptOf(4, 1))).toEqual(['Kept 4 of the 5 ways written.', 'عدد الطرق المكتوبة 5، وأُبقي على 4 منها.']);
  });
});

describe('the letters it writes', () => {
  it('ask the party for dates in writing, with the days the plan has', () => {
    const { subject, body } = agreeLetter('en', 'Salma Rahman', { task: 'Client review of the design', party: 'Qamar Health Cluster', runs: ['2027-03-22', '2027-04-04'] });
    expect(subject).toBe('The dates of Client review of the design');
    expect(bare(body)).toContain('Hello Salma,\n\nClient review of the design is owed by Qamar Health Cluster, and later work waits for it.\n\nIf the rest goes to plan it runs from 22 March 2027 to 4 April 2027.');
    expect(bare(body)).toMatch(/Thank you,$/);
  });

  it('tell the sponsor the date, go-live on both bases, and what would bring it back', () => {
    const { subject, body } = sponsorLetter('en', TODAY, 'Omar Saleh', { task: 'Solution design accepted', due: '2027-03-07', lands: '2027-04-04', goLive: { plan: '2027-09-26', pace: '2027-12-08' }, back: { date: '2027-08-31', change: 'Start the build work that does not wait on the review' } });
    expect(subject).toBe('Solution design accepted is past its date');
    expect(bare(body)).toContain('Go-live is on 26 September 2027 if the rest goes to plan, and on 8 December 2027 at the pace so far.');
    expect(bare(body)).toContain('One change brings go-live back to 31 August 2027 if the rest goes to plan: Start the build work that does not wait on the review.');
    expect(sponsorLetter('ar', TODAY, null, { task: 'Go-live', due: '2027-08-31', lands: '2027-09-26', goLive: null, back: null }).body).toMatch(/^مرحبًا،/);
  });
});
