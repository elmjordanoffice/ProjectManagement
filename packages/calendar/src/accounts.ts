/**
 * Connecting an account: the person signs in at Microsoft or Google, agrees to what is asked, and comes back with a code that
 * the server turns into a refresh token. That token is a secret of theirs. It goes back to whoever called, to be encrypted and
 * kept, and is in no error, no address and no log (docs/architecture.md section 4.1).
 */
import type { Calendar, CalendarProvider, ConnectionUse } from './calendar';
import { CONNECTION_USES } from './calendar';
import { CalendarError } from './errors';
import { GoogleCalendar, GOOGLE, type GoogleRoots } from './google';
import { Asker, json, retryAfter, send, type Access } from './http';
import { GRAPH, MicrosoftCalendar } from './microsoft';
import type { StandInCalendars } from './standIn';

/** The app's own id and secret at the provider, which whoever hosts it registered once. */
export interface Registration {
  clientId: string;
  clientSecret: string;
}

/** Whose account it is. */
export interface Account {
  /** The provider's own lasting name for it, which tells two accounts apart. */
  account: string;
  address: string;
  /** Not a work account: Outlook.com, Hotmail or Gmail. */
  personal: boolean;
}

export interface Tokens {
  access: string;
  expires: Date;
  /** Null where the provider gave no new one, and the one before still holds. */
  refresh: string | null;
  /** The most that the person has agreed to. */
  use: ConnectionUse;
}

/** Why an account couldn't be connected, in the order of how often it happens. */
export const CONNECT_PROBLEMS = [
  /** They said no at the provider. */
  'refused',
  /** Their organisation lets nobody agree but its IT administrator. */
  'admin_approval_needed',
  /** They agreed to a part, and Almodeer needs the whole. */
  'permissions_missing',
  /** It took too long, was opened twice, or was begun by somebody else. */
  'expired',
  /** The app's own registration is turned down. Whoever hosts it has to mend it. */
  'registration',
  'provider_error',
] as const;
export type ConnectProblem = (typeof CONNECT_PROBLEMS)[number];

export class ConnectError extends Error {
  override readonly name = 'ConnectError';
  constructor(readonly code: ConnectProblem) {
    super(code);
  }
}

/** The app's registration no longer works, as when its secret has run out. To the person it is the provider failing; the log names it. */
export class RegistrationError extends CalendarError {
  override readonly name = 'RegistrationError' as 'CalendarError';
  constructor() {
    super('provider_error');
  }
}

export interface SignIn {
  readonly provider: CalendarProvider;
  /** The provider's page where the person agrees. `challenge` is PKCE's, and `address` the account to go on with where one is known. */
  page(ask: { use: ConnectionUse; redirect: string; state: string; challenge: string; address?: string }): string;
  /** What the provider says on the way back when there is no code. */
  refusal(error: string, description: string): ConnectProblem;
  finish(ask: { code: string; verifier: string; redirect: string }): Promise<Account & Tokens & { refresh: string }>;
  renew(refresh: string): Promise<Tokens>;
  /** Tells the provider that the account is no longer connected, where it has a way to be told. */
  forget(refresh: string): Promise<void>;
  calendar(account: Account, access: Access): Calendar;
}

interface Answer {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  id_token?: string;
  scope?: string;
  error?: string;
  error_codes?: number[];
  suberror?: string;
}

/** What each use needs, as the provider names it, and the most that what was agreed to covers. */
type Needs = Record<ConnectionUse, string[]>;
const upTo = (needs: Needs, use: ConnectionUse) => CONNECTION_USES.slice(0, CONNECTION_USES.indexOf(use) + 1).flatMap((u) => needs[u]);
function agreed(needs: Needs, scope: string | undefined): ConnectionUse | null {
  const given = new Set((scope ?? '').split(/\s+/).map((s) => s.toLowerCase()));
  const has = (use: ConnectionUse) => upTo(needs, use).every((s) => given.has(s.toLowerCase()) || given.has(`https://graph.microsoft.com/${s}`.toLowerCase()));
  return CONNECTION_USES.findLast(has) ?? null;
}

/** What the identity token says. It came straight from the provider over a checked line, so its signature proves nothing more. */
function claims(token: string | undefined, audience: string): Record<string, unknown> {
  try {
    const said = JSON.parse(Buffer.from(token!.split('.')[1]!, 'base64url').toString('utf8')) as Record<string, unknown>;
    if (said['aud'] === audience && typeof said['sub'] === 'string') return said;
  } catch {
    // Not a token.
  }
  throw new ConnectError('provider_error');
}

