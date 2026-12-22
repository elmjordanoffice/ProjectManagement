/**
 * Who a browser is signed in as, kept for five seconds, for the one question that every open browser asks at
 * each change of a channel (`conversation.newer`): finding it out costs the server as much of its one thread as
 * the answer does (docs/conversation.md section 13.6).
 *
 * What the person may read is asked of the database every time, so someone taken off a project is refused at
 * once. Signing out, which one server is told of, empties this there; any other follows within the five seconds.
 */
const KEPT_MS = 5_000;
const KEPT_AT_MOST = 10_000;

export class SignedIn {
  private readonly kept = new Map<string, { userId: Promise<string | null>; until: number }>();

  constructor(private readonly find: (headers: Headers) => Promise<string | null>) {}

  /** Who sends these headers. Questions that come together are answered together, and "nobody" is never kept. */
  who(headers: Headers): Promise<string | null> {
    const cookie = headers.get('cookie');
    if (!cookie) return this.find(headers);
    const now = Date.now();
    // The oldest stand first, so what has run out is taken from the front.
    for (const [key, { until }] of this.kept) {
      if (until > now && this.kept.size <= KEPT_AT_MOST) break;
      this.kept.delete(key);
    }
    const known = this.kept.get(cookie);
    if (known) return known.userId;
    const entry = { userId: this.find(headers), until: now + KEPT_MS };
    this.kept.set(cookie, entry);
    const drop = () => {
      if (this.kept.get(cookie) === entry) this.kept.delete(cookie);
    };
    entry.userId.then((userId) => userId === null && drop(), drop);
    return entry.userId;
  }

  forget(): void {
    this.kept.clear();
  }
}
