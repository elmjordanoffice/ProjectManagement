import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import {
  closureLines,
  commitmentsSummary,
  commitmentsTitle,
  decisionsLine,
  filteredLine,
  finishRowWords,
  finishTitle,
  portfolioBenefitsLine,
  portfolioSentence,
  projectSentence,
  registerLines,
  whoToAsk,
} from './portfolioWords';

const strip = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f]/g, '');

function leaves(obj: unknown, prefix = ''): [string, string][] {
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? [[key, v] as [string, string]] : leaves(v, key);
  });
}

describe('the portfolio’s words in both languages', () => {
  it('has the same keys in English and Arabic, and no empty string', () => {
    // A count's forms differ by language (Arabic has two, few and many), so they are compared by the message they belong to.
    const keys = (o: unknown) => [...new Set(leaves(o).map(([k]) => k.replace(/\.(zero|one|two|few|many|other)$/, '')))];
    expect(keys(ar.portfolio)).toEqual(keys(en.portfolio));
    expect(leaves(ar.portfolio).filter(([, v]) => v.trim() === '')).toEqual([]);
  });

  it('gives every Arabic count its own form: one, two, few, many and other', () => {
    for (const [key, value] of Object.entries({
      projects: ar.portfolio.sentence.projects,
      open: ar.portfolio.project.decisions.open,
      openNoun: ar.portfolio.project.commitments.openNoun,
      packsSent: ar.portfolio.project.closure.sent,
      packsAccepted: ar.portfolio.project.closure.accepted,
      packsReturned: ar.portfolio.project.closure.returned,
      packsWaiting: ar.portfolio.project.closure.waiting,
      benefitsNotStarted: ar.portfolio.project.benefits.notStarted,
    })) {
      expect([key, Object.keys(value).sort()]).toEqual([key, ['few', 'many', 'one', 'other', 'two']]);
    }
  });
});

describe('the page’s sentence', () => {
  it('counts projects, at risk and likely after: "3 projects: 1 at risk; 1 likely to finish after its contract date."', () => {
    expect(portfolioSentence('en', { n: 3, off: 0, risk: 1, likelyAfter: 1, allOnTrack: false })).toBe('3 projects: 1 at risk; 1 likely to finish after its contract date.');
    expect(strip(portfolioSentence('ar', { n: 3, off: 0, risk: 1, likelyAfter: 1, allOnTrack: false }))).toBe('3 مشاريع: مشروع واحد معرّض للخطر؛ ويُتوقَّع الانتهاء بعد موعد العقد في مشروع واحد.');
  });

  it('joins off track and at risk, and leaves out what has none', () => {
    expect(portfolioSentence('en', { n: 5, off: 1, risk: 2, likelyAfter: 0, allOnTrack: false })).toBe('5 projects: 1 off track and 2 at risk.');
    expect(strip(portfolioSentence('ar', { n: 5, off: 1, risk: 2, likelyAfter: 0, allOnTrack: false }))).toBe('5 مشاريع: مشروع واحد خارج المسار ومشروعان معرّضان للخطر.');
    expect(portfolioSentence('en', { n: 2, off: 0, risk: 0, likelyAfter: 2, allOnTrack: false })).toBe('2 projects: 2 likely to finish after their contract dates.');
    expect(strip(portfolioSentence('ar', { n: 2, off: 0, risk: 0, likelyAfter: 2, allOnTrack: false }))).toBe('مشروعان، ويُتوقَّع الانتهاء بعد موعد العقد في مشروعين منها.');
  });

  it('says all are on track only when every project is, and none flagged otherwise', () => {
    expect(portfolioSentence('en', { n: 2, off: 0, risk: 0, likelyAfter: 0, allOnTrack: true })).toBe('2 projects, all on track.');
    expect(portfolioSentence('en', { n: 2, off: 0, risk: 0, likelyAfter: 0, allOnTrack: false })).toBe('2 projects: none off track or at risk.');
    expect(portfolioSentence('ar', { n: 12, off: 0, risk: 0, likelyAfter: 0, allOnTrack: true })).toBe('12 مشروعًا، وكلها في المسار الصحيح.');
    expect(portfolioSentence('en', { n: 1, off: 0, risk: 0, likelyAfter: 0, allOnTrack: true })).toBe('1 project, on track.');
    expect(portfolioSentence('ar', { n: 1, off: 0, risk: 0, likelyAfter: 0, allOnTrack: true })).toBe('مشروع واحد، في المسار الصحيح.');
  });

  it('says a finished project is finished, never on track (E144)', () => {
    expect(portfolioSentence('en', { n: 1, off: 0, risk: 0, likelyAfter: 0, allOnTrack: false, allFinished: true })).toBe('1 project, finished.');
    expect(portfolioSentence('en', { n: 2, off: 0, risk: 0, likelyAfter: 0, allOnTrack: false, allFinished: true })).toBe('2 projects, all finished.');
    expect(portfolioSentence('ar', { n: 1, off: 0, risk: 0, likelyAfter: 0, allOnTrack: false, allFinished: true })).toBe('مشروع واحد، وقد انتهى.');
    expect(portfolioSentence('ar', { n: 2, off: 0, risk: 0, likelyAfter: 0, allOnTrack: false, allFinished: true })).toBe('مشروعان، وقد انتهى كلاهما.');
    // On track and finished together: none flagged.
    expect(portfolioSentence('en', { n: 2, off: 0, risk: 0, likelyAfter: 0, allOnTrack: false, allFinished: false })).toBe('2 projects: none off track or at risk.');
  });

  it('says how many a filter shows', () => {
    expect(filteredLine('en', 1, 3)).toBe('Showing 1 of 3 projects.');
    expect(filteredLine('ar', 2, 3)).toBe('يظهر مشروعان من أصل 3.');
  });
});

