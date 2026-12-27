import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type FileChooser, type Locator, type Page } from '@playwright/test';
import { benefitPageWords, headlines, interpolate, pluralise } from '@almodeer/i18n';
import { DEMO, USERS, confirmFacts, confirmRegisters, ensureReading, startRegisters, tile, trpc, whole } from './helpers';
import { ensureBenefits, restored, VALUES_FILE } from './benefits-fixture';
import { ensureKnowledge } from './knowledge-fixture';
import { like, loads, localeOf, notLoaded, toTop, within, wordsOf } from './shot-page';
import { rewriteAnswer } from './shot-states';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of Phase 5b, benefits after go-live (docs/closure-and-portfolio.md section
 * 5): on Qamar lab results app as its fixtures play it with its benefits, on Wednesday 10 March 2027, the
 * Benefits page and its list, B1's page with its values over time, every month of it holding a value, B3
 * too early, B2 met, the panels to correct a value, set how it is measured and stop measuring, the import
 * page and what a file holds, the loading, error and refusal states, and the Benefits page of a project
 * with no benefit; on 2 April 2027, Hana's Today, Omar's home and the managers' Benefits page with the
 * values due, and "Record a value" on the month due. Then, on 10 March, the fixture's import undone: B1's
 * value withdrawn in its history, B3 with no value since measuring started, and what the first import
 * would bring; and, the import applied again, a file that corrects two values with one reason.
 * `benefitEndShots` comes after the archive's shots, on the archived project: its Today, the sponsor's
 * home and the Benefits page with the values due, and a value recorded there; on 3 May 2027, B1's target date
 * passed while April waits for its value, then missed once April's is brought in, then marked as not met and B3
 * stopped, and B2 measured again to be marked as met; and a
 * benefit of the Qamar patient portal before go-live. `benefitReportShots` comes last of all, after the
 * closure pack's shots, since the report it prepares is an outgoing document every archive and pack shot
 * would list: the closure report's benefits on QLR live again, B2 met again. Panels are shot open, never
 * saved; the import's undo and its second import, the verdicts and the report are made through the routes,
 * as the person would, each once.
 */
export interface BenefitShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  as: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** B1's values for March and April 2027, short of its target of 1,500: only the shots of a target missed hold them. */
const APRIL = {
  name: 'qlr-benefit-values-april.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(['Benefit,For,Value,From,Note', 'B1,2027-03,2050,Qamar’s call centre report for March 2027,', 'B1,2027-04,1760,Qamar’s call centre report for April 2027,'].join('\n')),
};

/** QLR with its benefits on a day, as Hana reads the project list, with B1's values for March and April brought in or without them. */
const on = (day: string, april = false) => async (request: APIRequestContext) => {
  const played = await ensureBenefits(request);
  await moveDay(request, day);
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  const held = (await importsOf(request, played.project)).find((x) => !x.undone && x.fileName === APRIL.name);
  if (held && !april) await trpc(request, 'benefits.undoImport', { id: held.id }, 'mutation');
  if (!held && april) {
    const file = await sendValues(request, played.project, APRIL.name, APRIL.buffer, APRIL.mimeType);
    await trpc(request, 'benefits.importApply', { projectId: played.project, file, correct: false, reason: null }, 'mutation');
  }
  return played.project;
};
const qlr = on('2027-03-10');
const due = on('2027-04-02');

type Listed = { benefits: { id: string; label: string | null; verdict: { verdict: string } | null }[] };

/**
 * A benefit's page by its number. A path is worked out after the shot's project has set its day, so it reads QLR as Hana
 * does without moving the day, as ensureBenefits would.
 */
const benefit = (label: 'B1' | 'B2' | 'B3') => async (request: APIRequestContext) => {
  const project = await ensureKnowledge(request);
  const list = await trpc<Listed>(request, 'benefits.list', { projectId: project }, 'query');
  return `/plan/scope/benefits/${list.benefits.find((b) => b.label === label)!.id}`;
};

type Imports = { id: string; fileName: string; undone: unknown }[];
const importsOf = (request: APIRequestContext, project: string) => trpc<Imports>(request, 'benefits.imports', { projectId: project }, 'query');

