import { describe, expect, it } from 'vitest';
import { handWords } from './handWords';

const TODAY = '2027-03-10';
const en = handWords('en', TODAY);
const ar = handWords('ar', TODAY);
/** As it is read: without the marks that set a name apart, and with plain spaces. */
const plain = (words: string) => words.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ');

describe('what stands behind the thing in hand', () => {
  it('says when each is due, and how late one is whose day is past', () => {
    expect(en.byDay('2027-03-10')).toEqual({ words: 'Today', late: false });
    expect(plain(en.byDay('2027-03-15').words)).toBe('By 15 March');
    expect(en.byDay('2027-03-04')).toEqual({ words: '6 days late', late: true });
    expect(plain(ar.byDay('2027-03-15').words)).toBe('بحلول 15 مارس');
    // A decision is late in one form, and a task in another.
    expect([ar.byDay('2027-03-04').words, ar.byDay('2027-03-04', true).words]).toEqual(['متأخر 6 أيام', 'متأخرة 6 أيام']);
  });

  it('names the kind of record a line is about', () => {
    expect(en.kindOf('risk', 'R4')).toBe('Risk R4, to look at again');
    expect(ar.kindOf('risk', 'R4')).toBe('الخطر R4، للمراجعة من جديد');
    expect(en.kindOf('decision')).toBe('Decision');
    // One with no number yet is still what it is.
    expect([en.kindOf('risk', null), en.kindOf('issue'), ar.kindOf('risk', null), ar.kindOf('dependency')]).toEqual(['Risk, to look at again', 'Issue', 'الخطر، للمراجعة من جديد', 'الاعتمادية']);
  });
});

describe('what was done', () => {
  it('counts what stands before the last of it, and never all of it', () => {
    expect([1, 2, 11].map(en.doneMore)).toEqual(['and 1 more', 'and 2 more', 'and 11 more']);
    expect([1, 3].map(en.moreTasks)).toEqual(['and 1 more', 'and 3 more']);
    expect([1, 2, 3, 11].map(ar.moreTasks)).toEqual(['ومهمة أخرى', 'ومهمتان أخريان', 'و3 مهام أخرى', 'و11 مهمة أخرى']);
    expect([1, 2, 3, 11].map(ar.doneMore)).toEqual(['وآخر قبله', 'واثنان قبله', 'و3 قبله', 'و11 قبله']);
  });

  it('says a thing that was put off by its name', () => {
    expect(en.putOff({ of: 'questions', who: 'Salma Nasser' }, false)).toBe('Not this week: questions for Salma');
    expect(en.putOff({ of: 'questions', who: null }, false)).toBe('Not this week: questions for the client');
    expect(en.putOff({ of: 'unlinked' }, false)).toBe('Not this week: milestones with no work before them');
    expect(en.putOff({ of: 'unassigned' }, false)).toBe('Not this week: tasks with nobody on them');
    expect(en.putOff({ of: 'named', name: 'Your stand-up for today' }, true)).toBe('Not today: Your stand-up for today');
    expect(plain(ar.putOff({ of: 'questions', who: 'سلمى ناصر' }, false))).toBe('ليس هذا الأسبوع: أسئلة سلمى');
    // A Latin name would tear the sentence apart, so the client is «العميل».
    expect(ar.putOff({ of: 'questions', who: 'Salma Nasser' }, false)).toBe('ليس هذا الأسبوع: أسئلة العميل');
  });

  it('says why an ask can’t be taken back', () => {
    expect(en.haveAnswered(['Yousef Karim'])).toBe('Yousef has answered');
    expect(en.haveAnswered(['Yousef Karim', 'Dana Saleh'])).toBe('Yousef and Dana have answered');
  });
});

describe('the thing in hand', () => {
  it('puts the figure before the words, which never say it again', () => {
    expect(en.questionsFor(3, 'Salma Nasser')).toEqual({ figure: '3', words: 'questions\nfor Salma' });
    expect(en.questionsFor(1, 'Salma Nasser')).toEqual({ words: 'One question\nfor Salma' });
    expect(ar.questionsFor(2, null)).toEqual({ words: 'سؤالان\nإلى العميل' });
    expect(ar.planned(8)).toEqual({ figure: '8', words: 'مهام ما زالت\nمخططة قبل اليوم' });
    expect(en.planned(1)).toEqual({ figure: '1', words: 'task is still\nplanned before today' });
  });

  it('says how long there is for a decision, and names one without a day or whose day is past', () => {
    expect(en.toDecide('2027-03-15')).toEqual({ figure: '5', words: 'days left for\nyour decision' });
    expect(en.toDecide(TODAY)).toEqual({ words: 'A decision\nto make today' });
    expect(en.toDecide('2027-03-04')).toEqual({ words: 'A decision to make' });
    expect(en.toDecide(null)).toEqual({ words: 'A decision to make' });
    expect(ar.toDecide('2027-03-12')).toEqual({ words: 'يومان متبقيان\nلقرارك' });
  });

  it('names who can read a decision before it is made, or says that nobody else can', () => {
    expect(plain(en.readers(['Omar Saleh']))).toBe('Omar Saleh can read what you decide and why, and so can the project’s managers.');
    expect(plain(en.readers([]))).toBe('Only the project’s managers can read what you decide and why.');
    expect(plain(ar.readers([]))).toBe('لا يطّلع على القرار وسببه إلا إدارة المشروع.');
  });

  it('names the first two whose work gets new days, and counts the rest', () => {
    const all = ['Yousef Karim', 'Dana Saleh', 'Sami Odeh', 'Rami Aoun', 'Huda Ali'];
    expect(plain(en.newDays(all.slice(0, 1)))).toBe('New days for Yousef');
    // One more is never behind a count of one.
    expect(plain(en.newDays(all.slice(0, 3)))).toBe('New days for Yousef, Dana and Sami');
    expect(plain(en.newDays(all))).toBe('New days for Yousef, Dana and 3 others');
  });
});

