/**
 * The state each document's thumbnail carries as a stone and a word (docs/redesign.md section 3,
 * Documents). The contract's thumbnail carries where Deputy's reading stands, for the managers who
 * see it: not read yet, waiting, reading or stopped. Once the reading is done, each thumbnail,
 * the contract's too, counts the facts read from its own file, as the list does: how many wait for
 * the managers' review, or how many are confirmed. The reading's count across every file is the
 * reading panel's, not one file's. A file also says first when it is being processed, could not be
 * read or is not shared with the reader.
 */
import { formatNumber, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import type { StatusTone } from '../../ui/statusColours';

export interface TileDocument {
  kind: string;
  status: 'uploaded' | 'parsing' | 'parsed' | 'refused' | 'failed';
  access: 'content' | 'metadata';
  facts: { total: number; confirmed: number };
}

export interface TileReading {
  canManage: boolean;
  run: { status: 'queued' | 'running' | 'succeeded' | 'failed' } | null;
}

export interface TileState {
  word: string;
  tone: StatusTone;
}

export function tileState(locale: Locale, m: Messages, doc: TileDocument, reading: TileReading | null, isContract: boolean): TileState | null {
  if (doc.status === 'uploaded' || doc.status === 'parsing') return { word: m.documents.processing, tone: 'grey' };
  if (doc.status === 'refused') return { word: m.documents.refused, tone: 'red' };
  if (doc.status === 'failed') return { word: m.documents.failed, tone: 'red' };
  if (doc.access !== 'content') return { word: m.documents.notShared, tone: 'grey' };
  if (isContract && reading?.canManage) {
    const run = reading.run;
    if (!run) return { word: m.documents.notRead, tone: 'grey' };
    if (run.status === 'queued') return { word: m.reading.queued, tone: 'grey' };
    if (run.status === 'running') return { word: m.reading.running, tone: 'grey' };
    if (run.status === 'failed') return { word: m.reading.failedTitle, tone: 'red' };
  }
  // The facts of this file still waiting for review: those neither confirmed, corrected nor rejected.
  const waiting = doc.facts.total - doc.facts.confirmed;
  if (reading?.canManage && waiting > 0) return { word: pluralise(locale, m.reading.toReview, waiting), tone: 'ink' };
  if (doc.facts.total > 0) {
    const word = pluralise(locale, m.documents.factsConfirmed, doc.facts.total, { confirmed: formatNumber(locale, doc.facts.confirmed) });
    return { word, tone: doc.facts.confirmed === doc.facts.total ? 'green' : 'grey' };
  }
  return null;
}
