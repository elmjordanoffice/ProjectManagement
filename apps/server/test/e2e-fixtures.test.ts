/**
 * The hand-written answers the end-to-end server serves (apps/e2e/fixtures) must pass the same
 * checks as Deputy's real answers, or the journeys would test a path no real answer takes.
 */
import { describe, expect, it } from 'vitest';
import { parseDocument } from '@almodeer/documents';
import { signSentence } from '@almodeer/i18n';
import {
  ApproachOutput,
  approachInstruction,
  checkApproachAnswer,
  checkOptions,
  checkProgress,
  checkRequestReading,
  checkTopic,
  DecisionOptionsOutput,
  optionsInstruction,
  ProgressOutput,
  renderDocuments,
  renderEvidence,
  renderOptionsInput,
  renderTopicInput,
  requestInstruction,
  RequestCheckOutput,
  TopicOutput,
  type AiRequest,
  type TopicInput,
  type TopicItem,
} from '@almodeer/ai';
import { DEMO_DAILY } from '../../e2e/fixtures/demo-daily';
import { DEMO_DECISIONS } from '../../e2e/fixtures/demo-decisions';
import { demoRehearsal } from '../../e2e/fixtures/demo-rehearsal';
import { wadiGhaimApproach, wadiGhaimApproachDropped } from '../../e2e/fixtures/wadi-ghaim-reading';
import { WADI_CONTRACT } from './new-project-setup';

const request = (documents: string, instruction: string) => ({ documents, instruction }) as AiRequest<unknown>;

describe('the end-to-end answers for daily use', () => {
  it('draft progress from the demo’s comments that passes the checks', () => {
    const evidence = renderEvidence({
      task: { name: 'Write the solution design document', start: '2027-01-24', finish: '2027-02-14', due: '2027-02-14', percentComplete: 60, status: 'in_progress', waitsOn: [] },
      last: { confidence: 'likely', percent: 60, note: 'Sections 1 to 4 are drafted.', checkedOn: '2027-03-02' },
      comments: [
        { id: 'a', body: 'Section 5, the integration design, is half written. It needs the interface specification of the hospital information system.' },
        { id: 'b', body: 'Sent sections 1 to 4 to Layla for an early read.' },
      ],
    });
    expect(checkProgress(ProgressOutput.parse(DEMO_DAILY.draft_progress(request(evidence.text, ''))), evidence, 60)).toMatchObject({ ok: true, value: { cited: ['a', 'b'] } });
    const other = renderEvidence({
      task: { name: 'Prepare the training materials', start: '2027-06-01', finish: '2027-07-04', due: '2027-07-04', percentComplete: 0, status: 'not_started', waitsOn: [] },
      last: null,
      comments: [{ id: 'c', body: 'Started on it.' }],
    });
    expect(checkProgress(ProgressOutput.parse(DEMO_DAILY.draft_progress(request(other.text, ''))), other, 0).ok).toBe(true);
  });

  it('choose a topic that passes the checks, in both languages, whatever the meeting', () => {
    const review: TopicItem = { ref: 'T1', source: 'commitment', name: 'Client review of the design', owners: ['Salma Rahman'], due: '2027-02-28', overdue: true, reasons: ['overdue'], percentComplete: 0, confidence: 'sure', downstream: 16 };
    const envs: TopicItem = { ref: 'W1', source: 'commitment', name: 'Set up development and test environments', owners: ['Tariq Habib'], due: '2027-02-21', overdue: true, reasons: ['overdue'], percentComplete: 70, confidence: 'likely', downstream: 11 };
    const meetings: TopicInput[] = [
      { meeting: { with: 'client', who: 'Qamar Health Cluster', meetsOn: '2027-03-12', today: '2027-03-10' }, sections: { waiting: [], owe: [], theyOwe: [review], decisions: [] } },
      { meeting: { with: 'team', who: 'the project team', meetsOn: '2027-03-11', today: '2027-03-10' }, sections: { waiting: [envs], owe: [], theyOwe: [], decisions: [] } },
    ];
    for (const input of meetings) {
      const rendered = renderTopicInput(input);
      for (const language of ['English', 'Arabic']) {
        const out = TopicOutput.parse(DEMO_DAILY.brief_topic(request(rendered.text, `Write "why" and "opening" in ${language}.`)));
        expect(checkTopic(out, rendered.items).ok, `${input.meeting.with} in ${language}`).toBe(true);
      }
    }
  });
});

