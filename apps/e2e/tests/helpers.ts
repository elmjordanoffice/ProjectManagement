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
 * every point accepted and approved. Deputy's parts come from the hand-written fixtures.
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
      await trpc(request, 'plans.respond', { challengeId: point.id, rowVersion: point.rowVersion, response: 'accepted' }, 'mutation');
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

/** Calls a tRPC procedure that may be refused, and returns the HTTP status it answered with. */
export async function trpcStatus(request: APIRequestContext, procedure: string, input: unknown, kind: 'query' | 'mutation'): Promise<number> {
  const headers = { 'x-almodeer-org': DEMO.org };
  const res =
    kind === 'query'
      ? await request.get(`/trpc/${procedure}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`, { headers })
      : await request.post(`/trpc/${procedure}`, { data: { json: input }, headers });
  return res.status();
}

type CalendarRow = { label: string; fact: { id: string } | null; rule: { id: string; label: string } | null };
type DatesState = {
  setupConfirmed: boolean;
  groups: Record<string, CalendarRow[]>;
  instalments: { fact: { id: string; label: string }; requests: { id: string; status: string }[] }[];
  offCalendar: { id: string; label: string }[];
};
type Fact = { id: string; kind: string; reviewStatus: string; fields: Record<string, unknown> };
type ProposedRule = {
  mode: string;
  label: string;
  owedBy: string;
  source?: string;
  fact?: { id: string } | null;
  anchor?: { kind: 'fact'; link: { id: string } } | { kind: 'date'; on: string } | { kind: 'task_start' | 'task_finish'; taskId: string } | null;
  offset?: unknown;
  every?: unknown;
  firstOn?: string | null;
  untilOn?: string | null;
  event?: string | null;
  onSilence?: string;
  silence?: { id: string } | null;
  remindDays?: number;
};
type RuleChanges = Record<string, unknown>;

const datesState = (request: APIRequestContext) => trpc<DatesState>(request, 'dates.view', { projectId: DEMO.project }, 'query');

/** The plan's tasks by name, as the project manager reads them. */
export async function planTasks(request: APIRequestContext): Promise<Map<string, string>> {
  const plan = await trpc<{ tasks: { id: string; name: string }[] }>(request, 'plan.get', { projectId: DEMO.project }, 'query');
  return new Map(plan.tasks.map((t) => [t.name, t.id]));
}

/** "About the contract" as the project manager confirms it from the candidates code found, once. */
export async function confirmAboutContract(request: APIRequestContext): Promise<void> {
  if ((await datesState(request)).setupConfirmed) return;
  type Proposal = {
    fees: { passageId: string; clause: string | null; quote: string; amount: string; currency: string }[];
    vat: { passageId: string; clause: string | null; basis: string; quote: string }[];
    clientParties: { id: string }[];
    paymentPeriods: { fact: { id: string }; daysToPay: number | null }[];
  };
  const found = await trpc<Proposal>(request, 'contract.propose', { projectId: DEMO.project }, 'query');
  const fee = found.fees.find((f) => f.clause === '8.1' && f.currency === 'SAR')!;
  const vat = found.vat.find((v) => v.clause === '8.1')!;
  await trpc(
    request,
    'contract.confirm',
    {
      projectId: DEMO.project,
      clientPartyId: found.clientParties[0]!.id,
      fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
      vat: { basis: vat.basis, passageId: vat.passageId, quote: vat.quote },
      payFactId: found.paymentPeriods.find((p) => p.daysToPay === 45)!.fact.id,
    },
    'mutation',
  );
}

/** A proposed rule as the manager confirms it: links become fact ids; the rest as proposed, with the manager's changes. */
function ruleInput(rule: ProposedRule, changes: RuleChanges = {}) {
  const a = rule.anchor;
  const anchor = !a ? null : a.kind === 'fact' ? { kind: 'fact', factId: a.link.id } : a.kind === 'date' ? { kind: 'date', on: a.on } : { kind: a.kind, taskId: a.taskId };
  return {
    mode: rule.mode,
    label: rule.label,
    owedBy: rule.owedBy,
    source: rule.source ?? 'fact',
    factId: rule.fact?.id ?? null,
    anchor,
    offset: rule.offset ?? null,
    every: rule.every ?? null,
    firstOn: rule.firstOn ?? null,
    untilOn: rule.untilOn ?? null,
    event: rule.event ?? null,
    onSilence: rule.onSilence ?? 'nothing',
    silenceFactId: rule.silence?.id ?? null,
    remindDays: rule.remindDays ?? 5,
    ...changes,
  };
}

