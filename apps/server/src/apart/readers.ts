/** What is read apart from the server's own work (./index.ts): every kind of file somebody can send that holds more than a picture. */
import { classifyArchiveFile, parseDocument, readJira, readTemplate } from '@almodeer/documents';
import { readBenefitSheet } from '../benefits/import';
import { readFinanceSheet } from '../budget/import';
import { calendarOf } from '../plan/snapshot';
import { readPlanFile } from '../transfer/planImport';

export const readers = {
  /** A contract, an annex or any other document, for its passages. */
  document: parseDocument,
  /** A file for the archive: what it is, and whether it holds words. */
  archived: classifyArchiveFile,
  plan: (bytes: Uint8Array, project: Parameters<typeof calendarOf>[0]) => readPlanFile(bytes, calendarOf(project)),
  finance: readFinanceSheet,
  benefits: readBenefitSheet,
  jira: readJira,
  template: readTemplate,
} satisfies Record<string, (bytes: Uint8Array, ...given: never[]) => unknown>;

export type Readers = typeof readers;
export type Answer<K extends keyof Readers> = Awaited<ReturnType<Readers[K]>>;

/** What is said of a file whose reading had to be stopped: what is said of any file that can't be read. */
export const UNREAD: { [K in keyof Readers]: Answer<K> } = {
  document: { ok: false, refused: 'unreadable' },
  archived: { ok: false, refused: 'unreadable' },
  plan: { ok: false, error: 'unreadable' },
  finance: { ok: false, error: 'unreadable' },
  benefits: { ok: false, error: 'unreadable' },
  jira: { ok: false, reason: 'unreadable' },
  template: { refused: 'unreadable' },
};
