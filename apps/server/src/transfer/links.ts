/**
 * Download links for exports (the Project plan as PDF or Excel, the commitments as a spreadsheet):
 * signed for one person, one path and the exact options chosen, for five minutes, like every other
 * download (docs/architecture.md section 8). The route checks access again, as that person.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { LINK_LIFETIME_MS } from '../files';

export interface LinkGrant {
  userId: string;
  orgId: string;
}

/** The text signed: the path and every parameter, in a fixed order. */
function signature(secret: string, path: string, params: Record<string, string>): Buffer {
  const canonical = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return createHmac('sha256', secret).update(`export:${path}?${canonical}`).digest();
}

/** A link to `path` with `params`, for one person, valid for five minutes. */
export function signLink(secret: string, path: string, params: Record<string, string>, grant: LinkGrant, now = Date.now()): string {
  const all = { ...params, u: grant.userId, o: grant.orgId, e: String(now + LINK_LIFETIME_MS) };
  return `${path}?${new URLSearchParams({ ...all, s: signature(secret, path, all).toString('base64url') })}`;
}

/**
 * The person and the parameters a link carries, or null if anything in it was altered or it has
 * expired. `names` are the parameters the route expects besides the grant; any other is refused.
 */
export function verifyLink(
  secret: string,
  path: string,
  query: Record<string, string | undefined>,
  names: readonly string[],
  now = Date.now(),
): { grant: LinkGrant; params: Record<string, string> } | null {
  const { u, o, e, s } = query;
  if (!u || !o || !e || !s || !/^\d{1,15}$/.test(e)) return null;
  const expires = Number(e);
  if (expires < now || expires > now + LINK_LIFETIME_MS) return null;
  const extra = Object.keys(query).filter((k) => !['u', 'o', 'e', 's'].includes(k));
  if (extra.some((k) => !names.includes(k))) return null;
  const params: Record<string, string> = {};
  for (const k of extra) params[k] = query[k] ?? '';
  const expected = signature(secret, path, { ...params, u, o, e });
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return { grant: { userId: u, orgId: o }, params };
}
