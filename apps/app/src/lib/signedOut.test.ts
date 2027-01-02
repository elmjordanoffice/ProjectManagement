import { dehydrate } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Two tabs of one browser. Each has a copy of the app's own (its answers in memory), and both have the browser's: what
 * it stores for the app, and the word it gives every other tab when one of them changes it.
 */
const PLAN = [['plan', 'get'], { input: { projectId: 'qpp' }, type: 'query' }];
const REVIEW = [['privateReview', 'get'], { input: { id: 'r1' }, type: 'query' }];
const COPY = 'almodeer.cache';

let small: Map<string, string>;
let large: Map<string, string>;
let tabs: Map<string, ((event: unknown) => void)[]>[];

type Tab = typeof import('./query') & { told: ReturnType<typeof vi.fn> };

async function openTab(): Promise<Tab> {
  const heard = new Map<string, ((event: unknown) => void)[]>();
  tabs.push(heard);
  const listen = (kind: string, on: (event: unknown) => void) => void heard.set(kind, [...(heard.get(kind) ?? []), on]);
  const change = (key: string, newValue: string | null) => tabs.filter((tab) => tab !== heard).forEach((tab) => tab.get('storage')?.forEach((on) => on({ key, newValue })));
  vi.resetModules();
  vi.stubGlobal('addEventListener', listen);
  vi.stubGlobal('removeEventListener', (kind: string, on: (event: unknown) => void) => void heard.set(kind, (heard.get(kind) ?? []).filter((it) => it !== on)));
  vi.stubGlobal('localStorage', {
    get length() {
      return small.size;
    },
    key: (i: number) => [...small.keys()][i] ?? null,
    getItem: (key: string) => small.get(key) ?? null,
    setItem: (key: string, value: string) => (small.set(key, value), change(key, value)),
    removeItem: (key: string) => (small.delete(key), change(key, null)),
  });
  vi.doMock('./kv', () => ({
    kv: {
      available: true,
      getItem: async (key: string) => large.get(key) ?? null,
      setItem: async (key: string, value: string) => void large.set(key, value),
      removeItem: async (key: string) => void large.delete(key),
    },
  }));
  const query = await import('./query');
  const told = vi.fn();
  query.onLeft(told);
  return { ...query, told };
}

/** The app asks for its copy to be written at every change of an answer, and it is written up to a second later. */
const write = (tab: Tab) =>
  void tab.persister!.persistClient({ timestamp: Date.now(), buster: tab.CACHE_VERSION, clientState: dehydrate(tab.queryClient, { shouldDehydrateQuery: tab.shouldPersist }) });
const aSecond = () => vi.advanceTimersByTimeAsync(1100);

async function signedIn(user: string): Promise<Tab> {
  const tab = await openTab();
  await tab.keepFor(user);
  tab.actIn('org');
  tab.queryClient.setQueryData(PLAN, { tasks: ['Write the solution design document'] });
  return tab;
}

beforeEach(() => {
  vi.useFakeTimers();
  small = new Map();
  large = new Map();
  tabs = [];
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.doUnmock('./kv');
});

it('keeps what the account read, for a reload', async () => {
  const tab = await signedIn('layla');
  write(tab);
  await aSecond();
  expect(large.get(COPY)).toContain('Write the solution design document');
  const again = await openTab();
  expect((await again.persister!.restoreClient())?.clientState.queries).toHaveLength(1);
});

it('signing out in one tab is heard by the other: it forgets, leaves, and never writes the copy back', async () => {
  const one = await signedIn('layla');
  const other = await signedIn('layla');
  write(other);
  await aSecond();
  // A write that was already waiting when the person signed out, and one that comes later.
  write(other);
  await one.clearLocalData();
  expect(other.told).toHaveBeenCalledTimes(1);
  expect(other.queryClient.getQueryData(PLAN)).toBeUndefined();
  other.queryClient.setQueryData(PLAN, { tasks: ['An answer that was on its way'] });
  write(other);
  await aSecond();
  expect(large.has(COPY)).toBe(false);
  // The tab that signed out leaves its pages in the same way.
  expect(one.told).toHaveBeenCalledTimes(1);
});

