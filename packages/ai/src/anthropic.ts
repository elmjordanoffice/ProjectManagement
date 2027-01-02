/**
 * The Claude adapter. Checked against the Anthropic TypeScript SDK (1.17) and its reference on
 * 6 December 2026:
 * - the model set in AI_MODEL: thinking is always on and adaptive; depth is set with `effort`;
 * - structured output: the JSON schema `betaZodOutputFormat` derives from a Zod schema. The response
 *   is parsed here, after the stop reason is checked, because a refusal carries no JSON to parse;
 * - server-side fallback (`fallbacks: 'default'`, beta `server-side-fallback-2026-07-01`) re-runs a
 *   request a safety classifier declined on the model Anthropic recommends for that case;
 * - `stop_reason` is checked for `refusal` and `max_tokens` before the output is read;
 * - long requests are streamed and collected with `finalMessage()`;
 * - the document block carries `cache_control`, so the tasks of one run share it.
 * The SDK reads ANTHROPIC_API_KEY from the environment.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { AiError, type AiProvider, type AiRequest, type AiResponse, type Usage } from './provider';

export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

export class AnthropicProvider implements AiProvider {
  readonly name = 'anthropic';
  private client: Anthropic;

  constructor(
    readonly model: string,
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic({ maxRetries: 3 });
  }

  async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    // Only the schema: the SDK would otherwise parse the output itself, before the stop reason is known.
    const { type, schema } = betaZodOutputFormat(request.schema);
    let message;
    try {
      const stream = this.client.beta.messages.stream({
        model: this.model,
        max_tokens: request.maxTokens,
        betas: [FALLBACK_BETA],
        fallbacks: 'default',
        output_config: { effort: request.effort, format: { type, schema } },
        system: request.system,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: request.documents, cache_control: { type: 'ephemeral' } },
              { type: 'text', text: request.instruction },
            ],
          },
        ],
      });
      message = await stream.finalMessage();
    } catch (error) {
      throw toAiError(error);
    }

    const usage: Usage = {
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
    };
    if (message.stop_reason === 'refusal') throw new AiError('refused', message.stop_details?.category ?? undefined, usage);
    if (message.stop_reason === 'max_tokens') throw new AiError('truncated', request.task, usage);
    const text = message.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new AiError('invalid_output', request.task, usage);
    }
    const parsed = request.schema.safeParse(json);
    if (!parsed.success) throw new AiError('invalid_output', request.task, usage);

    return { output: parsed.data, model: message.model, usage, replayed: false };
  }
}

function toAiError(error: unknown): AiError {
  if (error instanceof AiError) return error;
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return new AiError('not_configured', String(error.status));
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError || error instanceof Anthropic.APIConnectionError) {
    return new AiError('unavailable', error instanceof Anthropic.APIError ? String(error.status ?? 'connection') : 'connection');
  }
  if (error instanceof Anthropic.APIError) return new AiError('invalid_output', `status ${error.status}`);
  if (error instanceof Error && /api key|apiKey|authentication/i.test(error.message)) return new AiError('not_configured', 'no key');
  return new AiError('unavailable', 'unexpected');
}
