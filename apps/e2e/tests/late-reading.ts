import { expect, type Page } from '@playwright/test';

export interface LateReading {
  /** Until the page has read it once, and the device keeps it for the next page. */
  kept: () => Promise<void>;
  /** The page's next readings bring what it read last. */
  older: () => void;
  hold: () => void;
  fail: () => void;
  /** What waits is answered, and from here on as the server has it. */
  now: () => void;
  /** Until the page has asked for one that waits. */
  waits: () => Promise<void>;
}

type Input = Record<string, unknown>;
/** The answers in the offline copy that this browser holds (apps/app/src/lib/query.ts), by what was asked. */
async function onDevice(page: Page): Promise<{ queryKey: [string[], { input?: Input }?]; state: { data?: unknown } }[]> {
  const copy = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('almodeer', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('kv');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const got = open.result.transaction('kv').objectStore('kv').get('almodeer.cache');
          got.onsuccess = () => (open.result.close(), resolve(String(got.result ?? '{}')));
          got.onerror = () => reject(got.error);
        };
      }),
  );
  const { json } = JSON.parse(copy) as { json?: { clientState: { queries: Awaited<ReturnType<typeof onDevice>> } } };
  return json?.clientState.queries ?? [];
}

const proceduresOf = (url: URL) => decodeURIComponent(url.pathname).split('/trpc/')[1]?.split(',') ?? [];

/** Closes the page. An answer that is still on its way to it then, such as to a page it was on before, isn't waited for and is no failure. */
export async function leave(page: Page): Promise<void> {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.context().close();
}

/**
 * What this page is told when it asks for one thing, `of` the project or of what is given with it: the server's own answer, a
 * failure, nothing until it is let go, or what it read before somebody else changed it. What is asked for in the same request is
 * answered as usual, and comes with it.
 */
export async function lateReading(page: Page, procedure: string, of: Input = {}): Promise<LateReading> {
  const isAbout = (input: Input | undefined) => Object.entries(of).every(([key, value]) => input?.[key] === value);
  let last: unknown;
  let stands: 'older' | 'failed' | 'now' = 'now';
  let held = Promise.resolve();
  let go = () => undefined as void;
  let waiting = 0;
  /** Its places in a request: one that was asked for and at once asked for again is in it twice. */
  const placesIn = (url: URL) => {
    const asked = JSON.parse(url.searchParams.get('input') ?? '{}') as Record<number, { json?: Input }>;
    return proceduresOf(url).flatMap((name, i) => (name === procedure && isAbout(asked[i]?.json) ? [i] : []));
  };
  const hold = () => void (held = new Promise((resolve) => (go = resolve)));
  await page.route(
    (url) => placesIn(url).length > 0,
    async (route) => {
      waiting += 1;
      await held;
      waiting -= 1;
      const as = stands;
      const response = await route.fetch();
      const body = (await response.json()) as unknown[];
      const places = placesIn(new URL(route.request().url()));
      if (as === 'now') last = body[places[0]!];
      const failed = { error: { json: { message: 'internal', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: procedure } } } };
      await route.fulfill({ response, json: as === 'now' ? body : body.map((answer, i) => (!places.includes(i) ? answer : as === 'older' ? last : failed)) });
    },
  );
  const turn = (to: typeof stands) => () => ((stands = to), go());
  return {
    kept: () => expect.poll(async () => (await onDevice(page)).some(({ queryKey: [path, asked], state }) => path.join('.') === procedure && isAbout(asked?.input) && state.data !== undefined)).toBe(true),
    older: () => void (stands = 'older'),
    hold,
    fail: turn('failed'),
    now: turn('now'),
    waits: () => expect.poll(() => waiting).toBeGreaterThan(0),
  };
}
