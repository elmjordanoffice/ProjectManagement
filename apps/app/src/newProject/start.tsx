/**
 * What the steps of starting a project share: what is filled in so far, what the page offers, and what can be done with it.
 * Everything is written to the draft, which the reading of the contract writes to as well.
 */
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { interpolate, newProjectPageWords } from '@almodeer/i18n';
import type { ApproachChoice } from '@almodeer/domain';
import { pickDocument, type PickedFile } from '../lib/files';
import { useLook } from '../kit';
import { useSaid } from '../plan/said';
import { useSession } from '../state/session';
import { readContract, type NewProjectSetup } from './data';
import { draftKey, draftOf, emptyDraft, keepDraft, read, stop, useDraftOf, type Draft, type File, type Form, type Step } from './draft';
import { isBegun, runsInSprints, templateOf, update, wayOf, type OrgTemplate, type PersonRow } from './form';

export interface Start {
  w: ReturnType<typeof newProjectPageWords>;
  setup: NewProjectSetup;
  draft: Draft;
  form: Form;
  /** Codes no new project can take. */
  codes: ReadonlySet<string>;
  /** The organisation's template it starts from. */
  template: OrgTemplate | null;
  /** How the work will run. Null while that waits. */
  way: ApproachChoice | null;
  sprints: boolean;
  /** The contract, when it is a file that can't be read. */
  unread: File | null;
  set: (patch: Partial<Form>) => void;
  go: (step: Step) => void;
  /** Adds files, the first of them as the contract where there is none. */
  add: (files: readonly PickedFile[]) => void;
  /** Opens the system's own chooser, for a file more or in the place of one. */
  choose: (instead?: File) => void;
  drop: (file: File) => void;
  kindOf: (file: File, kind: File['kind']) => void;
  readAgain: () => void;
  stopReading: () => void;
  takeOff: (person: PersonRow) => void;
  /** Whether there is anything to clear. */
  begun: boolean;
  over: () => void;
}

const StartContext = createContext<Start | null>(null);

export function useStart(): Start {
  const start = useContext(StartContext);
  if (!start) throw new Error('useStart outside a new project');
  return start;
}

let made = 0;
/** A key for a row that has no id yet. */
export const nextKey = () => `new-${++made}`;

/** The person's own draft of a project in the organisation that is open. */
export function useOwnDraft(setup: NewProjectSetup): { key: string; draft: Draft } {
  const { org, me } = useSession();
  const key = draftKey(org.id, me.user.id);
  const kept = useDraftOf(key);
  const empty = useMemo(() => emptyDraft(setup.organisation), [setup.organisation]);
  return { key, draft: kept ?? empty };
}

export function StartProvider({ setup, codes, children }: { setup: NewProjectSetup; codes: ReadonlySet<string>; children: ReactNode }) {
  const { locale, m } = useLook();
  const say = useSaid();
  const { key, draft } = useOwnDraft(setup);
  const { form } = draft;
  const w = newProjectPageWords(locale);

  const now = () => draftOf(key) ?? emptyDraft(setup.organisation);
  const set = (patch: Partial<Form>) => keepDraft(key, { ...now(), form: update(now().form, patch, codes) });
  const readAgain = () => read(key, codes, readContract);
  const files = (next: File[]) => {
    set({ files: next });
    if (setup.deputy) readAgain();
  };
  const add = (picked: readonly PickedFile[], instead?: File) => {
    const held = now().form.files;
    const rows = picked.map((file, i): File => ({ key: nextKey(), file, name: file.name, kind: instead?.kind ?? (i === 0 && !held.some((f) => f.kind === 'contract') ? 'contract' : 'annex') }));
    if (rows.length) files(instead ? held.flatMap((f) => (f.key === instead.key ? rows : [f])) : [...held, ...rows]);
  };
  const way = wayOf(form, setup.templates);
  const start: Start = {
    w,
    setup,
    draft,
    form,
    codes,
    template: templateOf(form, setup.templates),
    way,
    sprints: runsInSprints(way),
    unread: form.files.find((f) => f.kind === 'contract' && draft.refused[f.key]) ?? null,
    set,
    go: (step) => keepDraft(key, { ...now(), step }),
    add,
    choose: (instead) => void pickDocument().then((file) => file && add([file], instead)),
    drop: (file) => files(now().form.files.filter((f) => f.key !== file.key)),
    kindOf: (file, kind) => files(now().form.files.map((f) => (f.key === file.key ? { ...f, kind } : f))),
    readAgain,
    stopReading: () => stop(key),
    takeOff: (person) => {
      const at = form.people.findIndex((p) => p.key === person.key);
      set({ people: form.people.filter((p) => p.key !== person.key) });
      say.success(interpolate(w.people.tookOff, { name: person.name.trim() || w.person.name }), {
        label: m.plan.undo,
        run: () => {
          if (draftOf(key)) set({ people: now().form.people.toSpliced(at, 0, person) });
        },
      });
    },
    begun: isBegun(form, setup.organisation),
    over: () => {
      keepDraft(key, null);
      say.success(w.contract.cleared, { label: m.plan.undo, run: () => keepDraft(key, { ...draft, reading: draft.reading === 'busy' ? 'stopped' : draft.reading }) });
    },
  };
  return <StartContext.Provider value={start}>{children}</StartContext.Provider>;
}