/** The sentence of clause 10.1 a rule from a clause keeps as its quote. */
export const CHANGE_QUOTE = 'The Supplier shall assess its effect on scope, schedule and fees within ten (10) working days.';

/**
 * The rules of journey J1 (docs/living-plans.md 4.6), confirmed through the API for every fact still
 * without one, as the project manager would confirm what code proposes. The operations handbook is
 * left without a rule, so "Needs a date" has a row.
 */
export async function confirmContractDates(request: APIRequestContext): Promise<void> {
  const state = await datesState(request);
  const waiting = new Set(state.groups.needs_a_date!.filter((r) => r.fact && !r.rule).map((r) => r.fact!.id));
  const facts = (await trpc<Fact[]>(request, 'reading.items', { projectId: DEMO.project }, 'query')).filter((f) => f.reviewStatus === 'confirmed' || f.reviewStatus === 'corrected');
  const fact = (kind: string, words: string) => facts.find((f) => f.kind === kind && JSON.stringify(f.fields).includes(words))!;
  const tasks = await planTasks(request);
  const deemed = fact('acceptance_criterion', 'deemed accepted');
  const proposed: [string, string, RuleChanges][] = [
    ['obligation', 'Name a project sponsor', {}],
    ['obligation', 'test environments', {}],
    ['deliverable', 'Solution design document', {}],
    ['deliverable', 'Release for user acceptance testing', {}],
    // "Testing starts" names no fact exactly, so the manager picks the plan's testing task.
    ['obligation', 'anonymised test data', { anchor: { kind: 'task_start', taskId: tasks.get('User acceptance testing') } }],
    ['obligation', 'written progress report', { firstOn: '2027-03-11' }],
    ['obligation', 'steering committee', { firstOn: '2027-03-31' }],
    // Clause 7.3 is picked by the manager from the confirmed acceptance criteria: nothing picks it for them.
    ['obligation', 'Review each deliverable', { onSilence: 'deemed_accepted', silenceFactId: deemed.id }],
    ['obligation', 'personal data breach', {}],
    ['obligation', 'confidential information', {}],
  ];
  for (const [kind, words, changes] of proposed) {
    const f = fact(kind, words);
    if (!waiting.has(f.id)) continue;
    const p = await trpc<{ proposal: { rule: ProposedRule } }>(request, 'dates.propose', { projectId: DEMO.project, factId: f.id }, 'query');
    await trpc(request, 'dates.save', { projectId: DEMO.project, rule: ruleInput(p.proposal.rule, changes) }, 'mutation');
  }
  for (const [words, task] of [
    ['Production release', 'Migrate data and rehearse go-live'],
    ['Training materials', 'Prepare the training materials'],
  ] as const) {
    const f = fact('deliverable', words);
    if (!waiting.has(f.id)) continue;
    const rule = { mode: 'once', label: words, owedBy: 'supplier', source: 'fact', fact: { id: f.id }, anchor: { kind: 'task_finish', taskId: tasks.get(task)! }, offset: { n: 0, unit: 'calendar_days', direction: 'after' } } as const;
    await trpc(request, 'dates.save', { projectId: DEMO.project, rule: ruleInput(rule) }, 'mutation');
  }
  // Clause 10.1 has no fact behind it: its sentence is stored as a verified quote.
  if (!Object.values(state.groups).some((rows) => rows.some((r) => r.rule?.label === 'Assess a requested change'))) {
    const doc = await trpc<{ passages: { id: string; clauseRef: string | null }[] }>(request, 'projects.document', { documentId: DEMO.contract }, 'query');
    const passageId = doc.passages.find((p) => p.clauseRef === '10.1')!.id;
    const read = await trpc<{ quote: string; reading: { proposal: { offset: unknown } } }>(request, 'dates.fromClause', { projectId: DEMO.project, passageId, quote: CHANGE_QUOTE }, 'query');
    const rule = { mode: 'on_event', label: 'Assess a requested change', owedBy: 'supplier', source: 'clause', offset: read.reading.proposal.offset, event: 'request' } as const;
    await trpc(request, 'dates.save', { projectId: DEMO.project, rule: ruleInput(rule), citation: { passageId, quote: read.quote } }, 'mutation');
  }
}

type OutgoingListRow = { id: string; sequence: number; status: string; outcome: string | null; version: number };

