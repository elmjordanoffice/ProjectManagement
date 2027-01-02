import { MutationCache, QueryCache, QueryClient, notifyManager, onlineManager, type InvalidateOptions, type InvalidateQueryFilters, type Query, type QueryKey } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { useSyncExternalStore } from 'react';
import superjson from 'superjson';
import { forgetDrafts } from '../drafts/store';
import { ends, failed, kept, sentBy, unseen, type PressIn } from './fromPanel';
import { projectOf } from './asks';
import { beside } from './beside';
import { onChangeEnded } from './heard';
import { forgetAllButWaiting, forgetKept, forgetOthers, isKeptFor } from './kept';
import { kv } from './kv';
import { forgetOpened } from './openFile';
import { cacheOwner, leftByAnother, sessionEnded, setCacheOwner, setLeftBy, setSessionEnded, watchOwner } from './owner';
import { faultOf } from './readErrorText';
import { onRefused } from './refusal';
import { isAccount, rereadAfterRefusal, rereadMatters, staysRead } from './reread';
import { tab } from './tab';
import { httpStatus, refused, setRequestOrg } from './trpc';
import { tellUnanswered } from './unanswered';

// What a press sends is on its way for the page as soon as the press is over, so a second one at its heels finds the button
// waiting. Left to a timer, as the library leaves it, both presses would be sent: the same person added twice.
notifyManager.setScheduler((tell) => queueMicrotask(tell));

/**
 * For a request that saves nothing, such as the link to a file: when no answer comes, the page says in its
 * own words what did not happen, and nobody is told to look whether something was saved. Whoever has closed the panel that
 * they asked in is told nothing.
 */
export const asksForFile = { saysWhy: true, savesNothing: true } as const;

/** How long a read that failed is left alone by what is drawn from it. "Try again" asks at once. */
const SETTLES_MS = 5_000;

/** The press in a panel that sent a change. */
const presses = new WeakMap<object, PressIn>();

/** Whoever asks for something again waits until it is there, except inside a turn of Undo (`beside.ts`). */
class Answers extends QueryClient {
  override invalidateQueries<TaggedQueryKey extends QueryKey = QueryKey>(filters?: InvalidateQueryFilters<TaggedQueryKey>, options?: InvalidateOptions): Promise<void> {
    return beside(super.invalidateQueries(filters, options));
  }
}

export const queryClient: QueryClient = new Answers({
  queryCache: new QueryCache({ onError: staysRead }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      const press = presses.get(mutation) ?? null;
      ends(press);
      // Once its panel has gone it is told by name, below.
      if (press && unseen(press)) return;
      if (['unreachable', 'busy'].includes(faultOf(error)) && !mutation.meta?.saysWhy) tellUnanswered(error);
    },
    // A file that is sent has no name of the server's, and is not heard below.
    onSuccess: (_data, _sent, _context, change) => {
      ends(presses.get(change) ?? null);
      if (!change.options.mutationKey) rereadMatters(queryClient);
    },
  }),
  defaultOptions: {
    // A save made offline fails at once and says so. Waiting for the connection, it would spin without a word and then
    // run by itself, unseen.
    mutations: { networkMode: 'always' },
    queries: {
      staleTime: 30_000,
      gcTime: 7 * 24 * 60 * 60 * 1000,
      // An answer of "not allowed" or "not signed in" will not change on a retry.
      retry: (count, error) => {
        const status = httpStatus(error);
        if (status !== null && status >= 400 && status < 500) return false;
        return count < 2;
      },
      // A part of a page that stands on a read which has just failed doesn't ask again by being drawn: a page that waits
      // for the same read would take the part away for it, draw it again once it failed, and never come to rest.
      retryOnMount: (query) => Date.now() - query.state.errorUpdatedAt >= SETTLES_MS,
    },
  },
});

queryClient.getMutationCache().subscribe((news) => {
  if (news.type === 'added') {
    const press = sentBy();
    if (!press || news.mutation.meta?.savesNothing) return;
    press.going += 1;
    presses.set(news.mutation, press);
  }
  if (news.type !== 'updated') return;
  const press = presses.get(news.mutation);
  if (!press || (news.action.type !== 'error' && news.action.type !== 'success')) return;
  press.going -= 1;
  if (news.action.type === 'error') failed(press, news.action.error);
  else kept(press);
});

/** Every change a page sends, with a hook or without one. One that is kept reads what needs the person again, and one that is refused the pages on screen. */
onChangeEnded((path, error) => void (error === null ? rereadMatters(queryClient, [path.split('.')]) : rereadAfterRefusal(queryClient, error, path)));

/**
 * The organisation this tab's answers belong to, or null while it holds none of an organisation's
 * answers. Kept in memory, per tab: another tab of the same browser can be in another organisation
 * at the same time, so nothing shared between tabs can say what this one holds.
 */
let answersOrg: string | null = null;

/** The account whose answers this tab holds: known once the server has confirmed who is signed in, and null again after signing out. */
let holder: string | null = null;
/** Every tab writes the one copy, so each looks, at the moment it writes, whether the device still keeps this account's pages. */
const mayKeep = () => holder !== null && cacheOwner() === holder;

