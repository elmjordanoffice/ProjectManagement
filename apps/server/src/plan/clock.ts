/**
 * The project's clock (docs/architecture.md section 3.19): a stored time that a page shows as a day is sent
 * as the project's day, in its time zone and on its calendar, so no page turns it into a day by the clock of
 * the machine it is read on. `pinned` is ALMODEER_TODAY in development and tests, which moves the project's
 * calendar and nothing else.
 */
import { TRPCError } from '@trpc/server';
import { sql, type Tx } from '@almodeer/db';
import { projectDayOf, type ProjectClock } from '@almodeer/domain';
import { todayIn } from './snapshot';

/** The clock of a project in this time zone; `now` is the database's own where the caller has read it. */
export function clockIn(timeZone: string, pinned: string | undefined, now: Date = new Date()): ProjectClock {
  return { today: todayIn(timeZone, pinned), timeZone, now };
}

/** The clock of a project the caller can see. */
export async function projectClock(tx: Tx, projectId: string, pinned: string | undefined): Promise<ProjectClock> {
  const row = (await tx.execute<{ time_zone: string; now: Date }>(sql`select time_zone, now() as now from project where id = ${projectId}`)).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return clockIn(row.time_zone, pinned, new Date(row.now));
}

/** The project's day of a time that may not have come yet: none while there is none. */
export function dayOrNone(clock: ProjectClock, at: Date | string | null): string | null {
  return at === null ? null : projectDayOf(clock, at);
}

/** The project's day the database kept for something, or for a row from before it kept one, the day of its time. */
export function keptDay(clock: ProjectClock, on: string | null, at: Date | string | null): string | null {
  return on ?? dayOrNone(clock, at);
}