/** What the two have in common: one address for tokens, asked in OAuth 2.0's way. */
abstract class OAuth {
  protected abstract readonly tokens: string;
  protected abstract readonly needs: Needs;

  constructor(protected readonly registration: Registration) {}

  protected async token(ask: Record<string, string>): Promise<Answer> {
    const body = new URLSearchParams({ client_id: this.registration.clientId, client_secret: this.registration.clientSecret, ...ask });
    const answer = await send(this.tokens, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' }, body: body.toString() });
    const said = ((await json(answer)) ?? {}) as Answer;
    if (answer.status === 429 || answer.status === 503) throw new CalendarError('throttled', retryAfter(answer.headers.get('retry-after')), answer.status);
    if (said.error === 'invalid_client' || said.error === 'unauthorized_client') throw new RegistrationError();
    if (!said.error && (!answer.ok || !said.access_token)) throw new CalendarError('provider_error', null, answer.status);
    return said;
  }

  protected kept(said: Answer): Tokens | null {
    const use = agreed(this.needs, said.scope);
    return use && { access: said.access_token!, expires: new Date(Date.now() + Math.max((said.expires_in ?? 3600) - 120, 30) * 1000), refresh: said.refresh_token ?? null, use };
  }

  protected abstract who(said: Answer): Promise<Account>;
  abstract refusal(error: string, description: string): ConnectProblem;

  async finish({ code, verifier, redirect }: { code: string; verifier: string; redirect: string }): Promise<Account & Tokens & { refresh: string }> {
    try {
      const said = await this.token({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirect });
      // A code that was used or is too old is turned down in the same way as one that was never given.
      if (said.error) throw new ConnectError(said.error === 'invalid_grant' ? 'expired' : this.refusal(said.error, ''));
      const tokens = this.kept(said);
      if (!tokens) throw new ConnectError('permissions_missing');
      if (!tokens.refresh) throw new ConnectError('provider_error');
      return { ...(await this.who(said)), ...tokens, refresh: tokens.refresh };
    } catch (error) {
      if (error instanceof RegistrationError) throw new ConnectError('registration');
      if (error instanceof CalendarError) throw new ConnectError('provider_error');
      throw error;
    }
  }

  async renew(refresh: string): Promise<Tokens> {
    const said = await this.token({ grant_type: 'refresh_token', refresh_token: refresh });
    const wants = [said.suberror, ...(said.error_codes ?? []).map(String)];
    if (said.error) throw new CalendarError(wants.includes('consent_required') || wants.includes('65001') ? 'consent_needed' : said.error === 'invalid_grant' || said.error === 'interaction_required' ? 'not_connected' : 'provider_error');
    const tokens = this.kept(said);
    if (!tokens) throw new CalendarError('consent_needed');
    return tokens;
  }
}

/** The tenant that every personal Microsoft account is in. */
const PERSONAL = '9188040d-6c67-4c5b-b112-36a304b66dad';

export class MicrosoftSignIn extends OAuth implements SignIn {
  readonly provider = 'microsoft';
  protected readonly needs: Needs = {
    meetings: ['User.Read', 'Calendars.ReadWrite'],
    transcripts: ['OnlineMeetings.ReadWrite', 'OnlineMeetingTranscript.Read.All'],
    recordings: ['OnlineMeetingRecording.Read.All'],
  };
  protected readonly tokens: string;
  private readonly authority: string;

  constructor(
    registration: Registration,
    /** `common` takes an account of any organisation. */
    tenant = 'common',
    login = 'https://login.microsoftonline.com',
    private readonly graph = GRAPH,
  ) {
    super(registration);
    this.authority = `${login}/${encodeURIComponent(tenant)}/oauth2/v2.0`;
    this.tokens = `${this.authority}/token`;
  }

  page({ use, redirect, state, challenge, address }: Parameters<SignIn['page']>[0]): string {
    return `${this.authority}/authorize?${new URLSearchParams({
      client_id: this.registration.clientId,
      response_type: 'code',
      response_mode: 'query',
      redirect_uri: redirect,
      scope: ['openid', 'email', 'profile', 'offline_access', ...upTo(this.needs, use)].join(' '),
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      ...(address ? { login_hint: address } : { prompt: 'select_account' }),
    })}`;
  }

  refusal(error: string, description: string): ConnectProblem {
    if (/AADSTS(90094|90095|65001)\b/.test(description) || error === 'consent_required') return 'admin_approval_needed';
    return error === 'access_denied' ? 'refused' : error === 'invalid_client' || error === 'unauthorized_client' ? 'registration' : 'provider_error';
  }