/** QLR on 10 March with every import undone, as Hana undoes the fixture's from the import page: its values withdrawn, kept in each history. */
const undone = async (request: APIRequestContext) => {
  const project = await qlr(request);
  for (const x of await importsOf(request, project)) if (!x.undone) await trpc(request, 'benefits.undoImport', { id: x.id }, 'mutation');
  return project;
};

/** Sends a values file to the import route, as the import page does, and gives the file as the preview reads it. */
async function sendValues(request: APIRequestContext, project: string, name: string, buffer: Buffer, mimeType: string) {
  const res = await request.post(`/api/projects/${project}/benefits/import`, { headers: { 'x-almodeer-org': DEMO.org }, multipart: { file: { name, mimeType, buffer } } });
  expect(res.ok(), `values file: ${res.status()}`).toBe(true);
  return ((await res.json()) as { file: { key: string; sha256: string; name: string } }).file;
}

/** QLR on 10 March with the values file imported again once every import was undone, so February's values count again. */
const reimported = async (request: APIRequestContext) => {
  const project = await qlr(request);
  if ((await importsOf(request, project)).every((x) => x.undone)) {
    const file = await sendValues(request, project, 'qlr-benefit-values.xlsx', readFileSync(VALUES_FILE), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    await trpc(request, 'benefits.importApply', { projectId: project, file, correct: false, reason: null }, 'mutation');
  }
  return project;
};

/** A file whose two rows hold a value other than the one recorded for their month: each kept only with "Correct the values". */
const REVISED = {
  name: 'qlr-benefit-values-revised.csv',
  mimeType: 'text/csv',
  buffer: Buffer.from(['Benefit,For,Value,From,Note', 'B1,2027-01,2650,Qamar’s revised call centre report for January 2027,', 'B3,2027-02,7450,The clinics’ corrected print counts for February 2027,'].join('\n')),
};

/** Wadi Ghaim refill app, which records no benefit, as Hana, its co-manager, reads it on 10 March 2027. */
const noBenefits = async (request: APIRequestContext) => {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.hana.email } });
  const project = await ensureWadiGhaim(request);
  await moveDay(request, '2027-03-10');
  return project;
};

const words = (ar: boolean) => benefitPageWords(localeOf(ar));
const main = (p: Page) => p.getByRole('main');
/** What a benefits page leads with, as its heading. */
const saidOver = (p: Page, says: { lines: readonly string[] }) => main(p).getByRole('heading', { level: 1, name: like(says.lines.join(' ')) });

/** The benefits of a project, whole: how each stands, with what its shot asks of the page. */
const benefits = (shows?: (p: Page, ar: boolean) => Locator) => async (p: Page, ar: boolean) => {
  await whole(p, wordsOf(ar).m.registerPages.pages.scope);
  await expect((shows?.(p, ar) ?? main(p).getByRole('link', { name: like(words(ar).tiles.open) })).first()).toBeVisible();
};
/** The value of a benefit that a month has ended without. */
const aValueIsDue = (p: Page, ar: boolean) => main(p).getByRole('button', { name: like(words(ar).next.recordSaid) });

/** One benefit's page, whole: how it stands, and one of its tiles at the top of the picture where the shot is of that. */
const benefitPage = (label: 'B1' | 'B2' | 'B3', part?: (w: ReturnType<typeof words>) => string, shows?: (tile: Locator, w: ReturnType<typeof words>) => Locator) => async (p: Page, ar: boolean) => {
  const w = words(ar);
  await whole(p, interpolate(w.page.name, { label }));
  await expect(main(p).getByRole('heading', { level: 1 })).toBeVisible();
  if (!part) return;
  const shown = tile(p, part(w));
  await expect(shows?.(shown, w) ?? shown).toBeVisible();
  await toTop(shown);
};
/** Presses one of a benefit's buttons, and gives the panel that opens. */
async function opened(p: Page, button: string | RegExp, title: string): Promise<Locator> {
  await main(p).getByRole('button', { name: button, exact: true }).first().click();
  const panel = p.getByRole('dialog', { name: title });
  await expect(panel).toBeVisible();
  return panel;
}