describe('finish against the contract date', () => {
  it('titles the visual by the projects likely to finish, or finished, after their contract date', () => {
    expect(finishTitle('en', { n: 3, after: 2 })).toBe('2 of 3 projects are likely to finish, or finished, after their contract date.');
    expect(finishTitle('en', { n: 3, after: 1 })).toBe('1 of 3 projects is likely to finish, or finished, after its contract date.');
    expect(finishTitle('ar', { n: 3, after: 2 })).toBe('يُتوقَّع أن ينتهي مشروعان من أصل 3 مشاريع بعد موعد العقد، أو انتهيا بعده.');
    expect(finishTitle('en', { n: 3, after: 0 })).toBe('Every project is likely to finish by its contract date.');
  });

  it('writes a row’s dates, the done day for a project done, and after its contract date in words', () => {
    expect(finishRowWords('en', { contract: '2027-08-31', likely: '2027-12-08', doneOn: null }).line).toBe('Likely 8 Dec 2027 · contract 31 Aug 2027 · After its contract date');
    expect(finishRowWords('en', { contract: '2027-07-29', likely: '2027-07-15', doneOn: null }).line).toBe('Likely 15 Jul 2027 · contract 29 Jul 2027');
    expect(finishRowWords('en', { contract: '2026-09-30', likely: '2026-04-30', doneOn: '2026-11-03' }).line).toBe('Finished 3 Nov 2026 · contract 30 Sep 2026 · After its contract date');
    expect(finishRowWords('en', { contract: '2027-07-29', likely: null, doneOn: null }).line).toBe('Too early to forecast · contract 29 Jul 2027');
    // Done before its contract date, whatever the likely date said: no "After its contract date" (E144).
    expect(finishRowWords('en', { contract: '2027-07-29', likely: '2027-09-01', doneOn: '2027-07-20' })).toMatchObject({ after: null, line: 'Finished 20 Jul 2027 · contract 29 Jul 2027' });
    expect(finishRowWords('ar', { contract: '2027-08-31', likely: '2027-12-08', doneOn: null }).after).toBe('بعد موعد العقد');
  });
});

