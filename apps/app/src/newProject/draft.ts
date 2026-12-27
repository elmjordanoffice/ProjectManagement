/**
 * A project that is being started. Whoever leaves the page finds it as they left it, and the contract is read on meanwhile.
 * Nothing of it is on the server. This device keeps it as it keeps any draft (`drafts/store.ts`), so it is there again after the
 * app was closed, until the project starts, it is cleared, or the person signs out. Its files end with the app: a browser
 * hands a file over once, so what they were is named, and they are chosen again.
 */
import { useSyncExternalStore } from 'react';
import { draftName, NEW, type DraftName } from '../drafts/names';
import { draftAt, watchDrafts, writeDraft } from '../drafts/store';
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
  /** The files it had when the app was closed, to be chosen again. */
  away: readonly Away[];
}
export type Away = Pick<File, 'name' | 'kind'>;

export const emptyDraft = (ourParty: string): Draft => ({ form: emptyForm(ourParty), step: 'contract', reading: null, ways: [], refused: {}, taken: [], away: [] });

/** One person's draft in one organisation. */
export const draftKey = (orgId: string, userId: string): DraftName => draftName('newProject', NEW, { person: userId, organisation: orgId, project: null });

/** What the device keeps of it. */
type Written = Pick<Draft, 'step' | 'ways' | 'taken' | 'away'> & { form: Omit<Form, 'files'> };
const writtenOf = ({ form: { files, ...form }, step, ways, taken, away }: Draft): Written => ({ form, step, ways, taken, away: [...away, ...files.map(({ name, kind }) => ({ name, kind }))] });
/** Where it had files it opens at them, and says that they are to be chosen again. */
const broughtBack = ({ form, step, ways, taken, away }: Written): Draft => ({ ...emptyDraft(form.ourParty), form: { ...emptyForm(form.ourParty), ...form, files: [] }, step: away.length ? 'contract' : step, ways, taken, away });

const drafts = new Map<DraftName, Draft>();
/** What this tab wrote last, to tell it from what another one did. */
const wrote = new Map<DraftName, Written>();
const heard = new Set<() => void>();
const readings = new Map<DraftName, AbortController>();

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => heard.delete(changed);
};

/** This tab holds it no more; what the device keeps of it stays. */
function putDown(key: DraftName): void {
  stopReading(key);
  drafts.delete(key);
  wrote.delete(key);
}
const changed = () => heard.forEach((look) => look());

/** Keeps a draft, or with null forgets it and whatever was still being read for it. */
export function keepDraft(key: DraftName, draft: Draft | null): void {
  if (draft) {
    const written = writtenOf(draft);
    drafts.set(key, draft);
    wrote.set(key, written);
    writeDraft(key, written, isBegun(draft.form, draft.form.ourParty) || written.away.length > 0);
  } else {
    putDown(key);
    writeDraft(key, undefined, false);
  }
  changed();
}

/** Another tab of this browser wrote it, sent it or cleared it: this one goes by that, and keeps the files that it holds. */
watchDrafts(() => {
  for (const [key, now] of drafts) {
    const written = draftAt(key) as Written | undefined;
    if (written === wrote.get(key)) continue;
    if (!written) putDown(key);
    else {
      wrote.set(key, written);
      const { files } = now.form;
      drafts.set(key, { ...now, form: { ...emptyForm(written.form.ourParty), ...written.form, files }, ways: written.ways, taken: written.taken, away: written.away.filter(({ name }) => !files.some((f) => f.name === name)) });
    }
    changed();
  }
});
onLeft(() => {
  [...drafts.keys()].forEach(putDown);
  changed();
});
// The words are there again after the app was loaded anew. The files are not.
holds(() => [...drafts.values()].some(({ form }) => form.files.length > 0));

/** The draft as it stands here, or as the device kept it when the app was closed. */
export function draftOf(key: DraftName): Draft | undefined {
  if (!drafts.has(key)) {
    const written = draftAt(key) as Written | undefined;
    if (written) {
      drafts.set(key, broughtBack(written));
      wrote.set(key, written);
    }
  }
  return drafts.get(key);
}

export function useDraftOf(key: DraftName): Draft | undefined {
  return useSyncExternalStore(listen, () => draftOf(key), () => undefined);
}

function stopReading(key: DraftName): void {
  readings.get(key)?.abort();
  readings.delete(key);
}

/** Stops reading: the person types the details. */
export function stop(key: DraftName): void {
  stopReading(key);
  const draft = draftOf(key);
  if (draft?.reading === 'busy') keepDraft(key, { ...draft, reading: 'stopped' });
}

/**
 * Reads the files for what the person has not typed. Files changed since start it again, and what comes for the old ones is let
 * go. Whoever is still at the contract when it is done goes on to what it found, unless none of it could be read.
 */
export function read(key: DraftName, codes: ReadonlySet<string>, reader: typeof readContract): void {
  stopReading(key);
  const draft = draftOf(key);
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