/** A value due, asked for on the reader's own Today or on the sponsor's home. */
const asksForValue = async (p: Page, ar: boolean) => {
  const { m } = wordsOf(ar);
  await whole(p, m.nav.spaces.today);
  await expect(main(p).getByRole('button', { name: m.day.matter.recordValue, exact: true }).first()).toBeVisible();
};

/** A file chosen on the import page, and read. */
async function chosen(p: Page, ar: boolean, file: Parameters<FileChooser['setFiles']>[0]) {
  const { import: w } = words(ar);
  await whole(p, w.name);
  const chooser = p.waitForEvent('filechooser');
  await main(p).getByRole('button', { name: w.choose, exact: true }).click();
  await (await chooser).setFiles(file);
  await expect(main(p).getByRole('button', { name: w.another, exact: true })).toBeVisible({ timeout: 30_000 });
}

const routeOf = (procedure: string) => new RegExp(`/trpc/[^?]*\\b${procedure.replace('.', '\\.')}\\b`);
/** Holds a route's answer back, so its loading state shows. */
const hold = (procedure: string) => async (p: Page) => {
  await p.route(routeOf(procedure), () => undefined);
};
/** Answers a route with a server error, so its error state shows. */
const fail = (procedure: string) => async (p: Page) => {
  await p.route(routeOf(procedure), (r) => r.fulfill({ status: 503, json: { error: 'unavailable' } }));
};
/** What a benefit says of where each value came from, down to a value that was withdrawn or brought in from a file. */
const history = (p: Page, ar: boolean, says: RegExp) => benefitPage('B1', (w) => w.history.title, (tile) => tile.getByText(says).first())(p, ar);

