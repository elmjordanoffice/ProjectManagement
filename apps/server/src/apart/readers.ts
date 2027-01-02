/** What is read apart from the server's own work (./index.ts): every kind of file somebody can send that holds more than a picture, and the words of a long contract. */
import { classifyArchiveFile, parseDocument, readJira, readTemplate } from '@almodeer/documents';
import { readBenefitSheet } from '../benefits/import';
import { readFinanceSheet } from '../budget/import';
import { contractSays } from '../newProject/contract';
import { calendarOf } from '../plan/snapshot';
import { datesIn, type ProjectWords } from '../reading/written';
import { readPlanFile } from '../transfer/planImport';

export const readers = {
  /** A contract, an annex or any other document, for its passages. */
  document: (bytes: Uint8Array) => parseDocument(bytes, { given: true }),
  /** A file for the archive: what it is, and whether it holds words. */
  archived: (bytes: Uint8Array) => classifyArchiveFile(bytes, { given: true }),
  plan: (bytes: Uint8Array, project: Parameters<typeof calendarOf>[0]) => readPlanFile(bytes, calendarOf(project)),
  finance: readFinanceSheet,
  benefits: readBenefitSheet,
  jira: readJira,
  template: readTemplate,
  /** What the contract of a project that is being started says, and the dates that a project's contract writes. */
  contract: (...given: Parameters<typeof contractSays>) => ({ ok: true as const, says: contractSays(...given) }),
  dates: ({ passages, answers, said }: ProjectWords) => ({ ok: true as const, says: datesIn(passages, answers, said) }),
} satisfies Record<string, (...given: never[]) => unknown>;

export type Readers = typeof readers;
export type Answer<K extends keyof Readers> = Awaited<ReturnType<Readers[K]>>;

/** What is said of a file whose reading had to be stopped: what is said of any file that can't be read. */
export const UNREAD: { [K in Exclude<keyof Readers, 'contract' | 'dates'>]: Answer<K> } & Record<'contract' | 'dates', { ok: false }> = {
  document: { ok: false, refused: 'unreadable' },
  archived: { ok: false, refused: 'unreadable' },
  plan: { ok: false, error: 'unreadable' },
  finance: { ok: false, error: 'unreadable' },
  benefits: { ok: false, error: 'unreadable' },
  jira: { ok: false, reason: 'unreadable' },
  template: { refused: 'unreadable' },
  contract: { ok: false },
  dates: { ok: false },
};
