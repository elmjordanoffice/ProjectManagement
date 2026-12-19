import type { Page } from '@playwright/test';

/**
 * States a shot cannot reach by itself in a run with Deputy's hand-written answers, reached on the
 * page's way to the server: an answer the server gives in another state (Deputy still working, or
 * stopped), and an answer that does not come back (the server unreachable). The rest of the same batch
 * is answered as usual, as startup.spec.ts and reading.spec.ts fail one procedure of a batch.
 */

type Answer = { result?: { data?: { json?: unknown } } } & Record<string, unknown>;

const proceduresOf = (url: string) => decodeURIComponent(new URL(url).pathname).split('/trpc/')[1]!.split(',');

/** Each answer of `procedure` reaches the page as `change` makes it. */
export async function rewriteAnswer(page: Page, procedure: string, change: (data: unknown) => unknown): Promise<void> {
  await page.route(
    (url) => url.pathname.includes(procedure),
    async (route) => {
      const response = await route.fetch();
      const procedures = proceduresOf(route.request().url());
      const body = (await response.json()) as Answer | Answer[];
      const rewrite = (item: Answer, name: string | undefined): Answer =>
        name === procedure && item.result?.data && 'json' in item.result.data ? { ...item, result: { ...item.result, data: { ...item.result.data, json: change(item.result.data.json) } } } : item;
      const json = Array.isArray(body) ? body.map((item, i) => rewrite(item, procedures[i])) : rewrite(body, procedures[0]);
      await route.fulfill({ response, json });
    },
  );
}

/**
 * Each answer of `procedure` fails as a server that cannot be reached would make it. A request for it
 * alone never reaches the server, so a change it asks for is not made.
 */
export async function failAnswer(page: Page, procedure: string): Promise<void> {
  await page.route(
    (url) => url.pathname.includes(procedure),
    async (route) => {
      const procedures = proceduresOf(route.request().url());
      const failed = { error: { json: { message: 'unavailable', code: -32603, data: { code: 'INTERNAL_SERVER_ERROR', httpStatus: 500, path: procedure } } } };
      const batched = new URL(route.request().url()).searchParams.get('batch') === '1';
      if (procedures.every((p) => p === procedure)) return route.fulfill({ status: 500, json: batched ? procedures.map(() => failed) : failed });
      const response = await route.fetch();
      const body = (await response.json()) as unknown;
      const json = Array.isArray(body) ? body.map((item, i) => (procedures[i] === procedure ? failed : item)) : failed;
      await route.fulfill({ response, status: Array.isArray(body) ? response.status() : 500, json });
    },
  );
}
