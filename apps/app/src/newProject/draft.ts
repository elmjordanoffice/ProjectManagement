/**
 * A project that is being started, kept while the app is open: whoever leaves the page finds it as they left it, and the
 * contract is read on meanwhile. Nothing of it is on the server, and its files can't be kept on a device, so it ends with the app.
 */
import { useSyncExternalStore } from 'react';
import type { PickedFile } from '../lib/files';
import { onLeft } from '../lib/query';
import { holds } from '../lib/renew';
import type { readContract, Unreadable } from './data';
import { emptyForm, fillFromContract, isBegun, type ContractClause, type FileRow, type NewProjectForm } from './form';

export type Form = NewProjectForm<PickedFile>;
export type File = FileRow<PickedFile>;
export type Step = 'contract' | 'details' | 'people';

export interface Draft {
  form: Form;
  step: Step;
  /** How the reading of the files stands: null where there is nothing to read, or nobody to read it. */
  reading: 'busy' | 'stopped' | 'failed' | 'done' | null;
  /** The clauses that speak of how the work is to run. */
  ways: ContractClause[];
  /** Why a file can't be read, by its key. */
  refused: Readonly<Record<string, Unreadable>>;
  /** Codes the server refused: those of projects this person can't see are only known then. */
  taken: readonly string[];
}

export const emptyDraft = (ourParty: string): Draft => ({ form: emptyForm(ourParty), step: 'contract', reading: null, ways: [], refused: {}, taken: [] });

const drafts = new Map<string, Draft>();
const heard = new Set<() => void>();
const readings = new Map<string, AbortController>();

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => heard.delete(changed);
};

/** Keeps a draft, or with null forgets it and whatever was still being read for it. */
export function keepDraft(key: string, draft: Draft | null): void {
  if (draft) drafts.set(key, draft);
  else {
    stopReading(key);
    drafts.delete(key);
  }
  for (const changed of heard) changed();
}

onLeft(() => [...drafts.keys()].forEach((key) => keepDraft(key, null)));
holds(() => [...drafts.values()].some(({ form }) => isBegun(form, form.ourParty)));

/** One person's draft in one organisation. */
export const draftKey = (orgId: string, userId: string) => `${orgId} ${userId}`;

export const draftOf = (key: string): Draft | undefined => drafts.get(key);

export function useDraftOf(key: string): Draft | undefined {
  return useSyncExternalStore(listen, () => draftOf(key), () => undefined);
}

function stopReading(key: string): void {
  readings.get(key)?.abort();
  readings.delete(key);
}

/** Stops reading: the person types the details. */
export function stop(key: string): void {
  stopReading(key);
  const draft = drafts.get(key);
  if (draft?.reading === 'busy') keepDraft(key, { ...draft, reading: 'stopped' });
}

/**
 * Reads the files for what the person has not typed. Files changed since start it again, and what comes for the old ones is let
 * go. Whoever is still at the contract when it is done goes on to what it found, unless none of it could be read.
 */
export function read(key: string, codes: ReadonlySet<string>, reader: typeof readContract): void {
  stopReading(key);
  const draft = drafts.get(key);
  if (!draft) return;
  if (!draft.form.files.some((f) => f.kind === 'contract')) {
    keepDraft(key, { ...draft, reading: null, ways: [], refused: {} });
    return;
  }
  const going = new AbortController();
  readings.set(key, going);
  keepDraft(key, { ...draft, reading: 'busy', refused: {} });
  void reader(draft.form.files, going.signal).then((answer) => {
    const now = drafts.get(key);
    if (!now || readings.get(key) !== going) return;
    readings.delete(key);
    if (!answer) {
      keepDraft(key, { ...now, reading: 'failed' });
      return;
    }
    const left = [...answer.refused];
    const refused: Record<string, Unreadable> = {};
    for (const { key: of, name } of now.form.files) {
      const at = left.findIndex((r) => r.name === name);
      if (at >= 0) refused[of] = left.splice(at, 1)[0]!.reason;
    }
    const some = now.form.files.some((f) => f.kind === 'contract' && !refused[f.key]);
    keepDraft(key, { ...now, form: fillFromContract(now.form, answer.details, codes), reading: some ? 'done' : null, ways: answer.ways, refused, step: now.step === 'contract' && some ? 'details' : now.step });
  });
}
