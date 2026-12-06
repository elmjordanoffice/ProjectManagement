import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const USERS = {
  faris: { email: 'faris@sarab.example', name: 'Faris Nasser' },
  layla: { email: 'layla@sarab.example', name: 'Layla Haddad' },
  hana: { email: 'hana@sarab.example', name: 'Hana Aziz' },
  yousef: { email: 'yousef@sarab.example', name: 'Yousef Karim' },
  omar: { email: 'omar@sarab.example', name: 'Omar Saleh' },
  salma: { email: 'salma@qamar-health.example', name: 'Salma Rahman' },
  rami: { email: 'rami@bayan-hosting.example', name: 'Rami Aoun' },
} as const;

/** Signs in through the development endpoint (cookies land in the page's context) and opens a path. */
export async function signInAs(page: Page, email: string, path = '/'): Promise<void> {
  const res = await page.request.post('/api/auth/dev/sign-in', { data: { email } });
  expect(res.ok()).toBe(true);
  await page.goto(path);
}

/** Sets the language and appearance before the app starts, as a returning person would have them. */
export async function presetLook(page: Page, locale: 'en' | 'ar', appearance: 'light' | 'dark'): Promise<void> {
  await page.addInitScript(
    ([l, a]) => {
      localStorage.setItem('almodeer.locale', l);
      localStorage.setItem('almodeer.appearance', a);
      localStorage.setItem('almodeer.justSignedIn', '1');
    },
    [locale, appearance] as const,
  );
}

export function heading(page: Page, name: string | RegExp) {
  return page.getByRole('heading', { level: 1, name });
}

export const DEMO = {
  org: '01a2309e-2400-7474-937c-3092767fea7f',
  project: '01a2309e-27e8-727b-948b-9670cde03c71',
  contract: '01a2309e-7608-7f97-b5f3-182256018489',
} as const;

type ReadingState = { canManage: boolean; run: { status: string } | null; counts: { proposed: number } | null };

/** Calls a tRPC query or mutation over plain HTTP, as the person signed in on this request context. */
async function trpc<T>(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation'): Promise<T> {
  const headers = { 'x-almodeer-org': DEMO.org };
  const res =
    kind === 'query'
      ? await request.get(`/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`, { headers })
      : await request.post(`/trpc/${procedure}`, { data: { json: input }, headers });
  expect(res.ok(), `${procedure}: ${res.status()}`).toBe(true);
  return ((await res.json()) as { result: { data: { json: T } } }).result.data.json;
}

/** Saves the signed-in person's language on their account, as the account menu does. */
export async function setLanguage(request: APIRequestContext, locale: 'en' | 'ar'): Promise<void> {
  await trpc(request, 'me.updatePreferences', { locale }, 'mutation');
}

/**
 * Makes sure the demo project has a finished reading, asking for one in English if needed. The
 * end-to-end server answers from hand-written fixtures (fixtures/demo-reading.ts), not a model.
 */
export async function ensureReading(request: APIRequestContext): Promise<void> {
  const state = () => trpc<ReadingState>(request, 'reading.state', { projectId: DEMO.project }, 'query');
  const now = await state();
  expect(now.canManage).toBe(true);
  if (now.counts) return;
  if (!now.run || now.run.status === 'failed') {
    await setLanguage(request, 'en');
    await trpc(request, 'reading.start', { projectId: DEMO.project }, 'mutation');
  }
  await expect.poll(async () => (await state()).run?.status, { timeout: 60_000, intervals: [500] }).toBe('succeeded');
}