/** What else is refused within this is of the same matter. */
const ONE_MATTER_MS = 10_000;
const askedAt = new Map<string, number>();
const asksAgain = (path: readonly string[]) => {
  const name = path.join('.');
  if (Date.now() - (askedAt.get(name) ?? -Infinity) < ONE_MATTER_MS) return;
  askedAt.set(name, Date.now());
  void queryClient.invalidateQueries({ queryKey: [path] });
};

/**
 * A refusal may be about the person: nobody is signed in any more, or they were taken off what stands open. So whose pages these are,
 * and where they belong, is asked again, and the answer takes them where they may be (`app/(app)/_layout.tsx`, `state/place.ts`).
 */
onRefused((status) => {
  if (holder === null) return;
  if ([401, 403, 404].includes(status)) asksAgain(['me', 'get']);
  if ([403, 404].includes(status)) asksAgain(['projects', 'list']);
});

/** The offline copy, with the account and the organisation its answers belong to written beside them. */
type KeptCopy = PersistedClient & { org: string | null; user: string | null };

const storage = kv.available
  ? createAsyncStoragePersister({
      storage: {
        ...kv,
        setItem: async (key: string, value: string) => {
          if (!mayKeep()) return;
          await kv.setItem(key, value);
          // Somebody signed out in another tab while it was being written: it goes again.
          if (!mayKeep()) await kv.removeItem(key);
        },
      },
      key: 'almodeer.cache',
      serialize: (data) => superjson.stringify(data),
      deserialize: (text) => superjson.parse(text),
      throttleTime: 1000,
    })
  : null;

/**
 * Offline read: answers the person has already seen are kept in IndexedDB on the web, so pages
 * they opened stay readable without a connection. Cleared on sign-out and when someone else signs in.
 * Every tab writes the same copy, so it names the organisation of the answers in it, taken when
 * they are (a write comes up to a second later). Reading it back tells the tab whose answers it
 * starts with. It names their account too: one that isn't the account this device keeps pages for is thrown away unread.
 * What is kept is what the server said last. That it was asked again in vain is for the page that asked, not for the next opening.
 */
export const persister: Persister | null = storage && {
  persistClient: (client) => {
    const queries = client.clientState.queries.map((q) => (q.state.error ? { ...q, state: { ...q.state, status: 'success' as const, error: null } } : q));
    const kept: KeptCopy = { ...client, clientState: { ...client.clientState, queries }, org: answersOrg, user: holder };
    return storage.persistClient(kept);
  },
  restoreClient: async () => {
    const kept = (await storage.restoreClient()) as KeptCopy | undefined;
    if (!kept) return undefined;
    if (!kept.user || kept.user !== cacheOwner()) {
      await storage.removeClient();
      return undefined;
    }
    answersOrg = kept.org;
    return kept;
  },
  removeClient: () => storage.removeClient(),
};

/** Sign-in state and server settings are always asked afresh, and the private review is one person's own: the device never keeps it. */
const NEVER_KEPT: ReadonlySet<unknown> = new Set(['session', 'serverConfig', 'privateReview']);

/** That the person has no project: one may be made for them or shared with them before they come back, and a page opened by its link would send them away until the server said so. */
const sentAway = ({ queryKey: [root], state: { data } }: Query) => Array.isArray(root) && root.join('.') === 'projects.list' && Array.isArray(data) && data.length === 0;

/** Asked with what somebody is writing, at every letter: the draft alone holds their words, and goes when it is sent (`drafts/`). */
const ASKED_BY_WORDS = ['lessons.forRisk', 'conversation.recordable'];
/** The contract of a project that doesn't exist yet: its person alone reaches it, on the server, and once it is deleted there it is nowhere. */
const UNTOLD = ['newProject.kept'];
const STAY_AWAY: ReadonlySet<string> = new Set([...ASKED_BY_WORDS, ...UNTOLD]);
const staysAway = ({ queryKey: [root] }: Query) => Array.isArray(root) && STAY_AWAY.has(root.join('.'));

/** An answer that is let go as soon as its place is closed, such as a message as it is turned into a record, isn't for reading later either. */
const forNow = (query: Query) => query.gcTime === 0;

/**
 * The server's last answer. Who is signed in is an answer too where it was asked again in vain, though the page that asks hears
 * of a failure (`staysRead`): without the account, none of the pages kept beside it would open. A refusal says that it is nobody.
 */
const answered = ({ state: { status, data, error }, queryKey }: Query) => status === 'success' || (data !== undefined && isAccount({ queryKey }) && !refused(error));

/** Only project answers are kept for offline reading. A question to the server names its router first in its key. */
export function shouldPersist(query: Query): boolean {
  const root = query.queryKey[0];
  return answered(query) && !NEVER_KEPT.has(Array.isArray(root) ? root[0] : root) && !sentAway(query) && !staysAway(query) && !forNow(query);
}

