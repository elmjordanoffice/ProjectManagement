/**
 * The other devices and browsers that somebody is signed in on: every open session of theirs but the one that asks. How many there
 * are is all that is ever told. Ending them takes their rows away, which every page open there hears at once (migration 0226).
 */
import type pg from 'pg';
import { log } from './logger';

export interface OtherDevices {
  count: () => Promise<number>;
  signOut: () => Promise<void>;
}

/** `auth` is the sign-in service's own connection, which alone reaches the sessions; `ended` runs once some were ended. */
export function otherDevices(auth: pg.Pool, { id, userId }: { id: string; userId: string }, ended: () => void): OtherDevices {
  return {
    count: async () => (await auth.query<{ n: number }>('select count(*)::int as n from auth.session where user_id = $1 and id <> $2 and expires_at > now()', [userId, id])).rows[0]!.n,
    signOut: async () => {
      const { rowCount } = await auth.query('delete from auth.session where user_id = $1 and id <> $2', [userId, id]);
      ended();
      log('info', 'session.end_others', { user: userId, sessions: rowCount });
    },
  };
}