it('a write that lands while the other tab signs out is taken off again', async () => {
  const one = await signedIn('layla');
  const other = await signedIn('layla');
  let land: () => void = () => undefined;
  const { kv } = await import('./kv');
  vi.spyOn(kv, 'setItem').mockImplementation((key, value) => new Promise((done) => (land = () => (large.set(key, value), done(undefined)))));
  write(other);
  await aSecond();
  await one.clearLocalData();
  land();
  await aSecond();
  expect(large.has(COPY)).toBe(false);
});

it('somebody else signing in takes the pages of the one before out of every tab', async () => {
  const layla = await signedIn('layla');
  write(layla);
  await aSecond();
  const yousef = await openTab();
  await yousef.keepFor('yousef');
  expect(layla.told).toHaveBeenCalledTimes(1);
  expect(layla.queryClient.getQueryData(PLAN)).toBeUndefined();
  expect(large.has(COPY)).toBe(false);
  write(layla);
  await aSecond();
  expect(large.has(COPY)).toBe(false);
});

describe('what is kept by name', () => {
  const LOOK = { 'almodeer.locale': 'ar', 'almodeer.appearance': 'dark', 'almodeer.letters': 'Inter_400Regular', 'almodeer.sidebar': 'rail', 'almodeer.lastWayIn': 'google' };

  it('goes with the person, a letter they were writing among it, and only the look of things stays', async () => {
    const one = await signedIn('layla');
    const other = await signedIn('layla');
    for (const [key, value] of Object.entries(LOOK)) small.set(key, value);
    small.set('almodeer.kept.layla.qpp.letter.questions', 'Dear Dana');
    small.set('almodeer.kept.layla.sarab.waiting.sdd.yousef', 'At risk');
    small.set('almodeer.kept.layla.none.org', 'sarab');
    await one.clearLocalData({ signedOut: true });
    expect(Object.fromEntries(small)).toEqual(LOOK);
    expect(other.told).toHaveBeenCalledTimes(1);
  });

  it('where the session ran out by itself, only what the server hasn’t heard of stays, for the same person to sign in again', async () => {
    const one = await signedIn('layla');
    await signedIn('layla');
    small.set('almodeer.kept.layla.qpp.letter.questions', 'Dear Dana');
    small.set('almodeer.kept.layla.sarab.waiting.sdd.yousef', 'At risk');
    await one.clearLocalData();
    expect(Object.fromEntries(small)).toEqual({ 'almodeer.sessionEnded': '1', 'almodeer.kept.layla.sarab.waiting.sdd.yousef': 'At risk' });
    await signedIn('layla');
    expect(small.get('almodeer.kept.layla.sarab.waiting.sdd.yousef')).toBe('At risk');
    await signedIn('yousef');
    expect(Object.fromEntries(small)).toEqual({ 'almodeer.cacheOwner': 'yousef' });
  });

  it('goes from this tab’s memory as well, where it stands under a project alone: what was tried in What if…', async () => {
    const one = await signedIn('layla');
    const { keepTries, triesOf } = await import('../whatIf/store');
    keepTries('qpp', (was) => ({ ...was, base: 'plan' }));
    await one.clearLocalData({ signedOut: true });
    expect(triesOf('qpp')).toMatchObject({ drafts: [], base: null });
  });

  it('is never there for the next person, nor what an earlier version of the app kept without a name', async () => {
    small.set('almodeer.kept.layla.qpp.letter.questions', 'Dear Dana');
    small.set('almodeer.letter.qpp.questions', 'Dear Dana');
    small.set('almodeer.project:sarab', 'qpp');
    small.set('almodeer.kept.yousef.none.org', 'sarab');
    small.set('somebody.else', 'another site’s own');
    await signedIn('yousef');
    expect(Object.fromEntries(small)).toEqual({ 'almodeer.kept.yousef.none.org': 'sarab', 'almodeer.cacheOwner': 'yousef', 'somebody.else': 'another site’s own' });
  });
});

it('a tab the browser had put to sleep looks when it is woken', async () => {
  const tab = await signedIn('layla');
  small.delete('almodeer.cacheOwner');
  expect(tab.told).not.toHaveBeenCalled();
  tabs[0]!.get('pageshow')!.forEach((on) => on({}));
  expect(tab.told).toHaveBeenCalledTimes(1);
  expect(tab.queryClient.getQueryData(PLAN)).toBeUndefined();
});