describe('a project’s page', () => {
  it('opens with its status and its finish against the contract date', () => {
    expect(projectSentence('en', { status: 'at_risk', since: '2027-03-08', contract: '2027-08-31', likely: '2027-12-08', doneOn: null })).toBe(
      'At risk since 8 March 2027. Likely to finish on 8 December 2027, after its contract date, 31 August 2027.',
    );
    expect(projectSentence('ar', { status: 'at_risk', since: '2027-03-08', contract: '2027-08-31', likely: '2027-12-08', doneOn: null })).toBe(
      'معرّض للخطر منذ 8 مارس 2027. يُتوقَّع الانتهاء في 8 ديسمبر 2027، بعد موعد العقد 31 أغسطس 2027.',
    );
    // A finished project reads its finish, never "On track" and never the date the Schedule planned (decision of 20 December 2026).
    expect(projectSentence('en', { status: 'finished', since: '2026-11-10', contract: '2026-09-30', likely: '2026-11-03', doneOn: '2026-11-03', doneDays: 34 })).toBe(
      'Finished on 3 November 2026, 34 days after its contract date, 30 September 2026.',
    );
    expect(projectSentence('ar', { status: 'finished', since: '2026-11-10', contract: '2026-09-30', likely: '2026-11-03', doneOn: '2026-11-03', doneDays: 34 })).toBe(
      'انتهى في 3 نوفمبر 2026، بعد موعد العقد 30 سبتمبر 2026 بـ34 يومًا.',
    );
    // A reason that still counts keeps its status before the finish.
    expect(projectSentence('en', { status: 'at_risk', since: '2026-11-20', contract: '2026-09-30', likely: '2026-11-03', doneOn: '2026-11-03', doneDays: 34 })).toBe(
      'At risk since 20 November 2026. Finished on 3 November 2026, 34 days after its contract date, 30 September 2026.',
    );
    expect(projectSentence('en', { status: 'on_track', since: '2026-12-31', contract: '2027-07-29', likely: null, doneOn: null })).toBe(
      'On track since 31 December 2026. Too early to forecast its finish; its contract date is 29 July 2027.',
    );
    expect(projectSentence('en', { status: null, since: null, contract: null, likely: null, doneOn: null })).toBe('No status yet.');
  });

  it('titles commitments by their dates, with a sentence of its own when none is late', () => {
    expect(commitmentsTitle('en', { open: 8, late: 2, behind: 3, done: 1 })).toBe('2 of 8 open commitments are late by their dates; 3 behind.');
    expect(commitmentsTitle('en', { open: 8, late: 1, behind: 0, done: 1 })).toBe('1 of 8 open commitments is late by its dates; none behind.');
    expect(commitmentsTitle('en', { open: 4, late: 0, behind: 1, done: 0 })).toBe('None of the 4 open commitments is late by its dates; 1 behind.');
    expect(strip(commitmentsTitle('ar', { open: 8, late: 2, behind: 3, done: 1 }))).toBe('التزامان من أصل 8 التزامات مفتوحة متأخران بحسب مواعيدهما؛ و 3 متأخرة عن وتيرتها.');
    expect(commitmentsTitle('en', { open: 0, late: 0, behind: 0, done: 3 })).toBe('No open commitment.');
    expect(commitmentsTitle('en', { open: 0, late: 0, behind: 0, done: 0 })).toBe('No commitment yet.');
    expect(commitmentsSummary('en', { done: 1, onTime: 3, behind: 2, late: 2 })).toBe('1 done, 3 on time, 2 behind and 2 late, counted by their dates only.');
  });

  it('counts open decisions with the agreeing Arabic form', () => {
    expect(decisionsLine('en', 2, 0)).toBe('2 open decisions, none past its decide-by date.');
    expect(decisionsLine('en', 3, 1)).toBe('3 open decisions, 1 past its decide-by date.');
    expect(decisionsLine('ar', 2, 0)).toBe('قراران مفتوحان، ولم يفت موعد البتّ في أيٍّ منهما.');
    expect(strip(decisionsLine('ar', 3, 0))).toBe('3 قرارات مفتوحة، ولم يفت موعد البتّ في أيٍّ منها.');
    expect(decisionsLine('ar', 1, 0)).toBe('قرار واحد مفتوح، ولم يفت موعد البتّ فيه.');
    expect(decisionsLine('en', 1, 0)).toBe('1 open decision, not past its decide-by date.');
    expect(strip(decisionsLine('ar', 3, 1))).toBe('3 قرارات مفتوحة، وقرار واحد فات موعد البتّ فيه.');
    expect(decisionsLine('en', 0, 0)).toBe('No open decision.');
  });

  it('words each register kind’s counts, and says when nothing is confirmed', () => {
    const none = { risksOpen: 0, risksNeedAttention: 0, risksPastReview: 0, issuesOpen: 0, issuesPastReview: 0, assumptionsOpen: 0, assumptionsPastVerify: 0, dependenciesOpen: 0, dependenciesPastNeeded: 0, lessonsConfirmed: 0, entriesConfirmed: 0 };
    expect(registerLines('en', none)).toBeNull();
    const lines = registerLines('en', { ...none, risksOpen: 3, risksNeedAttention: 1, risksPastReview: 1, dependenciesOpen: 1, entriesConfirmed: 5 })!;
    expect(lines.map((l) => `${l.label}: ${l.text}`)).toEqual([
      'Risks: 3 open, 1 needing attention, 1 past its review date',
      'Issues: None open',
      'Assumptions: None open',
      'Dependencies: 1 open',
      'Lessons: None confirmed',
    ]);
  });

  it('names the project manager after a colon', () => {
    expect(whoToAsk('en', 'Layla Haddad')).toBe('Project manager: Layla Haddad');
    expect(whoToAsk('ar', 'Layla Haddad')).toBe('مدير المشروع: Layla Haddad');
  });
});

