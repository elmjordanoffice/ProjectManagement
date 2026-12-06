import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { createAuthEndpoint } from 'better-auth/api';
import { setSessionCookie } from 'better-auth/cookies';
import type pg from 'pg';
import { z } from 'zod';
import * as authSchema from '@almodeer/db/auth-schema';
import { createAuthDb } from '@almodeer/db';
import { uuidv7 } from '@almodeer/domain';
import type { Env } from './env';
import { log } from './logger';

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

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_ORIGIN],
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    socialProviders,
    // A sign-in joins an existing account with the same email only when the provider confirms the
    // address. No provider is trusted without that: a Microsoft directory can carry an address its
    // administrator typed in, and joining on it would hand over someone else's account.
    account: { accountLinking: { enabled: true, trustedProviders: [] } },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    // A sign-in that fails after leaving for Google or Microsoft returns to the app's own sign-in
    // screen, which explains it in the person's language, never to the library's English error page.
    onAPIError: { errorURL: `${env.APP_ORIGIN}/sign-in` },
    // Both follow the server's own reading of NODE_ENV (unset means production), not Better Auth's,
    // which treats an unset NODE_ENV as not production and would then drop the Secure flag and the
    // sign-in rate limit. A server reached over https always sets Secure cookies.
    rateLimit: { enabled: env.NODE_ENV === 'production' },
    advanced: {
      database: { generateId: () => uuidv7() },
      cookiePrefix: 'almodeer',
      useSecureCookies: env.NODE_ENV === 'production' || new URL(env.BETTER_AUTH_URL).protocol === 'https:',
    },
    databaseHooks: {
      user: {
        create: { after: async (user) => register(user) },
        update: { after: async (user) => register(user) },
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
    plugins: env.devSignIn ? [devSignIn()] : [],
  });
}

export type Auth = ReturnType<typeof createAuth>;
