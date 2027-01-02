/**
 * What the steps of starting a project share: what is filled in so far, the contract that the server keeps for it, what the page
 * offers, and what can be done with all of it.
 */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { interpolate, newProjectPageWords } from '@almodeer/i18n';
import type { ApproachChoice } from '@almodeer/domain';
import type { DraftName } from '../drafts/names';
import type { PickedFile } from '../lib/files';
import { useTRPC } from '../lib/trpc';
import { useLanding, useLook } from '../kit';
import { useSaid } from '../plan/said';
import { useSession } from '../state/session';
import { useChooses, useSendsFiles } from './choose';
import { useKeeps, type NewProjectSetup } from './data';
import { draftKey, draftOf, emptyDraft, keepDraft, useDraftOf, type Draft, type Step } from './draft';
import { goingOf, keepGoing, sentOf, shownContract, useGoing, type Going } from './going';
import { fillFromContract, isBegun, runsInSprints, templateOf, update, wayOf, type NewProjectForm, type OrgTemplate, type PersonRow } from './form';
import type { KeptContract, KeptFile } from './kept';
import { letGo, letGoAll, sendAgain, useRising, type Rising } from './rising';

export interface Start {
  w: ReturnType<typeof newProjectPageWords>;
  setup: NewProjectSetup;
  draft: Draft;
  form: NewProjectForm;
  /** Its contract and what that says, once a file of it is there. */
  kept: KeptContract | null;
  /** The files on their way, and those that couldn't be read. */
  rising: readonly Rising[];
  /** Whether it starts with a contract. */
  hasContract: boolean;
  /** How starting it stands, once it was asked for. */
  going: Going | undefined;
  /** Codes no new project can take: those of the projects this person sees, and those the server refused. */
  codes: ReadonlySet<string>;
  /** The organisation's template it starts from. */
  template: OrgTemplate | null;
  /** How the work will run. Null while that waits. */
  way: ApproachChoice | null;
  sprints: boolean;
  set: (patch: Partial<NewProjectForm>) => void;
  go: (step: Step) => void;
  /** Sends files, the first of them as the contract where there is none. */
  add: (files: readonly PickedFile[]) => void;
  /** Opens the system's own chooser, for a file more or in the place of one that couldn't be read. */
  choose: (instead?: Rising) => void;
  /** Sends one again. */
  again: (file: Rising) => void;
  /** Lets go of one that isn't there yet. */
  letGo: (file: Rising) => void;
  /** Deletes an annex that is there. */
  takeOut: (file: KeptFile) => void;
  takeOff: (person: PersonRow) => void;
  /** Whether there is anything to clear. */
  begun: boolean;
  /** Clears all of it, and deletes its files. */
  over: () => void;
  /** Deleting them, while the server is at it, and why it couldn't be done. */
  clearing: { waiting: boolean; error: unknown };
  /** Lets go of what couldn't be read, and goes on without a contract. */
  without: () => void;
}

const StartContext = createContext<Start | null>(null);

export function useStart(): Start {
  const start = useContext(StartContext);
  if (!start) throw new Error('useStart outside a new project');
  return start;
}

/** What was sent, once the project exists and there is no draft of it any more. */
const goneOf = (key: DraftName) => (draftOf(key) ? null : sentOf(key));

/** What of the contract the details were filled from: its files, and what was said of the dates that it leaves open. */
const saidIn = (kept: KeptContract) => [...kept.files.map(({ id }) => id), ...kept.open.flatMap(({ on }) => on ?? [])].join(' ');

export function StartProvider({ setup, kept: held, children }: { setup: NewProjectSetup; kept: KeptContract | null; children: ReactNode }) {
  const { locale, m } = useLook();
  const say = useSaid();
  const land = useLanding();
  const trpc = useTRPC();
  const { org, me } = useSession();
  // The person's own draft of a project in the organisation that is open.
  const key = draftKey(org.id, me.user.id);
  const own = useDraftOf(key);
  const going = useGoing(key);
  const rising = useRising(key);
  const empty = useMemo(() => emptyDraft(setup.organisation), [setup.organisation]);
  const sent = own ? null : sentOf(key);
  const draft = own ?? sent?.draft ?? empty;
  // The contract is the project's as soon as that is there, and the page keeps showing it until it is left.
  const kept = shownContract(key, held, !!own);
  const { form, taken } = draft;
  const codes = useMemo(() => new Set([...setup.codes, ...taken]), [setup.codes, taken]);
  const w = newProjectPageWords(locale);
  const keeps = useKeeps();
  const forget = useMutation(trpc.newProject.forget.mutationOptions({ onSuccess: keeps }));

  const now = () => draftOf(key) ?? emptyDraft(setup.organisation);
  // What was sent is no longer filled in: only its steps can be looked at again.
  const set = (patch: Partial<NewProjectForm>) => {
    if (!goneOf(key)) keepDraft(key, { ...now(), form: update(now().form, patch, codes) });
  };
  // What the contract says of the project is put in once: what the person clears or writes after that is theirs.
  const files = kept ? saidIn(kept) : null;
  useEffect(() => {
    if (!kept || files === now().filledBy || goneOf(key)) return;
    keepDraft(key, { ...now(), form: fillFromContract(now().form, kept.details, codes), filledBy: files });
  }, [files]);
  const there = !!kept?.files.some((f) => f.kind === 'contract');
  const add = useSendsFiles(there);
  const choose = useChooses(there);
  const way = wayOf(form, setup.templates);
  const start: Start = {
    w,
    setup,
    draft,
    form,
    kept,
    rising,
    hasContract: !!kept?.files.length,
    going,
    codes,
    template: templateOf(form, setup.templates),
    way,
    sprints: runsInSprints(way),
    set,
    go: (step) => {
      const gone = goingOf(key);
      if (gone && 'draft' in gone && !draftOf(key)) keepGoing(key, { ...gone, draft: { ...gone.draft, step } });
      else keepDraft(key, { ...now(), step });
    },
    add,
    choose,
    again: (file) => sendAgain(file.key),
    letGo: (file) => letGo(key, file.key),
    takeOut: (file) => forget.mutate({ file: file.id }),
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
    begun: isBegun(form, setup.organisation) || !!kept || rising.length > 0,
    over: () => {
      letGoAll(key);
      const clear = () => {
        keepDraft(key, null);
        land('step');
        // What was typed can come back. A file can't: it is deleted.
        say.success(w.contract.cleared, kept ? undefined : { label: m.plan.undo, run: () => keepDraft(key, draft) });
      };
      if (kept) forget.mutate({ file: null }, { onSuccess: clear });
      else clear();
    },
    clearing: { waiting: forget.isPending, error: forget.error },
    without: () => {
      letGoAll(key);
      start.go('details');
    },
  };
  return <StartContext.Provider value={start}>{children}</StartContext.Provider>;
}
