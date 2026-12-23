import { describe, expect, it } from 'vitest';
import { approachInstruction, checkApproachAnswer, suggestApproach, type ApproachOutput } from './approach';
import { FixtureProvider } from './fixture';
import type { RenderedDocuments } from './prompts';

/** The Wadi Ghaim contract fixture (docs/delivery-and-agile.md section 22.2), hand-written and fictional. */
const passage = (id: string, clauseRef: string, text: string) => ({ id, clauseRef, heading: null, pageStart: 1, text, documentId: 'contract' });
const RENDERED: RenderedDocuments = {
  text: '',
  passages: new Map([
    ['P1', passage('p-21', '2.1', 'The Agreement starts on 3 January 2027.')],
    ['P2', passage('p-31', '3.1', 'The Supplier shall build each release in two-week iterations, working with the Customer’s product owner, who sets the order of the work.')],
    ['P3', passage('p-32', '3.2', 'The first release shall be accepted by 29 April 2027.')],
    ['P4', passage('p-33', '3.3', 'The full release shall be accepted by 1 July 2027.')],
    ['P5', passage('p-34', '3.4', 'The Supplier shall complete the rollout to every branch by 29 July 2027.')],
  ]),
};

const FIRST = {
  en: 'The contract asks for each release to be built in two-week iterations with the customer’s product owner (Clause 3.1).',
  ar: 'يطلب العقد بناء كل إصدار في دورات مدتها أسبوعان بالتعاون مع مالك المنتج لدى العميل (البند 3.1).',
  citations: [{ passage: 'P2', quote: 'build each release in two-week iterations, working with the Customer’s product owner' }],
};
const SECOND = {
  en: 'It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4).',
  ar: 'ويحدد أيضًا مواعيد لقبول كل إصدار، ولإتمام التشغيل في جميع الفروع بحلول 29 يوليو 2027 (البندان 3.2 و3.4).',
  citations: [
    { passage: 'P3', quote: 'The first release shall be accepted by 29 April 2027' },
    { passage: 'P5', quote: 'complete the rollout to every branch by 29 July 2027' },
  ],
};

/** The hand-written answer of section 4.4: Mixed, in two sentences. */
const MIXED: ApproachOutput = { approach: 'hybrid', sentences: [FIRST, SECOND] };
/** The dropped case: its second sentence cites clause 3.3 with a quote that is not in it. */
const DROPPED: ApproachOutput = {
  approach: 'hybrid',
  sentences: [FIRST, { en: 'The full release is due by 1 June 2027 (Clause 3.3).', ar: 'ويُقبل الإصدار الكامل بحلول 1 يونيو 2027 (البند 3.3).', citations: [{ passage: 'P4', quote: 'accepted by 1 June 2027' }] }],
};

describe('suggesting how the work will run', () => {
  it('keeps both sentences of the demo’s answer, each with its clauses and quotes found word for word', () => {
    const r = checkApproachAnswer(MIXED, RENDERED);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({ approach: 'hybrid', kept: 2, dropped: 0 });
    expect(r.value.sentences.map((s) => s.quotes.map((q) => q.clause))).toEqual([['3.1'], ['3.2', '3.4']]);
    // Each sentence in both languages; the record leads with the language the job ran in.
    expect(r.value.sentences.map((s) => s.text)).toEqual([FIRST.en, SECOND.en]);
    const inArabic = checkApproachAnswer(MIXED, RENDERED, 'ar');
    expect(inArabic.ok && inArabic.value.sentences.map((s) => [s.text, s.texts.en])).toEqual([
      [FIRST.ar, FIRST.en],
      [SECOND.ar, SECOND.en],
    ]);
  });

  it('drops a sentence whose Arabic fails a check its English passes', () => {
    const arabic = (ar: string) => checkApproachAnswer({ approach: 'agile', sentences: [{ ...FIRST, ar }] }, RENDERED);
    expect(arabic('يطلب العقد دورات مدتها 3 أسابيع (البند 3.1).')).toMatchObject({ ok: false, drops: ['unsupported_value'] });
    expect(arabic('يطلب العقد دورات قصيرة. ويحدد مالك المنتج الترتيب (البند 3.1).')).toMatchObject({ ok: false, drops: ['too_long'] });
    expect(arabic('')).toMatchObject({ ok: false, drops: ['too_long'] });
  });

  it('drops a sentence whose quote is not in the contract: "Kept 1, dropped 1"', () => {
    const r = checkApproachAnswer(DROPPED, RENDERED);
    expect(r).toMatchObject({ ok: true, value: { kept: 1, dropped: 1, drops: ['quote_not_found'] } });
  });

  it('drops a sentence with a figure none of its quotes holds, one that judges, speaks as "we", addresses anyone or runs long, and keeps two at most', () => {
    const drop = (text: string, citations = FIRST.citations) => checkApproachAnswer({ approach: 'agile', sentences: [{ en: text, ar: FIRST.ar, citations }] }, RENDERED);
    expect(drop('The contract asks for iterations of 3 weeks (Clause 3.1).')).toMatchObject({ ok: false, code: 'nothing_left', drops: ['unsupported_value'] });
    expect(drop('Sprints are the best option for this contract (Clause 3.1).')).toMatchObject({ drops: ['judging'] });
    expect(drop('We see two-week iterations in clause 3.1.')).toMatchObject({ drops: ['judging'] });
    expect(drop('Your team builds each release in two-week iterations (Clause 3.1).')).toMatchObject({ drops: ['addressed'] });
    expect(drop(`${'Each release is built in two-week iterations '.repeat(6)}(Clause 3.1).`)).toMatchObject({ drops: ['too_long'] });
    expect(drop('Two-week iterations are asked for. The product owner sets the order (Clause 3.1).')).toMatchObject({ drops: ['too_long'] });
    expect(drop('Each release is built in two-week iterations (Clause 3.1).', [])).toMatchObject({ drops: ['no_citation'] });
    expect(checkApproachAnswer({ approach: 'hybrid', sentences: [FIRST, SECOND, FIRST] }, RENDERED)).toMatchObject({ ok: true, value: { kept: 2, dropped: 1, drops: ['beyond_two'] } });
  });

  it('asks for one approach and at most two cited sentences, and runs on a hand-written fixture', async () => {
    const instruction = approachInstruction({ facts: [{ ref: 'F1', kind: 'milestone', text: 'First release accepted by 29 April 2027' }], approaches: [{ approach: 'hybrid', name: 'Mixed', line: 'Phases and contract milestones outside; sprints inside the phases you choose.' }] });
    expect(instruction).toContain('- hybrid: Mixed.');
    expect(instruction).toContain('F1 (milestone)');
    const provider = new FixtureProvider({ suggest_approach: () => DROPPED });
    const run = await suggestApproach(provider, RENDERED, { facts: [], approaches: [] }, 'en', { effort: 'low' });
    expect(run.result).toMatchObject({ ok: true, value: { kept: 1, dropped: 1 } });
  });
});
