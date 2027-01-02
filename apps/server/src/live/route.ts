/**
 * The one stream that an open browser hears every change on, as server-sent events: of every project the person may see in the
 * organisation that is open, and of its conversations. `at` names the project whose Schedule stands open in it, for "also open".
 * A browser's `EventSource` cannot send headers, so the organisation comes in the address. What the person hears of is asked again
 * every minute, and whether they are still signed in, so that somebody who left, was removed or whose session ended stops hearing.
 */
import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import type { Db } from '@almodeer/db';
import { fault, log } from '../logger';
import { hearsOf, NOTHING } from './hears';
import { holdOpen, type Listener, type LiveUpdates } from './updates';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Deps {
  db: Db;
  /** Who sends these headers. It never prolongs their session: a page that is only left open isn't somebody at work. */
  who: (headers: Headers) => Promise<{ id: string; name: string } | null>;
  updates: LiveUpdates;
  beatMs?: number;
}

export function liveRoute({ db, who, updates, beatMs }: Deps) {
  const routes = new Hono();
  routes.get('/api/live', async (c) => {
    const { headers } = c.req.raw;
    const person = await who(headers);
    if (!person) return c.json({ error: 'signInRequired' }, 401);
    const orgId = c.req.query('org') ?? '';
    const at = c.req.query('at') ?? null;
    if (!UUID.test(orgId) || (at !== null && !UUID.test(at))) return c.json({ error: 'invalid' }, 400);
    const read = () => hearsOf(db, { userId: person.id, orgId });
    const hears = await read();
    if (!hears) return c.json({ error: 'notAMember' }, 403);

    return streamSSE(c, async (stream) => {
      const one: Listener = {
        orgId,
        viewer: { userId: person.id, name: person.name },
        // Who else has a plan open is for those who read it.
        at: at !== null && ['ours', 'managers'].includes(hears.projects.get(at) ?? '') ? at : null,
        hears,
        read,
        tell: (event, data) => void stream.writeSSE({ event, data: JSON.stringify(data) }),
      };
      const still = async () => {
        const [same, now] = [(await who(headers))?.id === person.id, await read()];
        one.hears = (same && now) || NOTHING;
        // Before the stream ends they are told to ask who they are, and hear why from that answer.
        if (!same || !now) one.tell('you', {});
        return same && now !== null;
      };
      try {
        const leave = await updates.open(one);
        stream.onAbort(leave);
        await holdOpen(stream, still, beatMs, updates.ending);
        leave();
      } catch (error) {
        log('warn', 'live.stream_failed', fault(error));
      }
    });
  });
  return routes;
}