it('a copy that names another account, or none, is never read', async () => {
  const tab = await signedIn('layla');
  write(tab);
  await aSecond();
  small.set('almodeer.cacheOwner', 'yousef');
  const next = await openTab();
  expect(await next.persister!.restoreClient()).toBeUndefined();
  expect(large.has(COPY)).toBe(false);
});

it('the private review is never kept', async () => {
  const tab = await signedIn('layla');
  tab.queryClient.setQueryData(REVIEW, { habit: 'Ask for the date first' });
  write(tab);
  await aSecond();
  expect(large.get(COPY)).not.toContain('Ask for the date first');
});

describe('a session that ran out by itself', () => {
  it('is told apart from signing out, until somebody has signed in', async () => {
    const one = await signedIn('layla');
    const { sessionEnded } = await import('./owner');
    await one.clearLocalData();
    expect(sessionEnded()).toBe(true);
    // Sign-in forgets again before it begins.
    await one.clearLocalData();
    expect(sessionEnded()).toBe(true);
    await one.keepFor('layla');
    expect(sessionEnded()).toBe(false);
    await one.clearLocalData({ signedOut: true });
    expect(sessionEnded()).toBe(false);
  });

  it('leaves the page to the same person, and to nobody else', async () => {
    const one = await signedIn('layla');
    await one.clearLocalData();
    await one.clearLocalData();
    expect(await one.keepFor('layla')).toEqual({ after: false });
    await one.clearLocalData();
    expect(await one.keepFor('yousef')).toEqual({ after: true });
    expect(await one.keepFor('yousef')).toEqual({ after: false });
  });

  it('keeps nothing of whose page it was once the person signs out, here or in another tab', async () => {
    const one = await signedIn('layla');
    const two = await signedIn('layla');
    await two.clearLocalData({ signedOut: true });
    expect(await one.keepFor('yousef')).toEqual({ after: false });
    await one.clearLocalData();
    await one.clearLocalData({ signedOut: true });
    expect(await one.keepFor('layla')).toEqual({ after: false });
  });
});

describe('a refusal that may be about the person', () => {
  const ME = [['me', 'get'], { type: 'query' }];
  const PROJECTS = [['projects', 'list'], { type: 'query' }];
  const asked = (tab: Tab, key: typeof ME) => tab.queryClient.getQueryState(key)?.isInvalidated;
  const refuse = async (status: number) => (await import('./refusal')).refusedWith(status);
  const holds = async () => {
    const tab = await signedIn('layla');
    tab.queryClient.setQueryData(ME, { user: { id: 'layla' } });
    tab.queryClient.setQueryData(PROJECTS, [{ id: 'qpp' }]);
    return tab;
  };

  it('has it asked again who is signed in, wherever it came from, and once for a page that is refused all it asks', async () => {
    const tab = await holds();
    const asks = vi.spyOn(tab.queryClient, 'invalidateQueries');
    for (let i = 0; i < 20; i++) await refuse(401);
    expect(asked(tab, ME)).toBe(true);
    expect(asked(tab, PROJECTS)).toBe(false);
    expect(asks).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10_000);
    await refuse(401);
    expect(asks).toHaveBeenCalledTimes(2);
  });

  it('asks where they belong too, where what they asked for isn’t theirs', async () => {
    const tab = await holds();
    await refuse(403);
    expect([asked(tab, ME), asked(tab, PROJECTS)]).toEqual([true, true]);
  });

  it('is nobody’s where nobody’s pages are open, and a fault of the server’s or a conflict says nothing of them', async () => {
    const tab = await holds();
    for (const status of [200, 400, 409, 413, 422, 429, 500, 503]) await refuse(status);
    expect([asked(tab, ME), asked(tab, PROJECTS)]).toEqual([false, false]);
    const link = await openTab();
    const asks = vi.spyOn(link.queryClient, 'invalidateQueries');
    await refuse(401);
    expect(asks).not.toHaveBeenCalled();
  });
});
