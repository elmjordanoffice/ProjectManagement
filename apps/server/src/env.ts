import { z } from 'zod';
import { proxiesFrom } from './clientAddress';
import { PlainError } from './plain';

/** A setting that is missing or wrong. */
export class SettingError extends PlainError {}

/** A web address with nothing after the host, kept as browsers write an origin, so `https://pm.example.com/` is the same as without the slash. */
const address = z.string().transform((value, ctx) => {
  const url = URL.canParse(value) ? new URL(value) : null;
  if (!url || !/^https?:$/.test(url.protocol) || url.pathname !== '/' || url.search || url.hash || url.username) {
    ctx.addIssue({ code: 'custom', message: 'must be a web address with nothing after the host, such as https://almodeer.example.com' });
    return z.NEVER;
  }
  return url.origin;
});

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;
const DOMAIN = /^@[a-z0-9-]+(\.[a-z0-9-]+)+$/;

/** Email addresses and whole domains (`@example.com`), separated by commas, spaces or new lines. */
const emails = z.string().transform((value, ctx) => {
  const list = value.split(/[\s,;]+/).filter(Boolean).map((entry) => entry.toLowerCase());
  const wrong = list.find((entry) => !EMAIL.test(entry) && !DOMAIN.test(entry));
  if (wrong) {
    ctx.addIssue({ code: 'custom', message: `holds “${wrong}”, which is neither an email address (name@example.com) nor a domain with its @ (@example.com)` });
    return z.NEVER;
  }
  return list;
});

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
  /** The certificate authority a managed database signs its certificate with (database.ts): the file that holds it, or the certificate itself. */
  DATABASE_CA_FILE: z.string().optional(),
  DATABASE_CA_CERT: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(32, 'must be at least 32 characters'),
  /** The address people open. */
  BETTER_AUTH_URL: address,
  /** The web app's address when it is not the server's own, as with the development web server. */
  APP_ORIGIN: address.optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_TENANT_ID: z.string().default('common'),
  /** Any provider that speaks OpenID Connect: its issuer, as its discovery document names it. */
  OIDC_ISSUER: z.url({ protocol: /^https?$/, error: 'must be the address of the provider, such as https://login.example.com' }).optional(),
  OIDC_CLIENT_ID: z.string().optional(),
  OIDC_CLIENT_SECRET: z.string().optional(),
  /** What the sign-in button calls the provider. */
  OIDC_NAME: z.string().trim().max(40).optional(),
  /**
   * Who may open an account: `invited` takes people with an open invitation and those
   * ALMODEER_SIGN_UP_EMAILS names; `anyone` takes everyone the sign-in providers let through.
   * Unset: `invited` in production, so a private copy stays private until someone says otherwise.
   */
  ALMODEER_SIGN_UP: z.enum(['invited', 'anyone']).optional(),
  ALMODEER_SIGN_UP_EMAILS: emails.default([]),
  /** The proxies or load balancers in front of this server, whose word on where a request comes from is taken (clientAddress.ts): addresses, ranges, or `private`. */
  TRUSTED_PROXIES: z.string().refine((v) => proxiesFrom(v) !== null, 'must be addresses, ranges such as 10.0.0.0/16, or the word private, separated by commas').default(''),
  ALMODEER_DEV_SIGNIN: z.string().optional(),
  WEB_DIST: z.string().optional(),
  /** Where uploaded files are kept, encrypted: in a folder on a disk that lasts (FILE_STORAGE_DIR), or in S3-compatible object storage (the S3_ settings). */
  FILE_STORAGE: z.enum(['disk', 's3']).default('disk'),
  FILE_STORAGE_DIR: z.string().min(1).default('.data/files'),
  S3_BUCKET: z.string().min(1).optional(),
  /** The bucket's region; a store without regions says what to put here, often `auto` or `us-east-1`. */
  S3_REGION: z.string().min(1).optional(),
  /** The store's address, when it is not AWS. */
  S3_ENDPOINT: z.url({ protocol: /^https?$/, error: 'must be the address of the object store, such as https://storage.example.com' }).optional(),
  /** Whether the bucket is named in the path. Unset: for every store but AWS, which wants it in the host. */
  S3_PATH_STYLE: z.enum(['0', '1']).optional(),
  /** Goes before every name in the bucket, when it holds other things too, such as `almodeer/`. */
  S3_PREFIX: z.string().regex(/^([A-Za-z0-9_.-]+\/)+$/, 'must be letters, digits, dots, dashes and underscores, ending in a slash, such as almodeer/').optional(),
  /** 32 random bytes, base64: the AES-256-GCM key for files at rest. */
  FILE_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 random bytes in base64 (openssl rand -base64 32)'),
  /** A second key, while the first is being changed: it opens the files it sealed, and seals none (`seal-again`, start.ts). */
  FILE_ENCRYPTION_OTHER_KEY: z
    .string()
    .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 random bytes in base64, as FILE_ENCRYPTION_KEY is')
    .optional(),
  /** Signs the five-minute download links. */
  FILE_SIGNING_SECRET: z.string().min(32, 'must be at least 32 characters'),
  /** Set to 0 to run the server without the background worker, when a separate one runs, and to `only` for that separate one. */
  ALMODEER_WORKER: z.enum(['0', '1', 'only']).default('1'),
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
  /** The most Deputy may use for one organisation in a day, in millions of tokens as they are paid for (deputyDay.ts). */
  ALMODEER_DEPUTY_DAY_LIMIT: z.coerce.number().positive().max(100_000).default(30),
});

