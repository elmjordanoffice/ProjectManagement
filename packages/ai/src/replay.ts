/**
 * Recordings of model responses, so tests and CI run fast, free and repeatably.
 *
 * A recording is keyed by a hash of everything that shapes the response: model, effort, task,
 * prompt version, system prompt, documents, instruction and output schema. Change any of them and
 * the key changes, so the replay fails until the recordings are refreshed with a live run.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { AiError, type AiProvider, type AiRequest, type AiResponse, type Usage } from './provider';

export function recordingKey(model: string, request: AiRequest<unknown>): string {
  const schema = JSON.stringify(z.toJSONSchema(request.schema));
  const parts = [model, request.effort, request.task, request.promptVersion, request.system, request.documents, request.instruction, schema];
  return createHash('sha256').update(parts.join('\u0000')).digest('hex');
}

interface Recording {
  key: string;
  task: string;
  promptVersion: string;
  model: string;
  recordedAt: string;
  output: unknown;
  usage: Usage;
}

function fileFor(dir: string, task: string, key: string): string {
  return path.join(dir, task, `${key}.json`);
}

/** Answers only from recordings. A request with no recording fails, naming its key. */
export class ReplayProvider implements AiProvider {
  readonly name = 'replay';

  constructor(
    readonly model: string,
    private dir: string,
  ) {}

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const key = recordingKey(this.model, request as AiRequest<unknown>);
    const file = fileFor(this.dir, request.task, key);
    if (!existsSync(file)) throw new AiError('recording_missing', `${request.task}/${key.slice(0, 12)}`);
    const recording = JSON.parse(readFileSync(file, 'utf8')) as Recording;
    const parsed = request.schema.safeParse(recording.output);
    if (!parsed.success) throw new AiError('invalid_output', `${request.task}/${key.slice(0, 12)}`);
    return { output: parsed.data, model: recording.model, usage: recording.usage, replayed: true };
  }
}

/** Passes requests to a live provider and writes each response as a recording. */
export class RecordingProvider implements AiProvider {
  readonly name: string;
  readonly model: string;

  constructor(
    private live: AiProvider,
    private dir: string,
  ) {
    this.name = `${live.name}+record`;
    this.model = live.model;
  }

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    const response = await this.live.complete(request);
    const key = recordingKey(this.model, request as AiRequest<unknown>);
    const file = fileFor(this.dir, request.task, key);
    mkdirSync(path.dirname(file), { recursive: true });
    const recording: Recording = {
      key,
      task: request.task,
      promptVersion: request.promptVersion,
      model: response.model,
      recordedAt: new Date().toISOString(),
      output: response.output,
      usage: response.usage,
    };
    writeFileSync(file, `${JSON.stringify(recording, null, 2)}\n`);
    return response;
  }
}