export function benefitShots(): BenefitShot[] {
  const on = (view: string) => `/plan/scope?view=benefits${view}`;
  return [
    { name: 'benefits-progress', signedIn: true, as: 'hana', path: on(''), project: qlr, ready: benefits() },
    {
      name: 'benefits-as-list',
      signedIn: true,
      as: 'hana',
      path: on(''),
      project: qlr,
      ready: async (p, ar) => {
        await benefits()(p, ar);
        const list = await opened(p, words(ar).asList, pluralise(localeOf(ar), words(ar).all, 3));
        await expect(list.getByRole('listitem')).toHaveCount(3);
      },
    },
    { name: 'benefits-sponsor', signedIn: true, as: 'omar', path: on(''), project: qlr, ready: benefits() },
    { name: 'benefits-loading', signedIn: true, as: 'hana', path: on(''), project: qlr, before: hold('benefits.list'), ready: (p) => loads(main(p)) },
    { name: 'benefits-error', signedIn: true, as: 'hana', path: on(''), project: qlr, before: fail('benefits.list'), ready: (p, ar) => notLoaded(main(p), ar) },
    { name: 'benefit-b1', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: benefitPage('B1') },
    { name: 'benefit-b1-measure', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: benefitPage('B1', (w) => w.measure.title, (tile) => tile.getByRole('listitem').first()) },
    { name: 'benefit-b1-history', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, ready: benefitPage('B1', (w) => w.history.title, (tile) => tile.getByRole('listitem').first()) },
    {
      name: 'benefit-b3-too-early',
      signedIn: true,
      as: 'hana',
      path: benefit('B3'),
      project: qlr,
      ready: async (p, ar) => {
        await benefitPage('B3')(p, ar);
        await expect(main(p).getByText(like(pluralise(localeOf(ar), words(ar).page.early, 1)))).toBeVisible();
      },
    },
    // Go-live done with no day recorded, as on a project that went live before the progress history (the review of Phase 5,
    // finding 4): the benefit says so and offers a manager to set the day, never a day made up. The project's own line has none either.
    {
      name: 'benefit-no-done-day',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      before: async (p) => {
        type Finishes = { finish: { finished: { on: string | null } | null } | null; live: { on: string | null } | null }[];
        await rewriteAnswer(p, 'status.finishes', (data) =>
          (data as Finishes).map((x) => ({ ...x, live: x.live && { ...x.live, on: null }, finish: x.finish?.finished ? { ...x.finish, finished: { ...x.finish.finished, on: null } } : x.finish })),
        );
        await rewriteAnswer(p, 'benefits.get', (data) => {
          const d = data as { benefit: Record<string, unknown> };
          return {
            ...d,
            benefit: { ...d.benefit, startedOn: null, state: 'not_started', reading: { key: 'not_started' }, start: { kind: 'go_live', undated: true }, measured: [], latest: null, due: [] },
          };
        });
      },
      ready: async (p, ar) => {
        await benefitPage('B1')(p, ar);
        await expect(main(p).getByRole('button', { name: words(ar).page.setDay, exact: true })).toBeVisible();
      },
    },
    { name: 'benefit-b2-realised', signedIn: true, as: 'omar', path: benefit('B2'), project: qlr, ready: benefitPage('B2', (w) => w.verdict.title, (tile, w) => tile.getByText(w.verdict.marked.realised).first()) },
    {
      // Every month of B1 holds a value on 10 March: "Correct a value", then November chosen.
      name: 'benefit-correct',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        const { page, record } = words(ar);
        await benefitPage('B1')(p, ar);
        const panel = await opened(p, page.correct, record.titleCorrect);
        await panel.getByRole('button', { name: new RegExp(`^${record.month}: `) }).click();
        await p.getByRole('menuitemradio', { name: ar ? /نوفمبر/ : /November/ }).click();
        // What it says now, and how the figure is written, are one line under the field.
        await expect(panel.getByText(within(record.now))).toBeVisible();
      },
    },
    {
      name: 'benefit-measure-sheet',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        const { measure } = words(ar);
        await benefitPage('B1')(p, ar);
        const panel = await opened(p, measure.change, measure.form.title);
        await expect(panel.getByRole('textbox', { name: measure.form.unit })).toBeVisible();
      },
    },
    {
      name: 'benefit-stop-measuring',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: qlr,
      ready: async (p, ar) => {
        const { verdict } = words(ar);
        await benefitPage('B1')(p, ar);
        const panel = await opened(p, verdict.stopped, verdict.record.stopped);
        await expect(panel.getByRole('textbox', { name: verdict.why })).toBeVisible();
      },
    },
    { name: 'benefit-loading', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, before: hold('benefits.get'), ready: (p) => loads(main(p)) },
    { name: 'benefit-error', signedIn: true, as: 'hana', path: benefit('B1'), project: qlr, before: fail('benefits.get'), ready: (p, ar) => notLoaded(main(p), ar) },
    {
      name: 'benefit-refused',
      signedIn: true,
      as: 'yousef',
      path: benefit('B1'),
      project: qlr,
      ready: (p, ar) => expect(main(p).getByText(wordsOf(ar).m.common.notFound)).toBeVisible(),
    },
    {
      name: 'benefit-import',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: qlr,
      ready: async (p, ar) => {
        const { import: w } = words(ar);
        await whole(p, w.name);
        await expect(main(p).getByRole('list', { name: w.past, exact: true }).getByRole('listitem').first()).toBeVisible();
      },
    },
    {
      // The same file once more: it holds what is recorded already.
      name: 'benefit-import-preview',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: qlr,
      ready: async (p, ar) => {
        await chosen(p, ar, VALUES_FILE);
        await expect(main(p).getByText(like(pluralise(localeOf(ar), words(ar).import.same, 2)))).toBeVisible();
      },
    },
    {
      name: 'benefits-empty',
      signedIn: true,
      as: 'hana',
      path: on(''),
      project: noBenefits,
      ready: benefits((p, ar) => saidOver(p, headlines.benefits.none({ locale: localeOf(ar), today: '' }))),
    },
    { name: 'today-benefits-due', signedIn: true, as: 'hana', path: '/today', project: due, ready: asksForValue },
    { name: 'sponsor-benefits-due', signedIn: true, as: 'omar', path: async (r) => `/sponsor?project=${await due(r)}`, project: due, ready: asksForValue },
    // The managers read which values are due, and record them.
    { name: 'benefits-due', signedIn: true, as: 'hana', path: on(''), project: due, ready: benefits(aValueIsDue) },
    {
      // March 2027 has ended and holds no value: "Record a value" offers it, and it alone.
      name: 'benefit-record',
      signedIn: true,
      as: 'omar',
      path: benefit('B1'),
      project: due,
      ready: recordOpen,
    },
    // The fixture's import undone: B1's February value withdrawn and kept in its history; B3 with no value since measuring started.
    { name: 'benefit-withdrawn', signedIn: true, as: 'hana', path: benefit('B1'), project: undone, ready: (p, ar) => history(p, ar, like(words(ar).history.withdrawn)) },
    {
      name: 'benefit-no-value',
      signedIn: true,
      as: 'hana',
      path: benefit('B3'),
      project: undone,
      ready: async (p, ar) => {
        await benefitPage('B3')(p, ar);
        await expect(main(p).getByText(like(words(ar).page.waits)).first()).toBeVisible();
      },
    },
    {
      // What the first import would bring: 4 rows read, 2 to keep, B4 no benefit of this project and April 2027 not ended.
      name: 'benefit-import-first',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: undone,
      ready: async (p, ar) => {
        const { import: w } = words(ar);
        await chosen(p, ar, VALUES_FILE);
        await expect(main(p).getByRole('list', { name: w.adds, exact: true }).getByRole('listitem')).toHaveCount(2);
        await expect(main(p).getByRole('list', { name: w.left, exact: true }).getByRole('listitem')).toHaveCount(2);
      },
    },
    {
      // The import applied again; a file that holds other values for two months, which corrects them with one reason.
      name: 'benefit-import-correct',
      signedIn: true,
      as: 'hana',
      path: '/plan/scope/benefits/import',
      project: reimported,
      ready: async (p, ar) => {
        const { import: w } = words(ar);
        const locale = localeOf(ar);
        await chosen(p, ar, REVISED);
        await main(p).getByRole('button', { name: pluralise(locale, w.correct, 2), exact: true }).click();
        await main(p)
          .getByRole('textbox', { name: w.why })
          .fill(ar ? 'صحّح العميل عدد اتصالات يناير، وصحّحت العيادات أعداد الطباعة لشهر فبراير.' : 'Qamar corrected January’s calls, and the clinics corrected February’s print counts.');
        await expect(main(p).getByRole('button', { name: pluralise(locale, w.apply, 2), exact: true })).toBeEnabled();
      },
    },
  ];
}

