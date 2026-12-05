import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8787),
  DATABASE_URL: z.string().min(1),
  AUTH_DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  BETTER_AUTH_URL: z.url(),
  APP_ORIGIN: z.url(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_TENANT_ID: z.string().default('common'),
  ALMODEER_DEV_SIGNIN: z.string().optional(),
  WEB_DIST: z.string().optional(),
});

export type Env = z.infer<typeof schema> & { devSignIn: boolean };

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.parse(source);
  const devSignIn = parsed.ALMODEER_DEV_SIGNIN === '1';
  if (devSignIn && parsed.NODE_ENV === 'production') {
    throw new Error('ALMODEER_DEV_SIGNIN is set in production. Remove it: development sign-in must never run in production.');
  }
  return { ...parsed, devSignIn };
}
