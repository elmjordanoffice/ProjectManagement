/**
 * A project that is being started. Whoever leaves the page finds it as they left it. This device keeps its words as it keeps any
 * draft (`drafts/store.ts`), so they are there again after the app was closed, until the project starts, it is cleared, or the
 * person signs out. Its files are with the server (`newProject/kept.ts`), for this person alone.
 */
import { useSyncExternalStore } from 'react';
import { draftName, NEW, type DraftName } from '../drafts/names';
import { draftAt, watchDrafts, writeDraft } from '../drafts/store';
import { onLeft } from '../lib/query';
import { emptyForm, isBegun, type NewProjectForm } from './form';

export type Step = 'contract' | 'details' | 'people';

export interface Draft {
  form: NewProjectForm;
  step: Step;
  /** Codes the server refused: those of projects this person can't see are only known then. */
  taken: readonly string[];
  /** The files whose details were put in, by their ids: what the person cleared since isn't filled again from the same ones. */
  filledBy: string | null;
}

export const emptyDraft = (ourParty: string): Draft => ({ form: emptyForm(ourParty), step: 'contract', taken: [], filledBy: null });

/** One person's draft in one organisation. */
export const draftKey = (orgId: string, userId: string): DraftName => draftName('newProject', NEW, { person: userId, organisation: orgId, project: null });

/** As the device kept it, by whatever the app wrote then: what it doesn't know is left behind, and what is missing is as in an empty one. */
function broughtBack(written: Partial<Draft>): Draft {
  const empty = emptyDraft(written.form?.ourParty ?? '');
  const known = Object.keys(empty.form) as (keyof NewProjectForm)[];
  const form = { ...empty.form, ...Object.fromEntries(known.flatMap((key) => (written.form && key in written.form ? [[key, written.form[key]]] : []))) };
  return { form, step: written.step ?? empty.step, taken: written.taken ?? empty.taken, filledBy: written.filledBy ?? null };
}

const drafts = new Map<DraftName, Draft>();
/** What this tab wrote last, to tell it from what another one did. */
const wrote = new Map<DraftName, Draft>();
const heard = new Set<() => void>();

const listen = (changed: () => void) => {
  heard.add(changed);
  return () => heard.delete(changed);
};
const changed = () => heard.forEach((look) => look());

/** This tab holds it no more; what the device keeps of it stays. */
function putDown(key: DraftName): void {
  drafts.delete(key);
  wrote.delete(key);
}

/** Keeps a draft, or with null forgets it. */
export function keepDraft(key: DraftName, draft: Draft | null): void {
  if (draft) {
    drafts.set(key, draft);
    wrote.set(key, draft);
    writeDraft(key, draft, isBegun(draft.form, draft.form.ourParty) || draft.step !== 'contract');
  } else {
    putDown(key);
    writeDraft(key, undefined, false);
  }
  changed();
}

/** Another tab of this browser wrote it, sent it or cleared it: this one goes by that. */
watchDrafts(() => {
  for (const key of [...drafts.keys()]) {
    const written = draftAt(key) as Draft | undefined;
    if (written === wrote.get(key)) continue;
    if (!written) putDown(key);
    else {
      wrote.set(key, written);
      drafts.set(key, broughtBack(written));
    }
    changed();
  }
});
onLeft(() => {
  [...drafts.keys()].forEach(putDown);
  changed();
});

/** The draft as it stands here, or as the device kept it when the app was closed. */
export function draftOf(key: DraftName): Draft | undefined {
  if (!drafts.has(key)) {
    const written = draftAt(key) as Draft | undefined;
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