/** "Record a value" open on the month that has ended without one. */
async function recordOpen(p: Page, ar: boolean) {
  const { page, record } = words(ar);
  await benefitPage('B1')(p, ar);
  const panel = await opened(p, like(page.record), record.title);
  await expect(panel.getByRole('button', { name: new RegExp(`^${record.month}: `) })).toBeVisible();
  await expect(panel.getByRole('textbox', { name: record.value })).toBeVisible();
}

/** QLR archived (by the archive's shots), on a day: on 2 April 2027 B3's March value is due to Hana. */
const archivedOn = (played: typeof due) => async (request: APIRequestContext) => {
  const project = await played(request);
  const p = await trpc<{ archived: unknown }>(request, 'projects.get', { projectId: project }, 'query');
  if (!p.archived) await trpc(request, 'archive.archive', { projectId: project, note: 'CR-2’s signed copy is on its way from Qamar.' }, 'mutation');
  return project;
};
const archivedDue = archivedOn(due);

/** The archived QLR on 3 May 2027: B1's target date of 30 April has passed, and February's 2,350 calls a month is its last value. */
const pastTarget = archivedOn(on('2027-05-03'));
/** The same day with March's and April's values brought in: 1,760 calls a month in April against 1,500, so B1 missed its target. */
const missedTarget = archivedOn(on('2027-05-03', true));