describe('the end-to-end answers for decisions', () => {
  const passages = [
    { id: 'p11', clauseRef: '1.1', text: '"Portal" means the web and mobile patient portal described in Annex A.' },
    { id: 'p21', clauseRef: '2.1', text: 'The Supplier shall design, build, test and deploy the Portal, including appointment booking, test results, prescription renewal requests and secure messaging with care teams.' },
    { id: 'p22', clauseRef: '2.2', text: "The Supplier shall integrate the Portal with the Client's hospital information system through the interfaces listed in Annex A." },
    { id: 'p23', clauseRef: '2.3', text: 'The Supplier shall train up to forty (40) Client staff as trainers before Go-live.' },
    { id: 'p24', clauseRef: '2.4', text: 'Anything not described in this clause or in Annex A is outside the scope of this Agreement and may be added only through clause 10.' },
    { id: 'p101', clauseRef: '10.1', text: 'Either party may request a change in writing. The Supplier shall assess its effect on scope, schedule and fees within ten (10) working days.' },
    { id: 'p102', clauseRef: '10.2', text: 'No change is binding until both parties have signed a change order.' },
  ];
  const rendered = renderDocuments([{ id: 'doc', title: 'Agreement', kind: 'contract', language: 'en', passages: passages.map((p) => ({ ...p, heading: null, pageStart: 1 })) }]);

  it('read the demo’s three requests as Deputy would, each passing the checks, in both languages', () => {
    const readings: Record<string, string> = {
      'Please train 60 of our staff as trainers before go-live.': 'change',
      'Connect the portal to our pharmacy stock system so patients can see if a medicine is available.': 'unclear',
      'Patients should be able to request prescription renewals from the app.': 'in_scope',
    };
    for (const [asked, reading] of Object.entries(readings)) {
      for (const language of ['en', 'ar'] as const) {
        const input = { request: asked, scope: [] };
        const raw = RequestCheckOutput.parse(DEMO_DECISIONS.check_request({ documents: rendered.text, instruction: requestInstruction(input, language) } as AiRequest<unknown>));
        const checked = checkRequestReading(raw, input, rendered);
        expect(checked.ok && checked.value.reading, `${reading} in ${language}`).toBe(reading);
        expect(checked.ok && checked.value.dropped, `${reading} in ${language}`).toBe(0);
      }
    }
  });

  it('list three options for the hosting decision and the question about written approval, none recommended', () => {
    const input = {
      question: 'Which company hosts the production environment?',
      context: null,
      refs: [
        { ref: 'G1', text: 'Open issue: No date for approving the hosting company' },
        { ref: 'T1', text: 'Production environment ready: planned 2027-03-21 to 2027-05-01, deadline 2027-05-13, 0% done' },
      ],
      existing: [],
    };
    for (const language of ['en', 'ar'] as const) {
      const raw = DecisionOptionsOutput.parse(DEMO_DECISIONS.decision_options({ documents: renderOptionsInput(input), instruction: optionsInstruction(language) } as AiRequest<unknown>));
      const checked = checkOptions(raw, input);
      expect(checked.ok && checked.value.options.length, language).toBe(3);
      expect(checked.ok && checked.value.questions.length, language).toBe(1);
    }
  });
});

describe('the end-to-end answers for a rehearsal', () => {
  it('say the design milestone lands after its date, as its own sign does, and never that room is left before it', () => {
    const sign = { key: 'no_room_before_date', facts: { task: 'Solution design accepted', date: '2027-03-07', source: 'Annex B, M2', finish: '2027-03-18', workingDays: 9, side: 'after' as const } };
    for (const locale of ['en', 'ar'] as const) {
      const documents = `S1: ${signSentence(locale, sign)}\nO1 (for S1): ${locale === 'en' ? 'Ask for the date to be moved' : 'طلب نقل الموعد'}`;
      const answer = demoRehearsal({ documents, instruction: locale === 'en' ? 'Write in English.' : 'Write in Arabic.' } as AiRequest<unknown>) as { ways: { how: string; signs: string[] }[] };
      const way = answer.ways.find((w) => w.signs.includes('S1'))!;
      expect(way.how, locale).not.toMatch(/no room before|لا هامش قبل/);
      expect(way.how, locale).toMatch(locale === 'en' ? /lands after its date/ : /يقع بعد موعده/);
    }
  });
});

describe('the end-to-end answers about the Wadi Ghaim contract', () => {
  it('suggest Mixed in two kept sentences in either language, and the dropped case keeps one of two', async () => {
    const parsed = await parseDocument(new Uint8Array(WADI_CONTRACT));
    if (!parsed.ok) throw new Error('the fixture should parse');
    const rendered = renderDocuments([
      {
        id: 'contract',
        title: 'Services agreement: Wadi Ghaim refill app',
        kind: 'contract',
        language: 'en',
        passages: parsed.passages.map((p) => ({ id: `p${p.ordinal}`, clauseRef: p.clauseRef, heading: p.heading, pageStart: p.pageStart, text: p.text })),
      },
    ]);
    expect(approachInstruction({ facts: [], approaches: [] })).toContain('"en" in English and "ar" in Arabic');
    for (const language of ['en', 'ar'] as const) {
      const kept = checkApproachAnswer(ApproachOutput.parse(wadiGhaimApproach(rendered.text)), rendered, language);
      expect(kept, language).toMatchObject({ ok: true, value: { approach: 'hybrid', kept: 2, dropped: 0 } });
      if (kept.ok) expect(kept.value.sentences.map((s) => s.text)).toEqual(kept.value.sentences.map((s) => s.texts[language]));
      const dropped = checkApproachAnswer(ApproachOutput.parse(wadiGhaimApproachDropped(rendered.text)), rendered, language);
      expect(dropped, language).toMatchObject({ ok: true, value: { kept: 1, dropped: 1, drops: ['quote_not_found'] } });
    }
  });
});
