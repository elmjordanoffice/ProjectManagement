/**
 * How Deputy's runs for the words a document opens with ended: a report's (`draft_report`) and a closure pack's letter
 * (`draft_handover_letter`). Each run judges English and Arabic each for itself, and its row of What Deputy did keeps what became of
 * them, so both managers are told what is true of the words before them (docs/architecture.md section 4.2).
 */
import { sql, type Db, type Tx } from '@almodeer/db';
import type { Locale } from '@almodeer/i18n';
import type { ClaimedJob } from '../pipeline';
import { inputKey, type Sent } from './actions';

/** What became of Deputy's words in one language: they are in the document, a manager had written there meanwhile, or none of them could be kept. */
export type Came = 'written' | 'theirs' | 'dropped';
/** How the last run ended for one language, as its managers are told: Deputy's words stand, a manager's do that are newer than the asking, or Deputy couldn't write them. */
export type RunEnd = 'written' | 'theirs' | 'failed';

type WordsTask = 'draft_report' | 'draft_handover_letter';

/** Fingerprints of the words in each language, never the words. */
export type Standing = Partial<Record<Locale, string>>;
const NO_WORDS = inputKey(null);

/**
 * Records a run that ended without words. The server writes it whoever asked, since whoever did may manage the project no more
 * (`app.log_unwritten_words`, migration 0191).
 */
export async function logUnwritten(db: Db, job: ClaimedJob, promptVersion: string, error: string, sent: Sent): Promise<void> {
  const row = { error, model: sent.model ?? null, promptVersion, inputKey: sent.input === undefined ? null : inputKey(sent.input), usage: sent.usage ?? null };
  await db.execute(sql`select app.log_unwritten_words(${job.id}, ${job.attempts}, ${JSON.stringify(row)}::jsonb)`);
}

/** How Deputy's last run for a draft's words ended, for each of its languages, beside the words that stand there now. */
export async function runEnds(tx: Tx, task: WordsTask, subjectId: string, now: Standing): Promise<Partial<Record<Locale, RunEnd>>> {
  const last = (
    await tx.execute<{ status: string; error: string | null; proposal: Partial<Record<Locale, { came?: Came; asked?: string }>> | null }>(
      sql`select status, error, proposal from assistant_action where task = ${task} and subject_type = 'outgoing' and subject_id = ${subjectId} order by created_at desc, id desc limit 1`,
    )
  ).rows[0];
  // One that came too late, for a draft approved meanwhile, says nothing of the draft it is again.
  if (!last || last.error === 'not_draft') return {};
  const ends: Partial<Record<Locale, RunEnd>> = {};
  for (const [language, key] of Object.entries(now) as [Locale, string][]) {
    const { came, asked = NO_WORDS } = last.proposal?.[language] ?? {};
    if (came === 'written' || came === 'theirs') ends[language] = came;
    else if (came === 'dropped' || last.status === 'failed') ends[language] = asked === key ? 'failed' : 'theirs';
  }
  return ends;
}
