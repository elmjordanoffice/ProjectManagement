/**
 * What a paper says when it takes the place of one that somebody may have read (docs/reports-and-sponsor.md section 12.8, decision
 * E186): that it was corrected, on the day it was approved again, and which version it replaces. The approval doesn't cover the
 * line, which nobody could word before the day it is approved.
 */
import { formatDate, interpolate, messages, type Locale } from '@almodeer/i18n';
import { sql } from '@almodeer/db';

/** The day a version was corrected and the day the one it replaces was approved, both on the project's calendar. */
export interface Corrected {
  on: string;
  earlier: string;
}

export function correctedLine(language: Locale, { on, earlier }: Corrected): string {
  const m = messages(language).reportFiles;
  const date = formatDate(language, on, 'long');
  if (earlier === on) return interpolate(m.correctedSameDay, { date });
  return interpolate(m.corrected, { date, earlier: formatDate(language, earlier, earlier.slice(0, 4) === on.slice(0, 4) ? 'dayMonth' : 'long') });
}

/**
 * When the version was approved that the report `o` replaces, as app.approved_report says it (migration 0210), for its managers:
 * the last one that somebody may have read and that said something else. Of a draft, the one that its next approval will replace.
 */
export const replacesAt = sql`(select max(e.approved_at) from outgoing_approval e join report_given g on g.approval_id = e.id
  where e.outgoing_id = o.id and e.content_hash <> o.content_hash
    and (o.status = 'draft' or (e.approved_at, e.id) < (select a.approved_at, a.id from outgoing_approval a where a.outgoing_id = o.id order by a.approved_at desc, a.id desc limit 1)))`;
