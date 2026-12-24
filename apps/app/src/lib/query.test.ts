import { afterEach, expect, it, vi } from 'vitest';
import { asksForFile, onSaveUnanswered, queryClient, shouldPersist } from './query';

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