/** Every setting this file reads, for the test that compares them with docs/settings.md. */
export const SETTINGS = Object.keys(schema.shape);

type Parsed = z.infer<typeof schema>;
export type Env = Omit<Parsed, 'APP_ORIGIN' | 'ALMODEER_SIGN_UP'> & {
  APP_ORIGIN: string;
  ALMODEER_SIGN_UP: 'invited' | 'anyone';
  devSignIn: boolean;
};

type Source = Record<string, string | undefined>;

/** A host's settings page often keeps a line left empty as an empty value, which means the same as none. */
const filled = (source: Source): Source => Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ''));

/** What is wrong with a setting, by its name and never by its value, which may be a secret. */
function inWords(issue: z.core.$ZodIssue, given: Source): string {
  const name = String(issue.path[0]);
  if (given[name] === undefined) return `${name} is not set.`;
  if (issue.code === 'invalid_value') return `${name} must be ${issue.values.map(String).join(' or ')}.`;
  return issue.code === 'custom' || !issue.message.startsWith('Invalid') ? `${name} ${issue.message}.` : `${name} is not a value it can have.`;
}

/** Sign-in with a provider needs its two halves; one alone would leave the button out without a word. */
const PAIRS = [
  ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
  ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET'],
  ['OIDC_ISSUER', 'OIDC_CLIENT_ID', 'OIDC_CLIENT_SECRET'],
] as const;

