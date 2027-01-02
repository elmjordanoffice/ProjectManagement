import { expo } from '@better-auth/expo';
import { betterAuth, type BetterAuthOptions, type BetterAuthPlugin } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type pg from 'pg';
import { z } from 'zod';
import * as authSchema from '@almodeer/db/auth-schema';
import { createAuthDb } from '@almodeer/db';
import { uuidv7 } from '@almodeer/domain';
import { CLIENT_ADDRESS } from './clientAddress';
import { isNamed, type Env } from './env';
import { fault, log } from './logger';
import { oidcPlugins } from './oidc';

/**
 * Development sign-in: creates a session for an existing user by email, with no password.
 * Registered only when ALMODEER_DEV_SIGNIN=1 outside production (enforced in env.ts).
 */
/** "nadia.karam@example.com" becomes "Nadia Karam". */
export function nameFromEmail(email: string): string {
  const local = email.split('@')[0] ?? email;
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ');
}

function devSignIn(): BetterAuthPlugin {
  return {
    id: 'almodeer-dev-sign-in',
    endpoints: {
      devSignIn: createAuthEndpoint(
        '/dev/sign-in',
        { method: 'POST', body: z.object({ email: z.email() }) },
        async (ctx) => {
          const email = ctx.body.email.toLowerCase();
          const found = await ctx.context.internalAdapter.findUserByEmail(email);
          // A new address gets an account, as a first Google or Microsoft sign-in would, so
          // invitations can be tried end to end without real accounts.
          const user =
            found?.user ??
            (await ctx.context.internalAdapter.createUser(
              { email, name: nameFromEmail(email), emailVerified: true },
              { method: 'almodeer-dev-sign-in' },
            ));
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          return ctx.json({ userId: user.id });
        },
      ),
    },
  };
}

/**
 * How an address of the phone app begins (`scheme` in apps/app/app.json). The system's browser hands somebody who signed in there
 * back to it, with the session, which that browser can't share with the app. No other app's address is a way back.
 */
const PHONE_APP = 'almodeer://';

/** As long as an account's name may be (`app_user_name_length`), and as an address of its picture may be. */
const MAX_NAME = 200;
const MAX_PICTURE = 2048;