/** Records a verdict once, as Hana does on the benefit's page: a benefit whose newest verdict is already this one is left as it is. */
const verdictOn = async (request: APIRequestContext, project: string, label: 'B1' | 'B2' | 'B3', key: 'realised' | 'not_realised' | 'stopped' | 'measuring', reason: string | null) => {
  const b = (await trpc<Listed>(request, 'benefits.list', { projectId: project }, 'query')).benefits.find((x) => x.label === label)!;
  if (b.verdict?.verdict !== key) await trpc(request, 'benefits.verdict', { id: b.id, verdict: key, reason }, 'mutation');
};
const verdict = (label: 'B1' | 'B2' | 'B3', key: 'not_realised' | 'stopped' | 'measuring', reason: string | null) => async (request: APIRequestContext) => {
  const project = await missedTarget(request);
  await verdictOn(request, project, label, key, reason);
  return project;
};
const notRealised = verdict('B1', 'not_realised', 'Calls fell to 1,760 a month but stayed well above 1,500 by 30 April 2027; Qamar’s clinics still phone patients with results.');
const stopped = async (request: APIRequestContext) => {
  await notRealised(request);
  return verdict('B3', 'stopped', 'The clinics now print only on a patient’s request, so the count no longer shows what the app changed.')(request);
};
const measuredAgain = async (request: APIRequestContext) => {
  await stopped(request);
  return verdict('B2', 'measuring', 'Measured again to record the verdict on its latest values.')(request);
};

/** The Qamar patient portal with its benefits confirmed as step 3b's drafts give them, before its go-live. */
const qppBenefits = async (request: APIRequestContext) => {
  await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  await moveDay(request, '2027-03-10');
  // The registers are drafted from the contract's reading, as journey R1 drafts them.
  await ensureReading(request);
  await confirmFacts(request);
  await startRegisters(request);
  await confirmRegisters(request, ['benefits']);
  return DEMO.project;
};
const qppBenefit = async (request: APIRequestContext) => {
  await qppBenefits(request);
  const list = await trpc<{ benefits: { id: string }[] }>(request, 'benefits.list', { projectId: DEMO.project }, 'query');
  return `/plan/scope/benefits/${list.benefits[0]!.id}`;
};

export function benefitEndShots(): BenefitShot[] {
  const list = '/plan/scope?view=benefits';
  /** That the benefit's verdict says what was marked. */
  const marked = (label: 'B1' | 'B2' | 'B3', as: 'not_realised' | 'stopped') => benefitPage(label, (w) => w.verdict.title, (tile, w) => tile.getByText(w.verdict.marked[as]).first());
  return [
    { name: 'today-archived-benefits-due', signedIn: true, as: 'hana', path: '/today', project: archivedDue, ready: asksForValue },
    { name: 'sponsor-archived-benefits-due', signedIn: true, as: 'omar', path: async (r) => `/sponsor?project=${await archivedDue(r)}`, project: archivedDue, ready: asksForValue },
    // Benefits are measured after a project closes: the archived project's Benefits page still asks for the values due.
    { name: 'benefits-archived', signedIn: true, as: 'hana', path: list, project: archivedDue, ready: benefits(aValueIsDue) },
    { name: 'benefit-record-archived', signedIn: true, as: 'omar', path: benefit('B1'), project: archivedDue, ready: recordOpen },
    // 3 May 2027: B1's target date has passed, and nobody has recorded April. It waits for its value, neither met nor missed.
    { name: 'benefits-waiting', signedIn: true, as: 'hana', path: list, project: pastTarget, ready: benefits((p, ar) => saidOver(p, headlines.benefits.awaited({ locale: localeOf(ar), today: '' }, { n: 1 }))) },
    {
      name: 'benefit-waiting',
      signedIn: true,
      as: 'hana',
      path: benefit('B1'),
      project: pastTarget,
      ready: async (p, ar) => {
        await benefitPage('B1')(p, ar);
        await expect(main(p).getByText(within(words(ar).page.awaited))).toBeVisible();
      },
    },
    // April's value brought in, short of the target: its date is missed, the only red in benefits.
    { name: 'benefits-missed', signedIn: true, as: 'hana', path: list, project: missedTarget, ready: benefits((p, ar) => saidOver(p, headlines.benefits.missed({ locale: localeOf(ar), today: '' }, { n: 1 }))) },
    { name: 'benefit-missed', signedIn: true, as: 'hana', path: benefit('B1'), project: missedTarget, ready: benefitPage('B1') },
    { name: 'benefit-not-realised', signedIn: true, as: 'hana', path: benefit('B1'), project: notRealised, ready: marked('B1', 'not_realised') },
    { name: 'benefit-stopped', signedIn: true, as: 'hana', path: benefit('B3'), project: stopped, ready: marked('B3', 'stopped') },
    { name: 'benefits-closed', signedIn: true, as: 'hana', path: list, project: stopped, ready: benefits() },
    {
      // B2 measured again: met, so "Mark as met" is offered, with the latest value and the target kept beside the verdict.
      name: 'benefit-mark-realised',
      signedIn: true,
      as: 'hana',
      path: benefit('B2'),
      project: measuredAgain,
      ready: async (p, ar) => {
        const { verdict } = words(ar);
        await benefitPage('B2')(p, ar);
        const panel = await opened(p, verdict.realised, verdict.record.realised);
        await expect(panel.getByText(like(verdict.keeps))).toBeVisible();
      },
    },
    {
      name: 'benefits-before-go-live',
      signedIn: true,
      as: 'layla',
      path: list,
      project: qppBenefits,
      ready: benefits((p, ar) => saidOver(p, headlines.benefits.early({ locale: localeOf(ar), today: '' }))),
    },
    {
      name: 'benefit-before-go-live',
      signedIn: true,
      as: 'layla',
      path: qppBenefit,
      project: qppBenefits,
      ready: async (p, ar) => {
        await benefitPage('B1')(p, ar);
        await expect(main(p).getByText(words(ar).history.none)).toBeVisible();
      },
    },
  ];
}