  protected async who(said: Answer): Promise<Account> {
    const { sub, tid } = claims(said.id_token, this.registration.clientId);
    const me = await new Asker(async () => said.access_token!, () => null).read<{ mail?: string | null; userPrincipalName?: string }>(`${this.graph}/me?$select=mail,userPrincipalName`);
    const address = me.mail ?? me.userPrincipalName;
    if (!address) throw new ConnectError('provider_error');
    return { account: sub as string, address, personal: tid === PERSONAL };
  }

  /** Microsoft has no address to tell this to. The person can also take it back themselves, in their own account's list of apps. */
  async forget(): Promise<void> {}

  calendar(account: Account, access: Access): Calendar {
    return new MicrosoftCalendar(access, account, this.graph);
  }
}

const SCOPE = 'https://www.googleapis.com/auth/';

export interface GoogleAuthRoots {
  page: string;
  tokens: string;
  revoke: string;
}
const GOOGLE_AUTH: GoogleAuthRoots = { page: 'https://accounts.google.com/o/oauth2/v2/auth', tokens: 'https://oauth2.googleapis.com/token', revoke: 'https://oauth2.googleapis.com/revoke' };

export class GoogleSignIn extends OAuth implements SignIn {
  readonly provider = 'google';
  protected readonly needs: Needs = {
    meetings: [`${SCOPE}calendar.events.owned`, `${SCOPE}calendar.events.freebusy`],
    transcripts: [`${SCOPE}meetings.space.readonly`, `${SCOPE}meetings.space.settings`],
    recordings: [`${SCOPE}drive.meet.readonly`],
  };
  protected readonly tokens: string;

  constructor(
    registration: Registration,
    private readonly auth: GoogleAuthRoots = GOOGLE_AUTH,
    private readonly roots: GoogleRoots = GOOGLE,
  ) {
    super(registration);
    this.tokens = auth.tokens;
  }

  page({ use, redirect, state, challenge, address }: Parameters<SignIn['page']>[0]): string {
    return `${this.auth.page}?${new URLSearchParams({
      client_id: this.registration.clientId,
      response_type: 'code',
      redirect_uri: redirect,
      scope: ['openid', 'email', ...upTo(this.needs, use)].join(' '),
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      // Google gives a refresh token only when it is asked for work offline, and a new one only when it asks the person again.
      access_type: 'offline',
      prompt: address ? 'consent' : 'consent select_account',
      ...(address ? { login_hint: address } : {}),
    })}`;
  }

  refusal(error: string): ConnectProblem {
    if (error === 'admin_policy_enforced' || error === 'org_internal') return 'admin_approval_needed';
    return error === 'access_denied' ? 'refused' : error === 'invalid_client' || error === 'unauthorized_client' || error === 'redirect_uri_mismatch' ? 'registration' : 'provider_error';
  }

  protected async who(said: Answer): Promise<Account> {
    const { sub, email, hd } = claims(said.id_token, this.registration.clientId);
    if (typeof email !== 'string') throw new ConnectError('provider_error');
    return { account: sub as string, address: email, personal: typeof hd !== 'string' };
  }

  /** Takes back everything the person agreed to for this app, at Google itself. */
  async forget(refresh: string): Promise<void> {
    await send(this.auth.revoke, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: refresh }).toString() });
  }

  calendar(account: Account, access: Access): Calendar {
    return new GoogleCalendar(access, account.address, this.roots);
  }
}

/** The stand-in agrees at once and sends the person back to where they came from, with the address they gave as its account. */
export class StandInSignIn implements SignIn {
  readonly provider = 'stand_in';

  constructor(private readonly calendars: StandInCalendars) {}

  page({ redirect, state, use, address }: Parameters<SignIn['page']>[0]): string {
    return `${redirect}?${new URLSearchParams({ state, code: Buffer.from(JSON.stringify([use, address ?? 'someone@stand-in.example'])).toString('base64url') })}`;
  }

  refusal(): ConnectProblem {
    return 'refused';
  }

  async finish({ code }: { code: string }): Promise<Account & Tokens & { refresh: string }> {
    const [use, address] = JSON.parse(Buffer.from(code, 'base64url').toString('utf8')) as [ConnectionUse, string];
    return { account: address, address, personal: false, ...(await this.renew(use)), refresh: use };
  }

  /** Its refresh token is only what was agreed to. */
  async renew(refresh: string): Promise<Tokens> {
    return { access: 'stand-in', expires: new Date(Date.now() + 3_600_000), refresh: null, use: refresh as ConnectionUse };
  }

  async forget(): Promise<void> {}

  calendar(account: Account): Calendar {
    return this.calendars.calendarOf(account.address);
  }
}
