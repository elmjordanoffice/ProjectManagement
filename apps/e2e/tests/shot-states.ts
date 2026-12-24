import type { Page } from '@playwright/test';

/**
 * States a shot cannot reach by itself in a run with Deputy's hand-written answers, reached on the
 * page's way to the server: an answer the server gives in another state (Deputy still working, or
 * stopped), and an answer that does not come back (the server unreachable). The rest of the same batch
 * is answered as usual, as startup.spec.ts and reading.spec.ts fail one procedure of a batch.
 */

type Meta = { values?: Record<string, unknown>; referentialEqualities?: Record<string, string[]> };
type Answer = { result?: { data?: { json?: unknown; meta?: Meta } } } & Record<string, unknown>;

/** Whether a superjson path ("rehearsal.ways.0.at") still leads somewhere in the data. */
function leads(data: unknown, path: string): boolean {
  let at: unknown = data;
  for (const part of path.split('.')) {
    if (at === null || typeof at !== 'object' || !(part in (at as object))) return false;
    at = (at as Record<string, unknown>)[part];
  }
  return true;
}

/**
 * The data changed, with what superjson keeps beside it (its types, and which values are one and the
 * same) only where it still leads somewhere, as a server answering the new data would give it.
 */
function changed(data: { json?: unknown; meta?: Meta }, change: (json: unknown) => unknown) {
  const json = change(data.json);
  if (!data.meta) return { ...data, json };
  const meta: Meta = { ...data.meta };
  if (meta.values) meta.values = Object.fromEntries(Object.entries(meta.values).filter(([path]) => leads(json, path)));
  if (meta.referentialEqualities) {
    meta.referentialEqualities = Object.fromEntries(
      Object.entries(meta.referentialEqualities)
        .filter(([path]) => leads(json, path))
        .map(([path, same]) => [path, same.filter((p) => leads(json, p))] as const)
        .filter(([, same]) => same.length > 0),
    );
  }
  return { ...data, json, meta };
}

const proceduresOf = (url: string) => decodeURIComponent(new URL(url).pathname).split('/trpc/')[1]!.split(',');

/** The answer's headers without those that describe its old body, its length and its compression, so the new body is read whole. */
function headersFor(response: { headers: () => Record<string, string> }): Record<string, string> {
  const headers = { ...response.headers() };
  delete headers['content-length'];
  delete headers['content-encoding'];
  return headers;
}

/** Each answer of `procedure` reaches the page as `change` makes it. */
export async function rewriteAnswer(page: Page, procedure: string, change: (data: unknown) => unknown): Promise<void> {
  await page.route(
    (url) => url.pathname.includes(procedure),
    async (route) => {
      const response = await route.fetch();
      const procedures = proceduresOf(route.request().url());
      const body = (await response.json()) as Answer | Answer[];
      const rewrite = (item: Answer, name: string | undefined): Answer =>
        name === procedure && item.result?.data && 'json' in item.result.data ? { ...item, result: { ...item.result, data: changed(item.result.data, change) } } : item;
      const json = Array.isArray(body) ? body.map((item, i) => rewrite(item, procedures[i])) : rewrite(body, procedures[0]);
      await route.fulfill({ status: response.status(), headers: headersFor(response), json });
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
      await route.fulfill({ status: Array.isArray(body) ? response.status() : 500, headers: headersFor(response), json });
    },
  );
}

/**
 * A change that `procedure` asks for is answered as done, with `data`, and never reaches the server: the
 * page shows what comes of it, and the project stays as the shots after this one read it.
 */
export async function answerAsDone(page: Page, procedure: string, data: unknown): Promise<void> {
  await page.route(
    (url) => url.pathname.endsWith(`/${procedure}`),
    (route) => {
      const done = { result: { data: { json: data } } };
      return route.fulfill({ json: new URL(route.request().url()).searchParams.get('batch') === '1' ? [done] : done });
    },
  );
}
