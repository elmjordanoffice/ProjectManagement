/**
 * Chooses the provider from environment settings, so the provider and model are configuration,
 * not code:
 *
 *   AI_PROVIDER        anthropic (default) | replay | off
 *   AI_MODEL           claude-opus-5-5 (default)
 *   AI_EFFORT          high (default): effort for the document-reading tasks. They share one setting
 *                      on purpose: a different effort per request would invalidate the shared cache.
 *   AI_RECORDINGS_DIR  where recordings are read (replay) or written (AI_RECORD=1)
 *   AI_RECORD          1 to record every live response
 *   ANTHROPIC_API_KEY  read by the Anthropic SDK itself, never by this code
 */
import { AnthropicProvider } from './anthropic';
import { EFFORTS, type AiProvider, type Effort } from './provider';
import { RecordingProvider, ReplayProvider } from './replay';

export const DEFAULT_MODEL = 'claude-opus-5-5';

export type AiSetup =
  | { available: true; provider: AiProvider; effort: Effort }
  | { available: false; reason: 'off' | 'no_key' | 'no_recordings_dir' | 'bad_setting'; effort: Effort };

export function aiFromEnv(env: Record<string, string | undefined> = process.env): AiSetup {
  const model = env.AI_MODEL?.trim() || DEFAULT_MODEL;
  const effortSetting = (env.AI_EFFORT?.trim() || 'high') as Effort;
  const effort: Effort = EFFORTS.includes(effortSetting) ? effortSetting : 'high';
  if (!EFFORTS.includes(effortSetting)) return { available: false, reason: 'bad_setting', effort };
  const kind = env.AI_PROVIDER?.trim() || 'anthropic';
  const dir = env.AI_RECORDINGS_DIR?.trim();
  switch (kind) {
    case 'off':
      return { available: false, reason: 'off', effort };
    case 'replay':
      if (!dir) return { available: false, reason: 'no_recordings_dir', effort };
      return { available: true, provider: new ReplayProvider(model, dir), effort };
    case 'anthropic': {
      if (!env.ANTHROPIC_API_KEY) return { available: false, reason: 'no_key', effort };
      const live = new AnthropicProvider(model);
      if (env.AI_RECORD === '1') {
        if (!dir) return { available: false, reason: 'no_recordings_dir', effort };
        return { available: true, provider: new RecordingProvider(live, dir), effort };
      }
      return { available: true, provider: live, effort };
    }
    default:
      return { available: false, reason: 'bad_setting', effort };
  }
}
