import { MutationObserver, notifyManager, QueryObserver } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { asksForFile, queryClient, shouldPersist } from './query';
import { onSaveUnanswered } from './unanswered';

/** A request that never reached the server, as the browser reports it. */
const lost = () => Promise.reject(new TypeError('Failed to fetch'));
const run = (meta?: Record<string, unknown>) => queryClient.getMutationCache().build(queryClient, { mutationFn: lost, meta }).execute(undefined).catch(() => undefined);

afterEach(() => queryClient.clear());

it('tells the person to look whether a save was made when no answer came, and never does for a file they asked for', async () => {
  const tell = vi.fn();
  const stop = onSaveUnanswered(tell);
  await run();
  expect(tell).toHaveBeenCalledTimes(1);
  // An export saves nothing: the page's own words, such as "The file couldn’t be prepared", stand alone.
  await run(asksForFile);
  expect(tell).toHaveBeenCalledTimes(1);
  stop();
});

it('keeps the list of projects on the device, but never that there are none', () => {
  const key = [['projects', 'list'], { type: 'query' }];
  const kept = () => shouldPersist(queryClient.getQueryCache().find({ queryKey: key })!);
  queryClient.setQueryData(key, []);
  expect(kept()).toBe(false);
  queryClient.setQueryData(key, [{ id: 'p1' }]);
  expect(kept()).toBe(true);
});

it('keeps no answer that goes as soon as its place is closed', async () => {
  const key = [['conversationRecords', 'prefill'], { input: { messageId: 'm1' }, type: 'query' }];
  await queryClient.fetchQuery({ queryKey: key, queryFn: () => ({ words: 'The client may cancel' }), gcTime: 0 });
  expect(shouldPersist(queryClient.getQueryCache().find({ queryKey: key })!)).toBe(false);
});

it('keeps no answer to a question that was asked with the words somebody is writing', () => {
  for (const [asked, stays] of [
    ['lessons.forRisk', false],
    ['conversation.recordable', false],
    ['lessons.list', true],
  ] as const) {
    const key = [asked.split('.'), { input: { title: 'Testers are away' }, type: 'query' }];
    queryClient.setQueryData(key, [{ id: 'l1' }]);
    expect(shouldPersist(queryClient.getQueryCache().find({ queryKey: key })!), asked).toBe(stays);
  }
});

it('keeps no copy of a contract whose project doesn’t exist yet', () => {
  const key = [['newProject', 'kept'], { type: 'query' }];
  queryClient.setQueryData(key, { files: [{ id: 'f1', name: 'contract.docx' }] });
  expect(shouldPersist(queryClient.getQueryCache().find({ queryKey: key })!)).toBe(false);
});

it('keeps answers for the build that asked for them alone, so that the next one never misreads them', async () => {
  const opened = async (entry?: string) => {
    vi.resetModules();
    vi.stubGlobal('document', { scripts: [{ src: 'https://app.example/_expo/static/js/web/__expo-metro-runtime-bb21d83bfcba.js' }, ...(entry ? [{ src: `https://app.example/_expo/static/js/web/${entry}` }] : [])] });
    const { CACHE_VERSION } = await import('./query');
    vi.unstubAllGlobals();
    return CACHE_VERSION;
  };
  const first = await opened('entry-5530ceac621efaf693c0b7c6080e0f5d.js');
  expect(first).toContain('5530ceac621efaf693c0b7c6080e0f5d');
  expect(await opened('entry-5530ceac621efaf693c0b7c6080e0f5d.js')).toBe(first);
  expect(await opened('entry-0f5d6080e7c6c0b7f693efaf621eceac.js')).not.toBe(first);
  // The development server and a phone have no such script, and go by the word alone.
  expect(await opened()).toBe((await import('./query')).CACHE_VERSION);
});

it('leaves a read that has just failed alone when another part of the page is drawn from it, and asks again when the page is opened later', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const ask = vi.fn(lost);
  const drawn = () => new QueryObserver(queryClient, { queryKey: ['stages'], queryFn: ask, retry: false }).subscribe(() => {});
  const stops = [drawn()];
  await vi.waitFor(() => expect(queryClient.getQueryState(['stages'])?.status).toBe('error'));
  stops.push(drawn());
  expect(ask).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 6_000);
  stops.push(drawn());
  expect(ask).toHaveBeenCalledTimes(2);
  stops.forEach((stop) => stop());
  vi.useRealTimers();
});

it('lets a page know that a press is being answered before another press can come', async () => {
  let waiting = false;
  const add = new MutationObserver(queryClient, { mutationFn: () => new Promise<void>(() => undefined) });
  // As the library's own hook tells the page.
  const stop = add.subscribe(
    notifyManager.batchCalls(() => {
      waiting = add.getCurrentResult().isPending;
    }),
  );
  void add.mutate();
  // The next press is a task of its own, and everything this one started in its own has run by then.
  await Promise.resolve();
  expect(waiting).toBe(true);
  stop();
});
