import { useState, useSyncExternalStore } from 'react';
import { useSessionIfAny } from '../state/session';
import { draftName, NEW, type DraftKind, type DraftName } from './names';
import { draftAt, dropDraft, settleDraft, watchDrafts, writeDraft } from './store';

/** What was written earlier and is back, with the way to clear it; once it is cleared, with the way to have it again. */
export type Back = { cleared: false; clear: () => void } | { cleared: true; undo: () => void };

export interface Draft<T> {
  written: T;
  write: (next: T) => void;
  /** Changes it as it stands by then, also once another place is on the screen: a file that comes late goes where it was chosen. */
  change: (to: (now: T) => T) => void;
  /** It was sent, or it isn't wanted: nothing is written here any more. Words that were typed while it was on its way stay. */
  letGo: () => void;
  /** The same from a place that closes: until it does, what was sent stands in it as it was written, since its page isn't read again yet. */
  done: () => void;
  /** The same, standing here `as` it is given; `since` is what becomes of words that were typed while it was on its way. */
  doneAs: (as: T, since: (typed: T) => T) => void;
  /** Null where nothing was written before. */
  back: Back | null;
}

export interface DraftWays<T> {
  /** Whether there is anything to keep; by itself, whatever isn't `none`. */
  holds?: (written: T) => boolean;
  /** Makes of what was kept what the place opens with. */
  brings?: (was: T) => T;
}

const plain = (it: unknown): it is object => typeof it === 'object' && it !== null && !Array.isArray(it);
/** What was kept, in the shape it has now: it may have been written by an older version of the app. */
const shaped = <T>(was: unknown, none: T): T | undefined => {
  if (plain(none)) return plain(was) ? { ...none, ...was } : undefined;
  return was === undefined || plain(was) || (none !== null && (typeof was !== typeof none || Array.isArray(was) !== Array.isArray(none))) ? undefined : (was as T);
};

/** The name of a draft for whoever is signed in, in the organisation and the project that are open. */
export function useDraftName(kind: DraftKind, record: string | null): DraftName {
  const session = useSessionIfAny();
  return draftName(kind, record ?? NEW, session && { person: session.me.user.id, organisation: session.org.id, project: session.project?.id ?? null });
}

/**
 * What a person writes about a record, or as a new one (`record` null), with every field of the form it is written in. It is
 * kept with each letter, is there again when the same place is, and goes with `letGo` once it is sent. `none` is the form
 * with nothing written in it.
 */
export function useDraft<T>(kind: DraftKind, record: string | null, none: T, ways: DraftWays<T> = {}): Draft<T> {
  const name = useDraftName(kind, record);
  const holds = ways.holds ?? ((it: T) => JSON.stringify(it) !== JSON.stringify(none));
  const opened = () => {
    const was = shaped(draftAt(name), none);
    const comes = was !== undefined && ways.brings ? ways.brings(was) : was;
    const came = comes !== undefined && holds(comes);
    if (was !== undefined && (ways.brings || !came)) settleDraft(name, came ? comes : undefined, came);
    return { name, came, cleared: null as { was: T } | null, sent: null as { was: T } | null };
  };
  const [state, setState] = useState(opened);
  let here = state;
  if (state.name !== name) {
    here = opened();
    setState(here);
  }
  const kept = useSyncExternalStore(watchDrafts, () => draftAt(name));
  const { sent } = here;
  const as = (was: unknown) => shaped(was, none) ?? (sent ? sent.was : none);
  const standing = () => as(draftAt(name));
  const written = as(kept);

  const put = (next: T) => writeDraft(name, next, holds(next));
  const change = (to: (now: T) => T) => {
    const next = to(standing());
    put(next);
    // Once something else is written, what was cleared isn't offered over it; and what is typed after nothing was left isn't from before.
    const ends = !holds(next);
    setState((now) => (now.name === name && (now.cleared || now.sent || (now.came && ends)) ? { ...now, came: now.came && !ends, cleared: null, sent: null } : now));
  };
  const back = (): Back | null => {
    const { cleared } = here;
    if (cleared)
      return {
        cleared: true,
        undo: () => {
          put(cleared.was);
          setState({ name, came: true, cleared: null, sent: null });
        },
      };
    if (!here.came || !holds(written)) return null;
    return {
      cleared: false,
      clear: () => {
        setState({ name, came: false, cleared: { was: standing() }, sent: null });
        dropDraft(name);
      },
    };
  };
  const goes = (leaves: { was: T } | null, since?: (typed: T) => T) => {
    dropDraft(name, written);
    const typed = shaped(draftAt(name), none);
    if (typed !== undefined && since) put(since(typed));
    setState((now) => (now.name === name ? { name, came: false, cleared: null, sent: typed === undefined ? leaves : null } : now));
  };
  return {
    written,
    write: (next) => change(() => next),
    change,
    letGo: () => goes(null),
    done: () => goes({ was: written }),
    doneAs: (was, since) => goes({ was }, since),
    back: back(),
  };
}

export interface Form<T extends object> extends Draft<T> {
  set: (part: Partial<T>) => void;
}

/** The same for a form of several fields, each set by itself. */
export function useForm<T extends object>(kind: DraftKind, record: string | null, none: T, ways?: DraftWays<T>): Form<T> {
  const draft = useDraft(kind, record, none, ways);
  return { ...draft, set: (part) => draft.change((now) => ({ ...now, ...part })) };
}