export const PERSIST_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/**
 * Once the offline copy is read back, every answer in it is asked for again: the copy shows at
 * once, and the page comes up to date as the answers arrive. Without this, an answer kept less than
 * half a minute before a reload would count as fresh, and the page would show what changed
 * elsewhere in the meantime only half a minute later. Offline, the questions wait for the connection.
 */
export function refreshKept(): void {
  void queryClient.invalidateQueries();
}
/**
 * Answers that one build kept are discarded by the next rather than misread: their shape may have changed with it, and then a page
 * would break on a part that the old answer doesn't have. A build is known by the name of its own script, which holds a hash of it.
 * Where there is no such script (the development server, a phone), the word before it is raised by hand.
 */
export const versionOf = (script: string | undefined): string => ['new-look-6', script?.match(/\/entry-([0-9a-f]{8,})\.js/)?.[1]].filter(Boolean).join('.');
export const CACHE_VERSION = versionOf(typeof document === 'undefined' ? undefined : [...(document.scripts ?? [])].map(({ src }) => src).find((src) => src.includes('/entry-')));

const leaving = new Set<() => void>();

/** Told when this tab has forgotten the person whose pages it showed: they signed out, here or in another tab, or somebody else signed in there. */
export function onLeft(leave: () => void): () => void {
  leaving.add(leave);
  return () => void leaving.delete(leave);
}

/** Forgets what this tab holds in memory, and says whether it held anybody's pages. What the device keeps is not touched. */
function forgetHere(): boolean {
  const held = holder !== null;
  // The address waits for whoever's session ran out, and goes with whoever signed out.
  if (!sessionEnded()) setLeftBy(null);
  else if (holder !== null) setLeftBy(holder);
  holder = null;
  answersOrg = null;
  queryClient.clear();
  forgetDrafts();
  return held;
}
const leaveNow = () => leaving.forEach((leave) => leave());

watchOwner(() => {
  if (holder === null || mayKeep()) return;
  forgetHere();
  // What this tab still wrote under their name while the other one was forgetting it.
  forgetAllButWaiting();
  tab.forget();
  leaveNow();
});

/**
 * Forgets the person on this device, in every tab (`lib/owner.ts`), and says whether this one held their pages: whoever shows them
 * has then been told. Where they didn't sign out themselves, what the server hasn't heard of yet waits for them (`task/waiting.ts`, `drafts/`).
 */
export async function clearLocalData({ signedOut = false } = {}): Promise<boolean> {
  setSessionEnded(!signedOut && (sessionEnded() || cacheOwner() !== null));
  // Before the rest, so that no tab writes the copy again from here on.
  setCacheOwner(null);
  const held = forgetHere();
  // The project they were in, the views they saved, the letters they were writing: everything here that was theirs.
  if (signedOut) {
    forgetKept();
    tab.forget();
  } else forgetAllButWaiting();
  forgetOpened();
  if (persister) await persister.removeClient();
  // Only now: whoever leaves loads the app anew, which would cut short what is still being taken away.
  if (held) leaveNow();
  return held;
}

/**
 * Makes this tab's requests act in an organisation. Answers are kept under keys that do not name
 * the organisation, so when the tab holds another one's answers, everything but the person's own
 * account is forgotten first: one organisation's projects are never shown, or sent back, under
 * another's name. The offline copy follows at its next write, named for the new organisation.
 */
export function actIn(orgId: string): void {
  setRequestOrg(orgId);
  if (answersOrg === orgId) return;
  // Writes of the offline copy made while the old answers go still name the old organisation.
  if (answersOrg !== null) queryClient.removeQueries({ predicate: (q) => !isAccount(q) });
  answersOrg = orgId;
}

/**
 * Answers kept on this device belong to the account that fetched them. When a different account
 * is now signed in (a sign-in link opened on a shared computer, say), everything but the account
 * itself is forgotten before any page shows, so no one sees what was kept for someone else. `after`: this tab stood on the page
 * of somebody else, whose session ran out.
 */
export async function keepFor(userId: string): Promise<{ after: boolean }> {
  const owner = cacheOwner();
  if (owner !== null && owner !== userId) {
    queryClient.removeQueries({ predicate: (q) => !isAccount(q) });
    answersOrg = null;
    if (persister) await persister.removeClient();
  }
  // Whoever was signed in here before and never signed out, and what an earlier version kept without a name.
  forgetOthers(userId);
  // What they chose at sign-in, before they were known, is on its way to their account.
  tab.forget((key) => key === 'chosen' || isKeptFor(userId, key));
  holder = userId;
  setCacheOwner(userId);
  setSessionEnded(false);
  return { after: leftByAnother(userId) };
}

/** They belong to no organisation any more: what this tab holds of the last one goes, and the offline copy with its next write. */
export function actNowhere(): void {
  setRequestOrg(null);
  queryClient.removeQueries({ predicate: (q) => !isAccount(q) });
  answersOrg = null;
}

/** Forgets what was read of a project in a role that isn't theirs any more, and with `open` also what stands on the page. */
export const forgetProject = (projectId: string, { open }: { open: boolean }): void => queryClient.removeQueries({ type: open ? 'all' : 'inactive', predicate: (q) => projectOf(q) === projectId });

export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}
