import { describe, expect, it } from 'vitest';
import { ar, en } from './index';
import {
  columnCount,
  closureLines,
  commitmentsSummary,
  portfolioBenefitsLine,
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
      open: ar.portfolio.project.decisions.open,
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

describe('a project’s page', () => {
  it('says the commitments by their dates in words', () => {
    expect(commitmentsSummary('en', { done: 1, onTime: 3, atRisk: 2, late: 2 })).toBe('1 done, 3 on time, 2 at risk and 2 late, counted by their dates only.');
  });

  it('words each register kind’s counts, and says when nothing is confirmed', () => {
    const none = { lessonsConfirmed: 0, entriesConfirmed: 0 };
    expect(registerLines('en', none)).toBeNull();
    const lines = registerLines('en', { ...none, risksOpen: 3, risksNeedAttention: 1, risksPastReview: 1, issuesOpen: 0, issuesPastReview: 0, dependenciesOpen: 1, dependenciesPastNeeded: 0, entriesConfirmed: 5 })!;
    expect(lines.map((l) => `${l.label}: ${l.text}`)).toEqual([
      'Risks: 3 open, 1 needing attention, 1 past its review date',
      'Issues: None open',
      // Nobody has confirmed an assumption, so it is not said that none is open.
      'Assumptions: None confirmed',
      'Dependencies: 1 open',
      'Lessons: None confirmed',
    ]);
  });

  it('says that no risk register is there yet, and None only of a register that is', () => {
    expect(columnCount('en', undefined)).toBe('No register yet');
    expect(columnCount('ar', undefined)).toBe('لا سجل بعد');
    expect(columnCount('en', 0)).toBe('None');
    expect(columnCount('ar', 0)).toBe('لا شيء');
    expect(columnCount('en', 3)).toBe('3');
  });

  it('names the project manager after a colon', () => {
    expect(whoToAsk('en', 'Layla Haddad')).toBe('Project manager: Layla Haddad');
    expect(whoToAsk('ar', 'Layla Haddad')).toBe('مدير المشروع: Layla Haddad');
  });
});

describe('closure and benefits on a project’s page (Phase 5’s join)', () => {
  const none = { closureDone: 0, closureTotal: 0, packsSent: 0, packsAnswered: 0, packsAccepted: 0 };

  it('counts closure work and the closure packs given, each part with none left out', () => {
    expect(closureLines('en', { ...none, closureDone: 2, closureTotal: 4 })).toEqual({ work: '2 of 4 done', packs: 'None given yet' });
    expect(closureLines('en', { ...none, closureDone: 3, closureTotal: 4, packsSent: 1, packsAnswered: 1, packsAccepted: 1 })).toEqual({ work: '3 of 4 done', packs: '1 given, 1 accepted' });
    expect(closureLines('en', { ...none, closureDone: 2, closureTotal: 4, packsSent: 1 }).packs).toBe('1 given, 1 awaiting an answer');
    expect(closureLines('en', { ...none, packsSent: 3, packsAnswered: 2, packsAccepted: 1 })).toEqual({ work: null, packs: '3 given, 1 accepted, 1 returned, 1 awaiting an answer' });
    expect(closureLines('ar', { ...none, closureDone: 3, closureTotal: 4, packsSent: 1, packsAnswered: 1, packsAccepted: 1 })).toEqual({ work: 'أُنجز 3 من 4', packs: 'واحدة مُسلَّمة، واحدة مقبولة' });
    expect(closureLines('ar', { ...none, packsSent: 2, packsAnswered: 1 }).packs).toBe('اثنتان مُسلَّمتان، واحدة مُعادة، واحدة بانتظار الرد');
    expect(closureLines('ar', none).packs).toBe('لم يُسلَّم أيٌّ منها بعد');
  });

  it('says the benefits as the Benefits page does, counted by state, with a sentence for none and for none measured yet', () => {
    const counts = [
      { key: 'realised' as const, count: 1 },
      { key: 'short' as const, count: 1 },
      { key: 'too_early' as const, count: 1 },
    ];
    expect(portfolioBenefitsLine('en', counts)).toBe('3 benefits: 1 met, 1 short of its target, 1 too early to say.');
    expect(portfolioBenefitsLine('en', [])).toBe('No benefit confirmed yet.');
    expect(portfolioBenefitsLine('en', [{ key: 'not_started', count: 2 }])).toBe('2 benefits; measuring has not started yet.');
    expect(portfolioBenefitsLine('en', [{ key: 'met', count: 1 }, { key: 'not_started', count: 1 }])).toBe('2 benefits: 1 reached its target, 1 not measured yet.');
    expect(portfolioBenefitsLine('ar', [])).toBe('لم تُؤكَّد أي منفعة بعد.');
    expect(portfolioBenefitsLine('ar', [{ key: 'not_started', count: 2 }])).toBe('منفعتان، ولم يبدأ قياسهما بعد.');
    expect(strip(portfolioBenefitsLine('ar', counts))).toBe('3 منافع: منفعة واحدة تحققت، ومنفعة واحدة دون المستهدف، ومنفعة واحدة من السابق لأوانه الحكم عليها.');
  });
});