describe('the day when nothing needs the reader', () => {
  it('opens once with the two days of a project that was just started, or the last of them', () => {
    expect([en.beganRuns('2027-03-01', '2027-08-30'), en.beganRuns(null, '2027-08-30'), en.beganRuns('2027-04-05', '2028-01-15')].map(plain)).toEqual(['Your project runs from 1 March to 30 August', 'Your project runs until 30 August', 'Your project runs from 5 April to 15 January 2028']);
    expect(plain(ar.beganRuns('2027-03-01', '2027-08-30'))).toBe('يمتد مشروعك من 1 مارس إلى 30 أغسطس');
    expect(plain(en.beganSaid('2027-03-01', '2027-08-30'))).toBe('From 1 March to 30 August, today on 10 March.');
    expect(plain(en.beganSaid('2027-03-01', '2027-08-30', [{ name: 'Design drawings', on: '2027-04-21' }]))).toBe('From 1 March to 30 August, today on 10 March: Design drawings, 21 April.');
    expect([plain(en.beganOpen(1)), plain(ar.beganOpen(2))]).toEqual(['1 date in the contract is still open', 'موعدان في العقد ما زالا معلّقين']);
  });

  it('counts the days to the contract’s next date, and gives both where the contract does', () => {
    expect(en.calmUntil('2027-03-15')).toEqual({ figure: '5', words: 'days to the next date in the contract' });
    expect([en.calmContract('31 Aug'), ar.calmContract('31 أغسطس')]).toEqual(['31 Aug, contract', '31 أغسطس، العقد']);
    expect(en.calmUntil(TODAY)).toEqual({ words: 'The next date in the contract is today' });
    expect(ar.calmUntil('2027-03-11')).toEqual({ words: 'يوم واحد حتى الموعد التالي في العقد' });
    // A date first agreed is no date of the contract, and isn't said to be one.
    expect([en.calmUntil('2027-03-15', 'next'), en.calmUntil(TODAY, 'next')]).toEqual([{ figure: '5', words: 'days to the next date' }, { words: 'The next date is today' }]);
    expect(plain(en.nextOn({ on: '2027-06-15', or: '2027-06-22' }).words)).toBe('days left, 15 or 22 June');
    expect(plain(en.nextOn({ on: TODAY }).words)).toBe('It is today, 10 March');
  });

  it('says a day of the reader’s own as theirs where they can’t read that it is the contract’s', () => {
    expect([en.calmUntil('2027-05-13', 'yours'), en.calmUntil(TODAY, 'yours')]).toEqual([{ figure: '64', words: 'days to your next date' }, { words: 'Your next date is today' }]);
    expect([ar.calmUntil('2027-05-13', 'yours'), ar.calmUntil('2027-03-12', 'yours'), ar.calmUntil(TODAY, 'yours')]).toEqual([{ figure: '64', words: 'يومًا حتى موعدك التالي' }, { words: 'يومان حتى موعدك التالي' }, { words: 'موعدك التالي اليوم' }]);
  });

  it('counts to the contract’s own day where that is a day off, and says the working day before it', () => {
    const due = { on: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } };
    expect({ ...en.nextOn(due), words: plain(en.nextOn(due).words) }).toEqual({ figure: '66', words: 'days left, 15 May (a Saturday, so by 13 May)' });
    expect(plain(ar.nextOn(due).words)).toContain('15 مايو (يوم السبت، أي بحلول 13 مايو)');
  });
});

describe('what is past its day', () => {
  it('says of an entry how it ended, or when it is looked at again', () => {
    expect(plain(en.ended('resolved', 'The test server restarts'))).toBe('Resolved: The test server restarts');
    expect(plain(en.goesOn('risk', '2027-03-17', 'Sign-in is late'))).toBe('Still likely, next look 17 March: Sign-in is late');
    expect(plain(ar.goesOn('dependency', '2027-03-17', 'حسابات الاختبار'))).toBe('مطلوبة بحلول 17 مارس: حسابات الاختبار');
  });

  it('says whom a change request came from, or only when it came', () => {
    expect(plain(en.cameFrom('Noura Saleh', '2027-03-05'))).toBe('From Noura Saleh, on 5 March');
    expect(plain(en.cameFrom(null, '2027-03-05'))).toBe('Received on 5 March');
    expect(plain(ar.cameFrom(null, '2027-03-05'))).toBe('ورد في 5 مارس');
  });

  it('names the day in the button that sets it', () => {
    expect(plain(en.setTo('2027-03-24'))).toBe('Set it to 24 March');
    expect(plain(ar.setTo('2027-03-24'))).toBe('تحديد 24 مارس');
  });

  it('says what was written down for a delivery, and of its payment request only where one was drafted', () => {
    expect(plain(en.answeredFor('counted', 'The design', false))).not.toContain('payment');
    expect(plain(en.answeredFor('counted', 'The design', true))).toBe(`${plain(en.answeredFor('counted', 'The design', false))}. Its payment request is drafted.`);
    expect(plain(ar.answeredFor('defects', 'التصميم', false))).toContain('التصميم');
  });
});