export function createAuth(env: Env, authPool: pg.Pool) {
  const db = createAuthDb(authPool);

  const socialProviders: Parameters<typeof betterAuth>[0]['socialProviders'] = {};
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET };
  }
  if (env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET) {
    socialProviders.microsoft = {
      clientId: env.MICROSOFT_CLIENT_ID,
      clientSecret: env.MICROSOFT_CLIENT_SECRET,
      tenantId: env.MICROSOFT_TENANT_ID,
    };
  }

  // The sign-in service writes the product's user record through a narrow database function,
  // including whether the provider confirmed the email address: invitations need that.
  const register = async (user: { id: string; email: string; name: string; emailVerified: boolean }) => {
    await authPool.query('select app.register_app_user($1, $2, $3, $4)', [user.id, user.email, user.name || user.email, user.emailVerified]);
  };

  /** A provider, or a request of the person's own, may send a name or a picture of any length. The name ends where the product's own does, and no picture is longer than an address. */
  const sensible = (user: Record<string, unknown>) => ({
    data: {
      ...(typeof user.name === 'string' ? { name: [...user.name.trim()].slice(0, MAX_NAME).join('') } : {}),
      ...(typeof user.image === 'string' && user.image.length > MAX_PICTURE ? { image: null } : {}),
    },
  });

  const invited = async (email: string) => (await authPool.query('select app.has_open_invitation($1) as yes', [email])).rows[0]?.yes === true;

  /**
   * Who may open an account. It is asked for every new account, whichever way it is opened, and never for
   * someone who has one. Whatever the settings say, the provider must have confirmed the address: otherwise
   * whoever types somebody else's into a provider of their own holds the account on it, and its owner is kept
   * out. While accounts are for invited people (ALMODEER_SIGN_UP), the address must also be named or invited.
   * The code comes back to the app's sign-in screen, which says it in words.
   */
  const validateUserInfo: NonNullable<BetterAuthOptions['user']>['validateUserInfo'] = async ({ user, source }) => {
    if (source.action !== 'create-user') return;
    if (!user.email || user.emailVerified !== true) return { error: 'email_not_confirmed' };
    if (env.ALMODEER_SIGN_UP === 'anyone' || isNamed(env, user.email) || (await invited(user.email))) return;
    log('info', 'sign_up.not_invited');
    return { error: 'not_invited' };
  };

  /**
   * What the library has to say, in the server's own log. Its sentences can hold a person's name and address, as
   * a failed insert's do, so only a single word is kept, the code of what went wrong, and the word and number
   * a provider refused with, such as `invalid_client` for a wrong secret.
   */
  const said = (level: string, words: unknown, ...more: unknown[]) => {
    const about = more.find((one) => one !== null && typeof one === 'object') as { error?: unknown; status?: unknown } | undefined;
    const refusal = typeof about?.error === 'string' ? { refused: about.error } : fault(about);
    const status = typeof about?.status === 'number' ? about.status : undefined;
    log(level === 'error' ? 'error' : 'warn', 'sign_in.failed', { said: typeof words === 'string' ? words : undefined, ...refusal, status });
  };

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_ORIGIN, PHONE_APP],
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    socialProviders,
    // A sign-in joins an existing account with the same email only when the provider confirms the
    // address. No provider is trusted without that: a Microsoft directory can carry an address its
    // administrator typed in, and joining on it would hand over someone else's account.
    account: { accountLinking: { enabled: true, trustedProviders: [] } },
    user: { validateUserInfo },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    // A sign-in that fails after leaving for Google or Microsoft returns to the app's own sign-in
    // screen, which explains it in the person's language, never to the library's English error page.
    // An error it does not foresee is thrown on, and app.ts answers it as it does any other.
    onAPIError: { errorURL: `${env.APP_ORIGIN}/sign-in`, throw: true },
    logger: { level: 'warn', log: said },
    // Both follow the server's own reading of NODE_ENV (unset means production), not Better Auth's,
    // which treats an unset NODE_ENV as not production and would then drop the Secure flag and the
    // sign-in rate limit. A server reached over https always sets Secure cookies.
    // The count is kept in the database, so it holds over every server together and over a restart. Starting
    // a sign-in only leads to the provider, which has limits of its own; an office behind one address starts many.
    rateLimit: { enabled: env.NODE_ENV === 'production', storage: 'database', customRules: { '/sign-in/social': { window: 10, max: 30 } } },
    advanced: {
      // Worked out by the server itself (clientAddress.ts), never read from what a request brought.
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS] },
      database: { generateId: () => uuidv7() },
      cookiePrefix: 'almodeer',
      useSecureCookies: env.NODE_ENV === 'production' || new URL(env.BETTER_AUTH_URL).protocol === 'https:',
      // Where a sign-in may lead back to, and from where it may be asked for: only this copy's address and the phone app. The
      // library leaves the question out by its own reading too, wherever a host has a variable named TEST.
      ...(env.NODE_ENV === 'test' ? {} : { disableOriginCheck: false }),
    },
    databaseHooks: {
      user: {
        create: { before: async (user) => sensible(user), after: async (user) => register(user) },
        update: { before: async (user) => sensible(user), after: async (user) => register(user) },
      },
      session: {
        create: {
          after: async (session) => {
            await authPool.query('select app.record_sign_in($1)', [session.userId]);
            log('info', 'session.create', { user: session.userId });
          },
        },
      },
    },
    plugins: [expo(), ...oidcPlugins(env), ...(env.devSignIn ? [devSignIn()] : [])],
  });
}
