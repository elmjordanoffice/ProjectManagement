/**
 * A TEST FIXTURE standing in for the model. Its answers are written by hand for these tests and
 * are never shown as Deputy's work. It finds passages by phrases in the rendered documents, so the
 * answers stay valid whichever order the documents are in.
 */
import { AiError, type AiProvider, type AiRequest, type AiResponse } from '@almodeer/ai';

/** The prompt id ("P12") of the first passage containing the phrase. */
export function passageWith(documents: string, phrase: string): string {
  for (const m of documents.matchAll(/\[(P\d+)\][^\n]*\n([^\n]*)/g)) if (m[2]!.includes(phrase)) return m[1]!;
  throw new Error(`No passage contains "${phrase}"`);
}

export type FixtureAnswers = Record<string, (documents: string, request: AiRequest<unknown>) => unknown>;

export class FixtureProvider implements AiProvider {
  readonly name = 'fixture';
  readonly model = 'test-fixture';
  calls: string[] = [];
  /** Errors to throw, one per call, before answering. */
  failures: AiError[] = [];

  constructor(private readonly answers: FixtureAnswers) {}

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    this.calls.push(request.task);
    const failure = this.failures.shift();
    if (failure) throw failure;
    const answer = this.answers[request.task];
    if (!answer) throw new AiError('invalid_output', request.task);
    return {
      output: request.schema.parse(answer(request.documents, request as AiRequest<unknown>)),
      model: this.model,
      usage: { inputTokens: 1000, outputTokens: 200, cacheReadTokens: 0, cacheWriteTokens: 0 },
      replayed: false,
    };
  }
}

/** Hand-written answers about the demo contract and its annex. */
export const DEMO_ANSWERS: FixtureAnswers = {
  extract_contract: (d) => ({
    scope: [],
    deliverables: [
      {
        fields: { title: 'Release for user acceptance testing', description: null, dueDate: '2027-06-15', dueRule: null },
        citations: [{ passage: passageWith(d, 'is due on 15 June 2027'), quote: 'The release for user acceptance testing is due on 15 June 2027.' }],
      },
    ],
    acceptance_criteria: [],
    milestones: [
      // The quote stops short of the date that its own sentence gives, and is taken on to it.
      { fields: { title: 'M4 Release for user acceptance testing', date: '2027-06-22', dateRule: null }, citations: [{ passage: passageWith(d, 'M4 Release'), quote: 'M4 Release for user acceptance testing' }] },
    ],
    payment_terms: [
      { fields: { trigger: 'Each valid invoice', amount: null, currency: null, percentage: null, daysToPay: 45 }, citations: [{ passage: passageWith(d, 'valid invoice'), quote: 'within forty-five (45) days of receipt' }] },
    ],
    // The quote is not in the contract: rejected, never stored as a fact.
    penalties: [
      {
        fields: { kind: 'delay', trigger: 'Late go-live', ratePercent: 2, ratePer: 'day', rateBase: 'the total fee', capPercent: null, capAmount: null, currency: null },
        citations: [{ passage: passageWith(d, 'penalty of 0.5%'), quote: 'a penalty of 2% of the total fee for each day' }],
      },
    ],
    obligations: [
      {
        fields: { owedBy: 'supplier', kind: 'report', description: 'Send the Client a written progress report', dueRule: null, recurrence: 'every two weeks', noticeDays: null },
        citations: [{ passage: passageWith(d, 'every two weeks'), quote: 'send the Client a written progress report every two weeks' }],
      },
    ],
    // These answers were written before the reading held the parties and the agreement's dates; the tests count the facts above.
    parties: [],
    agreement: [],
  }),
  find_issues: (d) => ({
    findings: [
      {
        kind: 'contradiction',
        severity: 'high',
        title: 'Two dates for the testing release',
        explanation: 'Clause 4.3 and Annex B give different dates.',
        citations: [
          { passage: passageWith(d, 'is due on 15 June 2027'), quote: 'is due on 15 June 2027' },
          { passage: passageWith(d, 'M4 Release'), quote: 'M4 Release for user acceptance testing: 22 June 2027' },
        ],
      },
      // Only one passage for a contradiction: rejected.
      { kind: 'contradiction', severity: 'low', title: 'One-sided', explanation: 'x', citations: [{ passage: passageWith(d, 'every two weeks'), quote: 'every two weeks' }] },
    ],
  }),
  ask_questions: (d) => ({
    questions: [
      { question: 'Which date for the testing release has the client agreed to?', why: 'The contract and the annex disagree.', citations: [{ passage: passageWith(d, 'M4 Release'), quote: 'M4 Release for user acceptance testing: 22 June 2027' }] },
    ],
  }),
};
