import type { AddressFault } from '@almodeer/i18n';

/** Marks that turn a line's direction: they come along unseen where an address is copied out of Arabic words. */
const TURNS = /[\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g;

/** How long a server has to answer who it is. */
const ANSWERS_MS = 15_000;

/** Whether an address may be asked over a line that anybody on the way can read: only while the app is being developed, or where the app was built for exactly that one. */
type Open = (address: string) => boolean;

/** The server that somebody means by what they typed or pasted, a link of its own included, or null where it is no address. */
export function serverOf(typed: string, open: Open = () => false): string | null {
  const bare = typed.replace(TURNS, '').trim();
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(bare)?.[1]?.toLowerCase();
  if (!bare || /\s/.test(bare) || (scheme && scheme !== 'http' && scheme !== 'https')) return null;
  const rest = scheme ? bare.slice(bare.indexOf('//') + 2) : bare;
  const [host = ''] = rest.split(/[/?#]/);
  // A name that is one word leads nowhere outside a house, and one with an @ is somebody's email address.
  if (!/^(?:\[[0-9a-f:]+\]|[^\s:@[\]]+\.[^\s:@.[\]]+|localhost)(?::\d{1,5})?$/i.test(host)) return null;
  const plain = `http://${host.toLowerCase()}`;
  return scheme === 'http' && open(plain) ? plain : `https://${host.toLowerCase()}`;
}

/** The address as a person reads it. */
export const shown = (server: string): string => server.replace(/^https?:\/\//, '');

/** Asks what is there. Gives the server's own address, which may be another than the one it was asked at, or why it can't be used. */
export async function askServer(server: string, open: Open = () => false, get: typeof fetch = fetch): Promise<{ server: string } | { why: AddressFault }> {
  const late = new AbortController();
  const timer = setTimeout(() => late.abort(), ANSWERS_MS);
  try {
    const answer = await get(`${server}/api/config`, { headers: { accept: 'application/json' }, credentials: 'omit', signal: late.signal });
    if (answer.status >= 500) return { why: 'silent' };
    const said = answer.ok ? ((await answer.json().catch(() => null)) as { providers?: unknown } | null) : null;
    if (typeof said?.providers !== 'object' || said.providers === null) return { why: 'other' };
    // It sent us on, from its short address to its full one, say: a session is kept for the place that gives it.
    const own = answer.url ? serverOf(answer.url, open) : server;
    return own ? { server: own } : { why: 'other' };
  } catch {
    return { why: 'silent' };
  } finally {
    clearTimeout(timer);
  }
}
