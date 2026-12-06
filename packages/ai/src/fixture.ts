/**
 * Answers from hand-written test fixtures instead of a model, for end-to-end tests and the
 * screenshot matrix. A fixture is a function of the request, so it can refer to what the request
 * shows it (passage and fact numbers), whatever ids the database gave them. The server refuses this
 * provider in production, and every run it serves records its model as "hand-written-e2e-fixture".
 */
import { AiError, NO_USAGE, type AiProvider, type AiRequest, type AiResponse } from './provider';

export const FIXTURE_MODEL = 'hand-written-e2e-fixture';

/** Hand-written answers by task name. Each receives the request and returns the raw output. */
export type FixtureSet = Record<string, (request: AiRequest<unknown>) => unknown>;

export class FixtureProvider implements AiProvider {
  readonly name = 'fixture';
  readonly model = FIXTURE_MODEL;

  constructor(private fixtures: FixtureSet) {}

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const answer = this.fixtures[request.task];
    if (!answer) throw new AiError('recording_missing', request.task);
    const parsed = request.schema.safeParse(answer(request as AiRequest<unknown>));
    if (!parsed.success) throw new AiError('invalid_output', request.task);
    return { output: parsed.data, model: this.model, usage: NO_USAGE, replayed: true };
  }
}
