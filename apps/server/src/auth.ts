import { betterAuth, type BetterAuthPlugin } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthEndpoint } from 'better-auth/api';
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
function devSignIn(): BetterAuthPlugin {
  return {
    id: 'almodeer-dev-sign-in',
    endpoints: {
      devSignIn: createAuthEndpoint(
        '/dev/sign-in',
        { method: 'POST', body: z.object({ email: z.email() }) },
        async (ctx) => {
          const found = await ctx.context.internalAdapter.findUserByEmail(ctx.body.email.toLowerCase());
          if (!found) throw new APIError('NOT_FOUND', { message: 'No such user' });
          const session = await ctx.context.internalAdapter.createSession(found.user.id);
          await setSessionCookie(ctx, { session, user: found.user });
          return ctx.json({ userId: found.user.id });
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

  // The sign-in service writes the product's user record through a narrow database function.
  const register = async (user: { id: string; email: string; name: string }) => {
    await authPool.query('select app.register_app_user($1, $2, $3)', [user.id, user.email, user.name || user.email]);
  };

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    basePath: '/api/auth',
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_ORIGIN],
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    socialProviders,
    account: { accountLinking: { enabled: true, trustedProviders: ['google', 'microsoft'] } },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    advanced: {
      database: { generateId: () => uuidv7() },
      cookiePrefix: 'almodeer',
      useSecureCookies: env.NODE_ENV === 'production',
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
