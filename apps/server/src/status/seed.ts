/**
 * The demo's first status snapshot (docs/reports-and-sponsor.md section 18.1, item 2): the rule run
 * at 09:00 on the demo's day, Wednesday 10 March 2027 in Riyadh, on the seeded records, and recorded
 * through `app.record_status`, as the server would on the first read, so its evidence fingerprint is
 * the database's. It is the rule's own snapshot, not an invented history: no earlier one is seeded.
 *
 * The demo pins its day, not its clock: the database keeps real time. `app.record_status` stamps a
 * snapshot with its column's default, now(); this one insert takes 09:00 in Riyadh on the latest day
 * that time has passed, so every snapshot the server records later is newer. Screens name a
 * snapshot's time on the project's day it was computed for (`computed_on`), so this one reads
 * "Last changed 10 March 2027, 09:00".
 */
import { createDb, createPool, DEMO, sql } from '@almodeer/db';
import { runStatus, type StatusRun } from './pipeline';

/** The demo's pinned day and the hour its first snapshot is recorded at, in the project's time zone. */
export const SEEDED_STATUS = { day: '2027-03-10', hour: 9, timeZone: 'Asia/Riyadh' } as const;

/** The latest moment at that hour, in that time zone, that is not after `now`. */
export function latestHourBefore(now: Date, hour: number, timeZone: string): Date {
  for (let back = 0; back < 3; back++) {
    const day = new Date(now.getTime() - back * 86_400_000);
    const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(day).split('-').map(Number) as [number, number, number];
    // The zone's offset at that hour, from how the zone writes the same instant.
    const guess = new Date(Date.UTC(y, m - 1, d, hour));
    let ahead = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(guess)) - hour;
    if (ahead > 12) ahead -= 24;
    if (ahead <= -12) ahead += 24;
    const at = new Date(guess.getTime() - ahead * 3_600_000);
    if (at.getTime() <= now.getTime()) return at;
  }
  throw new Error('No such hour in the last three days');
}

/** Records the demo's first snapshot, as Layla Haddad's first read would, with the owner role. */
export async function recordSeededStatus(ownerUrl: string, now: Date = new Date()): Promise<StatusRun> {
  const pool = createPool(ownerUrl, 1);
  try {
    const db = createDb(pool);
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', ${DEMO.users.layla.id}, true), set_config('app.org_id', ${DEMO.org}, true)`);
      const at = latestHourBefore(now, SEEDED_STATUS.hour, SEEDED_STATUS.timeZone).toISOString();
      await tx.execute(sql.raw(`alter table status_snapshot alter column computed_at set default '${at}'::timestamptz`));
      const run = await runStatus(tx, DEMO.project, DEMO.users.layla.id, SEEDED_STATUS.day);
      await tx.execute(sql`alter table status_snapshot alter column computed_at set default now()`);
      if (!run?.snapshot?.appended) throw new Error('The demo already has a status snapshot; seed the demo afresh first.');
      return run;
    });
  } finally {
    await pool.end();
  }
}
