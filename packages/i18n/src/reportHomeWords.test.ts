import { describe, expect, it } from 'vitest';
import { aheadSaid, asksTitle, givenSaid, noStatusSaid, seenSaid, type ChangeAhead } from './reportHomeWords';

const EN = { locale: 'en', today: '2027-03-10' } as const;
const AR = { locale: 'ar', today: '2027-03-10' } as const;
const plain = (words: string | null) => words?.replaceAll('\u00a0', ' ').replace(/[\u2066-\u2069]/g, '') ?? null;
const money = { money: { currency: 'SAR', digits: 2 } };
const worse: ChangeAhead = { worse: { on: '2027-03-24', status: 'off_track', reasons: [{ key: 'likely_after_contract', likely: '2027-12-08', contract: '2027-08-31', back: null } as never] }, better: null };

describe('the line under what the sponsor sees', () => {
  const omar = { sponsor: 'Omar Saleh', status: 'at_risk', since: '2027-03-08' } as const;

  it('says since when, and the status only where the page’s own line leaves it out', () => {
    expect(plain(seenSaid(EN, omar, { names: false }))).toBe('Omar Saleh has seen this since 8 March.');
    expect(plain(seenSaid(EN, { ...omar, status: 'on_track' }, { names: true }))).toBe('Omar Saleh has seen On track since 8 March.');
    expect(plain(seenSaid(AR, omar, { names: false }))).toBe('هكذا تظهر الحالة لـOmar Saleh منذ 8 مارس.');
    expect(plain(seenSaid(AR, { ...omar, status: 'on_track' }, { names: true }))).toBe('الحالة التي تظهر لـOmar Saleh منذ 8 مارس: «في المسار الصحيح».');
  });

  it('says what is coming, on its day, and what would keep it away', () => {
    expect(plain(aheadSaid(EN, worse, money))).toBe('Off track from 24 March, unless the likely finish comes back to 31 August or earlier.');
    expect(plain(aheadSaid(AR, worse, money))).toBe('اعتبارًا من 24 مارس تصبح الحالة «خارج المسار» ما لم يَعُدْ موعد الانتهاء المتوقَّع إلى 31 أغسطس أو قبله.');
  });

  it('says a change for the better plainly, and nothing while none is coming', () => {
    expect(plain(aheadSaid(EN, { worse: null, better: { on: '2027-03-17', status: 'on_track' } }, money))).toBe('On track from 17 March.');
    expect(plain(aheadSaid(AR, { worse: null, better: { on: '2027-03-17', status: 'on_track' } }, money))).toBe('اعتبارًا من 17 مارس تصبح الحالة «في المسار الصحيح».');
    expect(aheadSaid(EN, { worse: null, better: null }, money)).toBeNull();
    expect(aheadSaid(EN, null, money)).toBeNull();
  });

  it('says that there is no status yet, and what joins the drawing once it stands', () => {
    expect(plain(noStatusSaid('en', 'Omar Saleh', { drawn: true }))).toBe('There is no status for Omar Saleh to see yet. Money and work join the line below once there is a Schedule and a budget.');
    expect(noStatusSaid('en', null, { drawn: false })).toBe('There is no status yet.');
    expect(plain(noStatusSaid('ar', 'Omar Saleh', { drawn: false }))).toBe('لا حالة تظهر لـOmar Saleh بعد.');
  });
});

describe('the reports that were sent to the reader', () => {
  it('say when the latest came and to whom, since the page’s own line has counted them', () => {
    const of = { count: 5, party: 'Qamar Health Cluster', on: '2027-03-10' };
    expect(plain(givenSaid(EN, of))).toBe('The latest was given to Qamar Health Cluster on 10 March.');
    // The party's name is one unit, never broken across lines.
    expect(givenSaid(EN, of)).toContain('Qamar\u00a0Health\u00a0Cluster');
    expect(plain(givenSaid(EN, { ...of, count: 1 }))).toBe('It was given to Qamar Health Cluster on 10 March.');
    expect(plain(givenSaid(EN, { ...of, party: null }))).toBe('The latest was given on 10 March.');
    expect(plain(givenSaid(AR, of))).toBe('سُلِّم أحدثها إلى Qamar Health Cluster في 10 مارس.');
    expect(plain(givenSaid(AR, { ...of, count: 2, party: null }))).toBe('سُلِّم أحدثهما في 10 مارس.');
  });
});

describe('the decisions that wait', () => {
  it('are counted, for the sponsor by their first name', () => {
    expect(plain(asksTitle('en', 1, 'Omar Saleh'))).toBe('1 decision waits for Omar');
    expect(plain(asksTitle('en', 2, 'Omar Saleh'))).toBe('2 decisions wait for Omar');
    expect(plain(asksTitle('ar', 2, 'Omar Saleh'))).toBe('قراران بانتظار Omar');
    expect(plain(asksTitle('ar', 5, null))).toBe('5 قرارات بانتظار الراعي');
    expect(asksTitle('en', 3, null)).toBe('3 decisions wait for the sponsor');
  });
});