describe('closure and benefits on a project’s page (Phase 5’s join)', () => {
  const none = { closureDone: 0, closureTotal: 0, packsSent: 0, packsAnswered: 0, packsAccepted: 0 };

  it('counts closure work and the closure packs sent, each part with none left out', () => {
    expect(closureLines('en', { ...none, closureDone: 2, closureTotal: 4 })).toEqual({ work: '2 of 4 done', packs: 'None sent yet' });
    expect(closureLines('en', { ...none, closureDone: 3, closureTotal: 4, packsSent: 1, packsAnswered: 1, packsAccepted: 1 })).toEqual({ work: '3 of 4 done', packs: '1 sent, 1 accepted' });
    expect(closureLines('en', { ...none, closureDone: 2, closureTotal: 4, packsSent: 1 }).packs).toBe('1 sent, 1 awaiting an answer');
    expect(closureLines('en', { ...none, packsSent: 3, packsAnswered: 2, packsAccepted: 1 })).toEqual({ work: null, packs: '3 sent, 1 accepted, 1 returned, 1 awaiting an answer' });
    expect(closureLines('ar', { ...none, closureDone: 3, closureTotal: 4, packsSent: 1, packsAnswered: 1, packsAccepted: 1 })).toEqual({ work: 'أُنجز 3 من 4', packs: 'واحدة مُرسَلة، واحدة مقبولة' });
    expect(closureLines('ar', { ...none, packsSent: 2, packsAnswered: 1 }).packs).toBe('اثنتان مُرسَلتان، واحدة مُعادة، واحدة بانتظار الرد');
    expect(closureLines('ar', none).packs).toBe('لم يُرسَل أيٌّ منها بعد');
  });

  it('says the benefits as the Benefits page does, counted by state, with a sentence for none and for none measured yet', () => {
    const counts = [
      { key: 'realised' as const, count: 1 },
      { key: 'short' as const, count: 1 },
      { key: 'too_early' as const, count: 1 },
    ];
    expect(portfolioBenefitsLine('en', counts)).toBe('3 benefits: 1 realised, 1 short of its target, 1 too early to say.');
    expect(portfolioBenefitsLine('en', [])).toBe('No benefit confirmed yet.');
    expect(portfolioBenefitsLine('en', [{ key: 'not_started', count: 2 }])).toBe('2 benefits; measuring has not started yet.');
    expect(portfolioBenefitsLine('en', [{ key: 'met', count: 1 }, { key: 'not_started', count: 1 }])).toBe('2 benefits: 1 met its target, 1 not measured yet.');
    expect(portfolioBenefitsLine('ar', [])).toBe('لم تُؤكَّد أي منفعة بعد.');
    expect(portfolioBenefitsLine('ar', [{ key: 'not_started', count: 2 }])).toBe('منفعتان، ولم يبدأ قياسهما بعد.');
    expect(strip(portfolioBenefitsLine('ar', counts))).toBe('3 منافع: منفعة واحدة تحققت، ومنفعة واحدة دون المستهدف، ومنفعة واحدة من السابق لأوانه الحكم عليها.');
  });
});
