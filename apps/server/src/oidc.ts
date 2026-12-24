/**
 * Sign-in with any provider that speaks OpenID Connect, as the settings describe it: its issuer, and the
 * client id and secret it gave this copy. Everything else is read from the provider's own discovery
 * document. The ID token is always verified against the provider's keys, its issuer and this client, and an
 * email address counts as confirmed only when the provider says so (`email_verified`).
 */
import { genericOAuth } from 'better-auth/plugins/generic-oauth';
import { validateAuthorizationCode } from 'better-auth/oauth2';
import { signInWays, SettingError, type Env } from './env';
import { log } from './logger';

/** The provider's name in this copy: its redirect address is `<BETTER_AUTH_URL>/api/auth/callback/oidc`. */
export const OIDC_ID = 'oidc';

const ANSWER_MS = 10_000;

interface Discovery {
  issuer?: string;
  token_endpoint?: string;
  token_endpoint_auth_methods_supported?: string[];
}

const bare = (issuer: string) => issuer.replace(/\/+$/, '');
export const discoveryUrl = (issuer: string) => `${bare(issuer)}/.well-known/openid-configuration`;

async function discover(issuer: string): Promise<Discovery> {
  const answer = await fetch(discoveryUrl(issuer), { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(ANSWER_MS) });
  if (!answer.ok) throw Object.assign(new Error('refused'), { status: answer.status });
  return (await answer.json()) as Discovery;
}

/**
 * Asks the provider for its discovery document before the server starts. A wrong address is said at once. A
 * provider that is only away does not keep the server down, because people already signed in don't need it:
 * it is asked again when somebody signs in.
 */
export async function checkProvider(env: Env): Promise<void> {
  if (!signInWays(env).oidc) return;
  const issuer = env.OIDC_ISSUER!;
  const wrong = `OIDC_ISSUER is ${issuer}, but no OpenID Connect provider is described at ${discoveryUrl(issuer)}. Copy the issuer from the provider's own settings page.`;
  try {
    const found = await discover(issuer);
    if (!found.issuer || !found.token_endpoint) throw new SettingError(wrong);
    if (bare(found.issuer) !== bare(issuer)) throw new SettingError(`OIDC_ISSUER is ${issuer}, but the provider there calls itself ${found.issuer}. Set OIDC_ISSUER to that.`);
  } catch (error) {
    if (error instanceof SettingError) throw error;
    const status = (error as { status?: number }).status;
    if (error instanceof SyntaxError || (status !== undefined && status >= 400 && status < 500)) throw new SettingError(wrong);
    log('warn', 'start.sign_in_provider_away', { status: status ?? 'no_answer' });
  }
}

/** The plugin for the provider in the settings, or none. */
export function oidcPlugins(env: Env): ReturnType<typeof genericOAuth>[] {
  const name = signInWays(env).oidc;
  if (!name) return [];
  const issuer = env.OIDC_ISSUER!;
  const client = { clientId: env.OIDC_CLIENT_ID!, clientSecret: env.OIDC_CLIENT_SECRET! };
  return [
    genericOAuth({
      config: [
        {
          providerId: OIDC_ID,
          name,
          discoveryUrl: discoveryUrl(issuer),
          ...client,
          scopes: ['openid', 'email', 'profile'],
          pkce: true,
          requireIdTokenVerification: true,
          // The secret goes the way the provider says it takes it. Where it doesn't say, the standard has it in the Authorization header.
          getToken: async ({ code, codeVerifier, redirectURI }) => {
            const found = await discover(issuer);
            return validateAuthorizationCode({
              code,
              codeVerifier,
              redirectURI,
              options: client,
              tokenEndpoint: found.token_endpoint!,
              authentication: found.token_endpoint_auth_methods_supported?.includes('client_secret_post') ? 'post' : 'basic',
            });
          },
          mapProfileToUser: (profile) => ({
            name: String(profile.name ?? ([profile.given_name, profile.family_name].filter(Boolean).join(' ') || (profile.preferred_username ?? ''))),
          }),
        },
      ],
    }),
  ];
}
