/**
 * How every adapter asks its provider: with the person's own access, for a bounded time, and with each failure made one of
 * our own codes. What a provider says of a failure is read to tell which it is and then dropped: it can hold an address.
 */
import { CalendarError, type CalendarErrorCode } from './errors';

/** Gives the access token of the person the calls are made as. `again` when the provider has just turned the last one down. */
export type Access = (again?: boolean) => Promise<string>;

/** The words a provider names a failure by, whatever shape it sends them in. */
export type Explain = (status: number, body: unknown) => CalendarErrorCode | null;

export interface Ask {
  method?: 'GET' | 'POST' | 'PATCH';
  headers?: Record<string, string>;
  /** Sent as JSON. */
  json?: unknown;
  /** For a file, which is kept by another host and can take long to send: only its first answer is waited for. */
  file?: boolean;
}

const WAIT_MS = 30_000;

/** `Retry-After` is a number of seconds or a date. */
export function retryAfter(header: string | null, now = Date.now()): number | null {
  if (!header) return null;
  const seconds = /^\d+$/.test(header.trim()) ? Number(header) : Math.ceil((Date.parse(header) - now) / 1000);
  return Number.isFinite(seconds) ? Math.max(seconds, 1) : null;
}

export async function json(answer: Response): Promise<unknown> {
  try {
    return await answer.json();
  } catch {
    return null;
  }
}

/** No answer: the line is down, the name is unknown, or it took too long. The cause isn't passed on, because it can name the address asked. */
const silent = () => new CalendarError('provider_error');

export async function send(url: string, init: RequestInit, file = false): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const answer = await fetch(url, { ...init, redirect: file ? 'follow' : 'error', signal: stop.signal });
    if (file) return answer;
    // The body is read inside the time too, and handed on whole.
    const body = await answer.arrayBuffer();
    return new Response(body.byteLength ? body : null, { status: answer.status, headers: answer.headers });
  } catch {
    throw silent();
  } finally {
    clearTimeout(timer);
  }
}

/** Asks one provider's addresses as one person. */
export class Asker {
  constructor(
    private readonly access: Access,
    private readonly explain: Explain,
  ) {}

  async ask(url: string, { method = 'GET', headers, json: body, file }: Ask = {}): Promise<Response> {
    const once = async (token: string) =>
      send(
        url,
        {
          method,
          headers: { accept: 'application/json', ...headers, authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
          body: body === undefined ? undefined : JSON.stringify(body),
        },
        file,
      );
    let answer = await once(await this.access());
    if (answer.status === 401) answer = await once(await this.access(true));
    if (answer.ok) return answer;
    const said = this.explain(answer.status, await json(answer));
    if (said) throw new CalendarError(said, said === 'throttled' ? retryAfter(answer.headers.get('retry-after')) : null, answer.status);
    if (answer.status === 401) throw new CalendarError('not_connected', null, 401);
    if (answer.status === 403) throw new CalendarError('consent_needed', null, 403);
    if (answer.status === 404 || answer.status === 410) throw new CalendarError('not_found', null, answer.status);
    if (answer.status === 429 || answer.status === 503) throw new CalendarError('throttled', retryAfter(answer.headers.get('retry-after')), answer.status);
    throw new CalendarError('provider_error', null, answer.status);
  }

  async read<T>(url: string, ask?: Ask): Promise<T> {
    const body = await json(await this.ask(url, ask));
    if (!body || typeof body !== 'object') throw new CalendarError('provider_error');
    return body as T;
  }
}

/** A list in parts of at most so many. */
export const parts = <T>(list: readonly T[], most: number): T[][] => Array.from({ length: Math.ceil(list.length / most) }, (_, i) => list.slice(i * most, (i + 1) * most));

const DAY = 86_400_000;

/** A time in parts of at most so many days. */
export function spans(from: Date, to: Date, days: number): { from: Date; to: Date }[] {
  const found: { from: Date; to: Date }[] = [];
  for (let at = from.getTime(); at < to.getTime(); at += days * DAY) found.push({ from: new Date(at), to: new Date(Math.min(at + days * DAY, to.getTime())) });
  return found;
}

/** Turns what a provider calls a time into an instant, or refuses it: a wrong time is worse than none. */
export function instant(written: unknown): Date {
  const at = typeof written === 'string' ? new Date(written) : null;
  if (!at || Number.isNaN(at.getTime())) throw new CalendarError('provider_error');
  return at;
}
