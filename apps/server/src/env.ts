import { z } from 'zod';

const schema = z.object({
  /**
   * Unset means production. Development sign-in, the pinned date and hand-written AI answers are
   * accepted only when this says development or test, so forgetting to set it on a real server
   * keeps them off instead of switching them on.
   */
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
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
  /** Where uploaded files are kept, encrypted: in a folder on a disk that lasts (FILE_STORAGE_DIR), or in S3-compatible object storage (the S3_ settings). */
  FILE_STORAGE: z.enum(['disk', 's3']).default('disk'),
  FILE_STORAGE_DIR: z.string().min(1).default('.data/files'),
  S3_BUCKET: z.string().min(1).optional(),
  /** The bucket's region; a store without regions says what to put here, often `auto` or `us-east-1`. */
  S3_REGION: z.string().min(1).optional(),
  /** The store's address, when it is not AWS. */
  S3_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
  /** Whether the bucket is named in the path. Unset: for every store but AWS, which wants it in the host. */
  S3_PATH_STYLE: z.enum(['0', '1']).optional(),
  /** Goes before every name in the bucket, when it holds other things too, such as `almodeer/`. */
  S3_PREFIX: z.string().regex(/^([A-Za-z0-9_.-]+\/)+$/, 'S3_PREFIX must be letters, digits, dots, dashes and underscores, ending in a slash, such as almodeer/').optional(),
  /** 32 random bytes, base64: the AES-256-GCM key for files at rest. */
  FILE_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'FILE_ENCRYPTION_KEY must be 32 random bytes in base64 (openssl rand -base64 32)'),
  /** Signs the five-minute download links. */
  FILE_SIGNING_SECRET: z.string().min(32, 'FILE_SIGNING_SECRET must be at least 32 characters'),
  /** Set to 0 to run the server without the background worker (for example, when a separate worker process runs it). */
  ALMODEER_WORKER: z.enum(['0', '1']).default('1'),
  /** The Chromium that prints plan exports to PDF. Unset: the browser installed with playwright-core. */
  CHROMIUM_PATH: z.string().min(1).optional(),
  /**
   * Development and tests only: a module exporting `fixtures`, the hand-written answers the
   * `fixture` AI provider serves. Refused in production, like AI_PROVIDER=fixture itself.
   */
  AI_FIXTURES: z.string().min(1).optional(),
  /** Development and tests only: the date the plan treats as today, so screenshots and tests do not change by the day. */
  ALMODEER_TODAY: z.iso.date().optional(),
  /**
   * End-to-end tests only: '1' offers POST /api/dev/today, which moves the pinned day for everyone on
   * the server, as a journey moves the clock to close a sprint. The public demo (render.yaml) pins the
   * day without it, so no one there can move the shared demo's clock.
   */
  ALMODEER_DEV_CLOCK: z.enum(['0', '1']).optional(),
  /** How long a message waits before Deputy reads it, so that an exchange in progress is not cut in two. Tests and the demo set it to 0. */
  ALMODEER_DEPUTY_WAIT_MINUTES: z.coerce.number().int().min(0).max(60).default(5),
});

export type Env = z.infer<typeof schema> & { devSignIn: boolean };

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = schema.parse(source);
  const devSignIn = parsed.ALMODEER_DEV_SIGNIN === '1';
  if (devSignIn && parsed.NODE_ENV === 'production') {
    throw new Error('ALMODEER_DEV_SIGNIN is set in production. Remove it: development sign-in must never run in production.');
  }
  if (parsed.ALMODEER_TODAY && parsed.NODE_ENV === 'production') {
    throw new Error('ALMODEER_TODAY is set in production. Remove it: the plan must judge progress against the real date.');
  }
  if (parsed.ALMODEER_DEV_CLOCK === '1' && parsed.NODE_ENV === 'production') {
    throw new Error('ALMODEER_DEV_CLOCK is set in production. Remove it: nobody may move the date the plan judges progress against.');
  }
  if (parsed.AI_FIXTURES && parsed.NODE_ENV === 'production') {
    throw new Error('AI_FIXTURES is set in production. Remove it: hand-written test answers must never stand in for Deputy in production.');
  }
  if (parsed.FILE_STORAGE === 's3' && !(parsed.S3_BUCKET && (parsed.S3_REGION ?? source.AWS_REGION))) {
    throw new Error('FILE_STORAGE=s3 needs S3_BUCKET, the name of the bucket, and S3_REGION, its region.');
  }
  return { ...parsed, devSignIn };
}
