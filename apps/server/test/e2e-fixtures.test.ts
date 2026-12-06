/**
 * The hand-written answers the end-to-end server serves (apps/e2e/fixtures) must pass the same
 * checks as Deputy's real answers, or the journeys would test a path no real answer takes.
 */
import { describe, expect, it } from 'vitest';
import { checkProgress, checkTopic, ProgressOutput, renderEvidence, renderTopicInput, TopicOutput, type AiRequest, type TopicInput, type TopicItem } from '@almodeer/ai';
import { DEMO_DAILY } from '../../e2e/fixtures/demo-daily';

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
