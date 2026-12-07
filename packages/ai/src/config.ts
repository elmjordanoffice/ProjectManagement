/**
 * Chooses the provider from environment settings, so the provider and model are configuration,
 * not code:
 *
 *   AI_PROVIDER        anthropic (default) | replay | fixture | off. `fixture` answers from
 *                      hand-written test fixtures the server loads, and is accepted only when
 *                      NODE_ENV is development or test.
 *   AI_MODEL           the model id, required for anthropic and replay; it is never written in the code
 *   AI_EFFORT          high (default): effort for the document-reading tasks. They share one setting
 *                      on purpose: a different effort per request would invalidate the shared cache.
 *   AI_RECORDINGS_DIR  where recordings are read (replay) or written (AI_RECORD=1)
 *   AI_RECORD          1 to record every live response
 *   ANTHROPIC_API_KEY  read by the Anthropic SDK itself, never by this code
 */
import { AnthropicProvider } from './anthropic';
import { EFFORTS, type AiProvider, type Effort } from './provider';
import { FixtureProvider, type FixtureSet } from './fixture';
import { RecordingProvider, ReplayProvider } from './replay';

export type AiSetup =
  | { available: true; provider: AiProvider; effort: Effort }
  | { available: false; reason: 'off' | 'no_key' | 'no_model' | 'no_recordings_dir' | 'no_fixtures' | 'bad_setting'; effort: Effort };

export function aiFromEnv(env: Record<string, string | undefined> = process.env, fixtures?: FixtureSet): AiSetup {
  const model = env.AI_MODEL?.trim();
  const effortSetting = (env.AI_EFFORT?.trim() || 'high') as Effort;
  const effort: Effort = EFFORTS.includes(effortSetting) ? effortSetting : 'high';
  if (!EFFORTS.includes(effortSetting)) return { available: false, reason: 'bad_setting', effort };
  const kind = env.AI_PROVIDER?.trim() || 'anthropic';
  const dir = env.AI_RECORDINGS_DIR?.trim();
  switch (kind) {
    case 'off':
      return { available: false, reason: 'off', effort };
    case 'fixture':
      // Only where the environment says development or test: an unset NODE_ENV counts as production.
      if (env.NODE_ENV !== 'development' && env.NODE_ENV !== 'test') return { available: false, reason: 'bad_setting', effort };
      if (!fixtures) return { available: false, reason: 'no_fixtures', effort };
      return { available: true, provider: new FixtureProvider(fixtures), effort };
    case 'replay':
      if (!dir) return { available: false, reason: 'no_recordings_dir', effort };
      if (!model) return { available: false, reason: 'no_model', effort };
      return { available: true, provider: new ReplayProvider(model, dir), effort };
    case 'anthropic': {
      if (!env.ANTHROPIC_API_KEY) return { available: false, reason: 'no_key', effort };
      if (!model) return { available: false, reason: 'no_model', effort };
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