export function loadEnv(source: Source = process.env): Env {
  const given = filled(source);
  const read = schema.safeParse(given);
  if (!read.success) {
    throw new SettingError([...new Set(read.error.issues.map((issue) => inWords(issue, given)))].join('\n') + '\ndocs/settings.md says what each setting is and how to make it.');
  }
  const parsed = read.data;
  const production = parsed.NODE_ENV === 'production';
  const devSignIn = parsed.ALMODEER_DEV_SIGNIN === '1';
  if (devSignIn && production) {
    throw new SettingError('ALMODEER_DEV_SIGNIN is set in production. Remove it: development sign-in must never run in production.');
  }
  if (parsed.ALMODEER_TODAY && production) {
    throw new SettingError('ALMODEER_TODAY is set in production. Remove it: the plan must judge progress against the real date.');
  }
  if (parsed.ALMODEER_DEV_CLOCK === '1' && production) {
    throw new SettingError('ALMODEER_DEV_CLOCK is set in production. Remove it: nobody may move the date the plan judges progress against.');
  }
  if (parsed.AI_FIXTURES && production) {
    throw new SettingError('AI_FIXTURES is set in production. Remove it: hand-written test answers must never stand in for Deputy in production.');
  }
  const answers = given.AI_PROVIDER?.trim();
  if ((answers === 'fixture' || answers === 'replay') && production) {
    throw new SettingError(`AI_PROVIDER=${answers} is set in production. Use anthropic, or off: ${answers === 'fixture' ? 'hand-written' : 'recorded'} test answers must never stand in for Deputy in production.`);
  }
  if (given.AI_RECORD === '1' && production) {
    throw new SettingError('AI_RECORD is set in production. Remove it: it writes what Deputy reads and answers, people’s documents among it, to files that are not encrypted.');
  }
  if (parsed.FILE_STORAGE === 's3' && !(parsed.S3_BUCKET && (parsed.S3_REGION ?? given.AWS_REGION))) {
    throw new SettingError('FILE_STORAGE=s3 needs S3_BUCKET, the name of the bucket, and S3_REGION, its region.');
  }
  if (parsed.S3_BUCKET && !given.FILE_STORAGE) {
    throw new SettingError('S3_BUCKET is set, but FILE_STORAGE is not, so uploaded files would stay on this machine’s own disk. Set FILE_STORAGE=s3 to keep them in the bucket, or FILE_STORAGE=disk until they are moved there.');
  }
  for (const names of PAIRS) {
    const missing = names.filter((name) => !parsed[name]);
    if (missing.length > 0 && missing.length < names.length) {
      throw new SettingError(`${names.find((name) => parsed[name])} is set, but ${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not. Sign-in with that provider needs ${names.length > 2 ? 'all of them' : 'both'}.`);
    }
  }
  // This machine talking to itself is the one place where nobody in between can read along.
  const inTheOpen = (address: string) => {
    const { protocol, hostname } = new URL(address);
    return protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(hostname);
  };
  if (production && inTheOpen(parsed.BETTER_AUTH_URL)) {
    throw new SettingError('BETTER_AUTH_URL must start with https:// in production. A browser gives the sign-in back only over an encrypted connection, so over http nobody could sign in.');
  }
  if (production && parsed.OIDC_ISSUER && inTheOpen(parsed.OIDC_ISSUER)) {
    throw new SettingError('OIDC_ISSUER must start with https:// in production. Over http, anyone on the way could say who is signing in.');
  }
  return {
    ...parsed,
    APP_ORIGIN: parsed.APP_ORIGIN ?? parsed.BETTER_AUTH_URL,
    ALMODEER_SIGN_UP: parsed.ALMODEER_SIGN_UP ?? (production ? 'invited' : 'anyone'),
    devSignIn,
  };
}

export interface SignInWays {
  google: boolean;
  microsoft: boolean;
  /** The other provider, by the name on its button; null when none is set. */
  oidc: string | null;
}

/** The ways to sign in that the settings give this copy. */
export const signInWays = (env: Env): SignInWays => ({
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  microsoft: Boolean(env.MICROSOFT_CLIENT_ID && env.MICROSOFT_CLIENT_SECRET),
  oidc: env.OIDC_ISSUER && env.OIDC_CLIENT_ID && env.OIDC_CLIENT_SECRET ? (env.OIDC_NAME ?? new URL(env.OIDC_ISSUER).hostname) : null,
});

/** Refuses a server that nobody could sign in to. The worker alone signs nobody in. */
export function requireSignIn(env: Env): void {
  const ways = signInWays(env);
  if (env.ALMODEER_WORKER === 'only' || env.devSignIn || ways.google || ways.microsoft || ways.oidc) return;
  throw new SettingError(
    'Nobody could sign in: no sign-in provider is set. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET, or OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET for another provider. docs/deploy.md says how to get them.',
  );
}

/** Whether ALMODEER_SIGN_UP_EMAILS names an address, by itself or by its whole domain. */
export function isNamed(env: Pick<Env, 'ALMODEER_SIGN_UP_EMAILS'>, email: string): boolean {
  const address = email.toLowerCase();
  return env.ALMODEER_SIGN_UP_EMAILS.some((entry) => (entry.startsWith('@') ? address.slice(address.lastIndexOf('@')) === entry : address === entry));
}
