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
export async function signInAs(page: Page, email: string, path: string | null = '/'): Promise<void> {
  const res = await page.request.post('/api/auth/dev/sign-in', { data: { email } });
  expect(res.ok()).toBe(true);
  if (path !== null) await page.goto(path);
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
export async function trpc<T>(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation'): Promise<T> {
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

type ReadingItem = { id: string; version: number; reviewStatus: string };

/** Confirms every fact still waiting for review, so plans can be drafted from them. */
export async function confirmFacts(request: APIRequestContext): Promise<void> {
  const items = await trpc<ReadingItem[]>(request, 'reading.items', { projectId: DEMO.project }, 'query');
  for (const item of items.filter((i) => i.reviewStatus === 'proposed')) {
    await trpc(request, 'reading.review', { action: 'confirm', itemId: item.id, version: item.version }, 'mutation');
  }
}

type Settleable = { id: string; version: number; status: string };

/** Settles every open issue in the documents with a note, and sets aside every open question. */
export async function settleDocuments(request: APIRequestContext): Promise<void> {
  const findings = await trpc<Settleable[]>(request, 'reading.findings', { projectId: DEMO.project }, 'query');
  for (const f of findings.filter((x) => x.status === 'open')) {
    await trpc(request, 'reading.setFinding', { findingId: f.id, version: f.version, status: 'resolved', note: 'To raise with the client in the first email.' }, 'mutation');
  }
  const questions = await trpc<Settleable[]>(request, 'reading.questions', { projectId: DEMO.project }, 'query');
  for (const q of questions.filter((x) => x.status === 'open')) {
    await trpc(request, 'reading.setQuestion', { questionId: q.id, version: q.version, status: 'dismissed' }, 'mutation');
  }
}

export const PLAN_KINDS = ['charter', 'scope', 'schedule', 'stakeholders', 'responsibilities', 'risks', 'communication'] as const;
export type PlanKind = (typeof PLAN_KINDS)[number];

type Run = { status: string } | null;
type PlanList = { plans: { kind: PlanKind; current: { id: string; status: string } | null; draftRun: Run; review: Run }[] };
type PlanPage = {
  version: { id: string; status: string; rowVersion: number } | null;
  review: { status: string; stale: boolean } | null;
  points: { id: string; rowVersion: number; response: string }[];
};

const settled = (run: Run) => !run || (run.status !== 'queued' && run.status !== 'running');

/**
 * Brings the demo project's plan set to a known state through the API: the reading done and its
 * facts confirmed, every plan drafted in English, and the plans named in `approve` challenged,
 * every point answered (accepted, or adjusted when it names a gap left open) and approved. Deputy's parts come from the hand-written fixtures.
 */
export async function preparePlanSet(request: APIRequestContext, { approve = [], challenge = [] }: { approve?: readonly PlanKind[]; challenge?: readonly PlanKind[] } = {}): Promise<void> {
  await ensureReading(request);
  await confirmFacts(request);
  const list = () => trpc<PlanList>(request, 'plans.list', { projectId: DEMO.project }, 'query');
  const missing = (await list()).plans.filter((p) => !p.current).map((p) => p.kind);
  if (missing.length > 0) await trpc(request, 'plans.draft', { projectId: DEMO.project, kinds: missing, language: 'en' }, 'mutation');
  await expect.poll(async () => (await list()).plans.every((p) => settled(p.draftRun)), { timeout: 60_000, intervals: [500] }).toBe(true);

  const page = (kind: PlanKind) => trpc<PlanPage>(request, 'plans.get', { projectId: DEMO.project, kind }, 'query');
  for (const kind of new Set([...challenge, ...approve])) {
    let plan = await page(kind);
    if (plan.version?.status !== 'draft') continue;
    if (!plan.review || plan.review.stale) await trpc(request, 'plans.challenge', { versionId: plan.version.id }, 'mutation');
    await expect.poll(async () => settled((await page(kind)).review), { timeout: 60_000, intervals: [500] }).toBe(true);
    if (!approve.includes(kind)) continue;
    plan = await page(kind);
    for (const point of plan.points.filter((p) => p.response === 'open')) {
      const answer = { challengeId: point.id, rowVersion: point.rowVersion, response: 'accepted' };
      const accepted = await request.post('/trpc/plans.respond', { data: { json: answer }, headers: { 'x-almodeer-org': DEMO.org } });
      if (accepted.ok()) continue;
      // A check that names something missing is accepted only once the plan has it, so it is adjusted with a reason instead.
      expect(await accepted.text()).toContain('stillMissing');
      await trpc(request, 'plans.respond', { ...answer, response: 'adjusted', reason: 'Agreed with the client at the kickoff, and written into the next version.' }, 'mutation');
    }
    plan = await page(kind);
    await trpc(request, 'plans.approve', { versionId: plan.version!.id, rowVersion: plan.version!.rowVersion }, 'mutation');
  }
}

type KickoffState = { visible: boolean; drafts: { kind: 'kickoff_outline' | 'client_email'; run: Run; draft: unknown }[] };

/** Has Deputy draft whichever kickoff drafts are missing (the charter must be approved), and waits for them. */
export async function prepareKickoff(request: APIRequestContext): Promise<void> {
  const state = () => trpc<KickoffState>(request, 'kickoff.state', { projectId: DEMO.project }, 'query');
  for (const d of (await state()).drafts.filter((x) => !x.draft && settled(x.run))) {
    await trpc(request, 'kickoff.draft', { projectId: DEMO.project, kind: d.kind }, 'mutation');
  }
  await expect.poll(async () => (await state()).drafts.every((d) => settled(d.run) && d.draft), { timeout: 60_000, intervals: [500] }).toBe(true);
}
