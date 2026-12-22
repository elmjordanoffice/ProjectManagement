/**
 * The archive's items as the reader may read them (`app.archive_items`), each dated on the project's calendar
 * (docs/architecture.md section 3.19). The database keeps the project's day with every file, with a plan's
 * approval and with a document's sending; for a plan still in draft and a document not yet sent it has only
 * the time, whose day is the project's here and never the machine's.
 */
import { sql, type Tx } from '@almodeer/db';
import { projectDayOf, type ArchiveItemType, type FileLifecycle, type Stage } from '@almodeer/domain';
import { projectClock } from '../plan/clock';

export type ArchiveItemRow = {
  item_type: ArchiveItemType;
  id: string;
  title: string | null;
  sub_kind: string | null;
  label: string | null;
  stage: Stage;
  lifecycle: FileLifecycle;
  dated_on: string;
  version_number: number | null;
  version_count: number | null;
  tags: string[];
  added_by_name: string | null;
  added_on: string;
  access: 'content' | 'metadata';
  text_state: 'text' | 'scan' | 'image' | 'none';
  content_type: string | null;
  size_bytes: string | number | null;
  task_id: string | null;
  task_name: string | null;
  linked_id: string | null;
  has_thumbnail: boolean;
  description: string | null;
  file_name: string | null;
  created_at: Date;
};

type TimedRow = ArchiveItemRow & { approved_at: Date | null; ours: boolean };

/** Every item of the project the reader may read, oldest first: none for someone who may not read the project. */
export async function archiveItems(tx: Tx, projectId: string, pinned: string | undefined): Promise<ArchiveItemRow[]> {
  const rows = (
    await tx.execute<TimedRow>(
      sql`select i.*, o.approved_at, o.id is not null as ours
          from app.archive_items(${projectId}) i left join outgoing o on i.item_type = 'outgoing' and o.id = i.id
          order by i.created_at, i.id`,
    )
  ).rows;
  if (rows.length === 0) return [];
  const clock = await projectClock(tx, projectId, pinned);
  return rows.map(({ approved_at, ours, ...r }) => {
    const madeOn = projectDayOf(clock, r.created_at);
    if (r.item_type === 'plan' && r.lifecycle === 'draft') return { ...r, dated_on: madeOn, added_on: madeOn };
    // Only the managers read the document itself: everyone else reads it from the day it was sent, which is kept.
    if (r.item_type === 'outgoing' && ours) {
      const sent = r.lifecycle === 'sent' || r.lifecycle === 'signed';
      return { ...r, added_on: madeOn, dated_on: sent ? r.dated_on : approved_at ? projectDayOf(clock, approved_at) : madeOn };
    }
    return r;
  });
}
