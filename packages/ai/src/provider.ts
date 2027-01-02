/**
 * The one interface feature code uses to reach a model. Only the adapters know which provider
 * sits behind it (docs/architecture.md section 5.1).
 */
import type { z } from 'zod';

export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'] as const;
export type Effort = (typeof EFFORTS)[number];

export interface AiRequest<T> {
  /** The task's name, for recordings and run records ("extract_contract"). */
  task: string;
  /** Changes whenever the prompt or the output schema changes. */
  promptVersion: string;
  /** Instructions shared by every task that reads documents. Kept identical so the cache holds. */
  system: string;
  /** The documents, rendered once per run. Cached between the tasks of a run. */
  documents: string;
  /** What this task asks for, and any task input. */
  instruction: string;
  schema: z.ZodType<T>;
  effort: Effort;
  maxTokens: number;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface AiResponse<T> {
  output: T;
  /** The model that produced the output: the requested one, or the fallback if it declined. */
  model: string;
  usage: Usage;
  /** True when the output came from a recording rather than a live call. */
  replayed: boolean;
}

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  complete<T>(request: AiRequest<T>): Promise<AiResponse<T>>;
}

export type AiErrorCode =
  /** The provider declined the request, after any fallback. */
  | 'refused'
  /** The output was cut off at the token limit. */
  | 'truncated'
  /** The output did not match the schema. */
  | 'invalid_output'
  /** The key is missing or rejected. */
  | 'not_configured'
  /** Rate limits, overload or the network: try again later. */
  | 'unavailable'
  /** Recorded or written answers, and none of them is for this request. */
  | 'recording_missing'
  /** The organisation has used what Deputy may do for it in a day. */
  | 'day_done';

export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    /** Safe to log: a category or an identifier, never request or response text. */
    readonly detail?: string,
    /** What an answer that couldn't be used took. */
    readonly usage?: Usage,
  ) {
    super(`ai.${code}${detail ? `: ${detail}` : ''}`);
    this.name = 'AiError';
  }

  get retryable(): boolean {
    return this.code === 'unavailable';
  }
}

export const NO_USAGE: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}