/**
 * QLR live again on 10 March 2027, restored as the closure pack's shots restore it where an earlier shot archived it, its
 * benefits as they stood that day where the shots before recorded verdicts on 3 May (B1 and B3 measured again, B2 realised
 * again), and the closure report, the milestone and closure report on no one milestone, prepared once, as Hana prepares it
 * from Reports' "New report".
 */
const reported = async (request: APIRequestContext) => {
  const project = await qlr(request);
  await restored(request, project, 'Reopened to report on its benefits.');
  for (const label of ['B1', 'B3'] as const) {
    const b = (await trpc<Listed>(request, 'benefits.list', { projectId: project }, 'query')).benefits.find((x) => x.label === label)!;
    if (b.verdict && b.verdict.verdict !== 'measuring') await verdictOn(request, project, label, 'measuring', 'Measured again for the closure report.');
  }
  await verdictOn(request, project, 'B2', 'realised', 'Met its target in December and held in January.');
  const drafts = await trpc<{ reports: { kind: string }[] }>(request, 'reports.list', { projectId: project, view: 'drafts' }, 'query');
  if (!drafts.reports.some((r) => r.kind === 'milestone_closure')) {
    const { id } = await trpc<{ id: string }>(request, 'reports.create', { projectId: project, kind: 'milestone_closure', language: 'en', milestoneTaskId: null }, 'mutation');
    // Deputy's words are drafted a moment after it is prepared; the shots wait for them, as a person reading it would.
    await expect.poll(async () => (await trpc<{ drafting: boolean }>(request, 'reports.get', { projectId: project, id, locale: 'en' }, 'query')).drafting, { timeout: 60_000 }).toBe(false);
  }
  return project;
};
const closureReport = async (request: APIRequestContext) => {
  const project = await ensureKnowledge(request);
  const drafts = await trpc<{ reports: { id: string; kind: string }[] }>(request, 'reports.list', { projectId: project, view: 'drafts' }, 'query');
  return `/report/reports/${drafts.reports.find((r) => r.kind === 'milestone_closure')!.id}`;
};

export function benefitReportShots(): BenefitShot[] {
  return [
    {
      // Gate 22: the closure report's benefits block, each benefit with its latest value and state in the Benefits page's words.
      name: 'closure-report-benefits',
      signedIn: true,
      as: 'hana',
      path: closureReport,
      project: reported,
      ready: async (p) => {
        // The report keeps the language it is written in, whatever the page is read in.
        const heading = p.getByRole('article').getByRole('heading', { name: /^(Benefits|المنافع)$/ });
        await expect(heading).toBeVisible();
        await toTop(heading);
      },
    },
  ];
}