/** The documents that leave the project, as the managers list them. */
export function outgoingList(request: APIRequestContext): Promise<OutgoingListRow[]> {
  return trpc<OutgoingListRow[]>(request, 'outgoing.list', { projectId: DEMO.project, view: 'outgoing' }, 'query');
}

/** What each prepared request records happened: the day, and the project manager's note. */
const EVENTS: Record<string, { on: string; note: string }> = {
  Signature: { on: '2027-01-10', note: 'The agreement was signed.' },
  'End of the warranty period': { on: '2027-03-01', note: 'The warranty period ended.' },
  'Go-live': { on: '2027-03-01', note: 'The portal went live.' },
};

/**
 * Payment requests in every state a page can show: one sent (shared with the team), one approved and
 * not sent, one draft. Each is prepared by the project manager for an instalment's event; a state
 * already held by a request, such as one released by an accepted delivery, is left as it is.
 */
export async function preparePaymentRequests(request: APIRequestContext): Promise<{ draft: string; approved: string; sent: string }> {
  await confirmAboutContract(request);
  const free = async () => (await datesState(request)).instalments.filter((i) => EVENTS[i.fact.label] && i.requests.every((r) => r.status === 'cancelled'));
  const compose = async () => {
    const ins = (await free())[0]!;
    const event = EVENTS[ins.fact.label]!;
    const made = await trpc<{ ok: true; id: string } | { ok: false; problem: string }>(request, 'payments.fromEvent', { projectId: DEMO.project, payFactId: ins.fact.id, ...event }, 'mutation');
    if (!made.ok) throw new Error(made.problem);
    return (await outgoingList(request)).find((r) => r.id === made.id)!;
  };
  const approve = async (row: OutgoingListRow) => {
    const done = await trpc<{ version: number }>(request, 'outgoing.approve', { id: row.id, version: row.version }, 'mutation');
    return { ...row, status: 'approved', version: done.version };
  };
  let rows = await outgoingList(request);
  if (!rows.some((r) => r.status === 'sent')) {
    const row = await approve(await compose());
    await trpc(request, 'outgoing.markSent', { id: row.id, version: row.version, sentOn: '2027-03-10', share: ['team'], invoiceReceivedOn: '2027-03-10' }, 'mutation');
  }
  rows = await outgoingList(request);
  if (!rows.some((r) => r.status === 'approved')) await approve(rows.find((r) => r.status === 'draft') ?? (await compose()));
  rows = await outgoingList(request);
  if (!rows.some((r) => r.status === 'draft')) await compose();
  rows = await outgoingList(request);
  const first = (status: string) => rows.filter((r) => r.status === status).sort((a, b) => a.sequence - b.sequence)[0]!.id;
  return { draft: first('draft'), approved: first('approved'), sent: first('sent') };
}

/**
 * A delivery waiting for the client's answer in Almodeer: the release for user acceptance testing,
 * delivered today under clause 7.1 and shared with the client by the project manager.
 */
export async function prepareWaitingDelivery(request: APIRequestContext): Promise<string> {
  const task = 'Release for user acceptance testing';
  const taskId = (await planTasks(request)).get(task)!;
  type ForTask = { rules: { id: string; clause: string | null }[]; delivery: { id: string; version: number; actions: { share: boolean } } | null };
  const forTask = await trpc<ForTask>(request, 'acceptance.forTask', { taskId }, 'query');
  const delivery =
    forTask.delivery ??
    (await trpc<{ id: string; version: number }>(request, 'acceptance.deliver', { taskId, deliveredOn: '2027-03-10', reviewRuleId: forTask.rules.find((r) => r.clause === '7.1')?.id ?? null, payFactId: null }, 'mutation'));
  if (!forTask.delivery || forTask.delivery.actions.share) await trpc(request, 'acceptance.share', { id: delivery.id, version: delivery.version }, 'mutation');
  return task;
}

/**
 * The contract's dates and money in a state every screen of them can show (docs/living-plans.md
 * 4 to 7), whatever the journeys left: the reading reviewed, "About the contract" confirmed, the J1
 * rules, a delivery waiting for the client, and payment requests in each state. Each step is skipped
 * once done.
 */
export async function prepareContractWork(request: APIRequestContext) {
  await ensureReading(request);
  await confirmFacts(request);
  await confirmAboutContract(request);
  await confirmContractDates(request);
  const waitingTask = await prepareWaitingDelivery(request);
  return { waitingTask, documents: await preparePaymentRequests(request) };
}
