import { ar, asHeading, budgetPageWords, commitmentPageWords, contractPageWords, contractPaperWords, dayWords, decisionPageWords, documentsPageWords, en, factsPageWords, frameWords, interpolate, isolate, kickoffPageWords, outgoingPageWords, paperWords, partsWords, planHomeWords, planPageWords, questionWords, reviewPageWords, riskPageWords, runWords, scheduleWords, sponsorDayWords, taskPanelWords, tasksWords, waitWords, whatIfPageWords } from '@almodeer/i18n';
import { expect, test, type Locator, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { asked, option } from './decision-pages';
import {
  CHANGE_QUOTE,
  CONTRACT_ISSUES,
  DEMO,
  DESIGN_ACCEPTED,
  USERS,
  confirmFacts,
  confirmRegisters,
  darkTile,
  decidedIssue,
  ensureReading,
  drawn,
  expectAccessible as check,
  expectPage,
  heading,
  leads,
  openIssueEntry,
  openSlip,
  plansPages,
  prepareContractWork,
  prepareKickoff,
  preparePlanSet,
  presetLook,
  signInAs,
  signatureRequest,
  startRegisters,
  trpc,
  viewOf,
} from './helpers';
import { exactly, show, shownBy } from './plan-pages';

/** Waits until nothing around an element is still fading in, so contrast is measured on the colours people see. */
async function settled(target: Locator) {
  await expect
    .poll(() =>
      target.evaluate((el) => {
        let opacity = 1;
        for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
        return opacity;
      }),
    )
    .toBe(1);
}

/** Automated accessibility checks (WCAG 2.2 AA rules in axe) on every screen, in both languages and appearances. */
/** Scope and quality's own heading is how its deliverables stand, which the journeys before these move. */
const DELIVERED = { en: /acceptance criteria$|^\w+ deliverables? /i, ar: /معايير قبول$|مُخرَج/ };
/** `page` is the name of a page that is headed by its large thing, which changes with the project. */
const SCREENS: ({ path: string } & ({ title: { en: string | RegExp; ar: string | RegExp }; page?: undefined } | { page: { en: string; ar: string }; title?: undefined }))[] = [
  // Each space's own page, headed by what it has to say (docs/spaces-and-registers.md section 3.2).
  { path: '/plan', page: { en: 'Plan', ar: 'الخطة' } },
  { path: '/run', page: { en: 'Run', ar: 'التنفيذ' } },
  { path: '/plan/schedule', title: { en: 'Schedule', ar: 'الجدول الزمني' } },
  { path: '/run/tasks?view=mine', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/run/tasks?view=list', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/run/tasks?view=board', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/run/tasks?view=workload', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/today', page: { en: 'Today', ar: 'اليوم' } },
  { path: '/today/brief/call', page: { en: 'Brief for the call', ar: 'إحاطة المكالمة' } },
  { path: '/report/stages', page: { en: 'Stages', ar: 'المراحل' } },
  { path: '/run/commitments', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/run/commitments?view=list', title: { en: 'All commitments', ar: 'كل الالتزامات' } },
  { path: '/plan/contract?view=dates', page: { en: 'Contract', ar: 'العقد' } },
  { path: '/plan/team', page: { en: 'People', ar: 'الأشخاص' } },
  // The register pages and their views (docs/spaces-and-registers.md section 3.3).
  { path: '/plan/team?view=responsibilities', page: { en: 'People', ar: 'الأشخاص' } },
  { path: '/plan/team/table', title: { en: 'Responsibilities', ar: 'المسؤوليات' } },
  { path: '/plan/scope', title: DELIVERED },
  { path: '/plan/scope?view=benefits', title: { en: /^(Benefits are measured after go-\u2060?live|No benefits yet)$/, ar: /^(تُقاس المنافع بعد التشغيل|لا منافع بعد)$/ } },
  { path: '/plan/stakeholders', page: { en: 'Stakeholders', ar: 'أصحاب المصلحة' } },
  { path: '/plan/stakeholders/table', title: { en: 'Stakeholders', ar: 'أصحاب المصلحة' } },
  { path: '/plan/stakeholders/table?view=messages', title: { en: 'Communication plan', ar: 'خطة التواصل' } },
  // The lessons stand beside the decisions, in one page, at an address of their own: the window is named by what it shows, so that the two are told apart.
  { path: '/run/lessons', page: { en: 'Lessons', ar: 'الدروس' } },
  { path: '/run/lessons?view=from-others', page: { en: 'Lessons', ar: 'الدروس' } },
  { path: '/run/lessons/table', title: { en: 'Decisions', ar: 'القرارات' } },
  { path: '/run/decisions/table', title: { en: 'Decisions', ar: 'القرارات' } },
  { path: '/plan/documents', page: { en: 'Documents', ar: 'المستندات' } },
  { path: '/plan/documents?view=reading', page: { en: 'Documents', ar: 'المستندات' } },
  { path: '/plan/documents?view=outgoing', page: { en: 'Documents', ar: 'المستندات' } },
  { path: '/plan/documents?view=sent', page: { en: 'Documents', ar: 'المستندات' } },
  { path: '/plan/documents/review', page: { en: 'Facts', ar: factsPageWords('ar').name } },
  { path: '/plan/documents/review?tab=issues', page: { en: 'Contract', ar: 'العقد' } },
  { path: '/plan/documents/review?tab=questions', page: { en: 'Contract', ar: 'العقد' } },
  { path: '/plan/plans', page: { en: 'Charter and plans', ar: 'الميثاق والخطط' } },
  { path: '/plan/plans/charter', page: { en: 'Charter', ar: 'ميثاق المشروع' } },
  { path: '/plan/plans/scope', page: { en: 'Scope statement', ar: 'بيان النطاق' } },
  { path: '/plan/plans/responsibilities', page: { en: 'Responsibility matrix', ar: 'مصفوفة المسؤوليات' } },
  { path: '/plan/plans/risks', page: { en: 'Risk register', ar: 'سجل المخاطر' } },
  { path: '/plan/plans/stakeholders', page: { en: 'Stakeholder register', ar: 'سجل أصحاب المصلحة' } },
  { path: '/plan/plans/kickoff', page: { en: 'Kick-off', ar: kickoffPageWords('ar').name } },
  { path: '/settings', title: { en: 'Settings', ar: 'الإعدادات' } },
  { path: '/settings/project', title: { en: 'Settings', ar: 'الإعدادات' } },
];

const SDD = 'Write the solution design document';
/** Someone with no account yet, invited to the demo project, who opens the invitation link. */
const INVITEE = 'invited.reader@example.test';
let passage: { id: string; text: string };
let invitationId = '';
/** A commitment no journey completes: the design document is marked done in the contract's journeys, and done work leaves the open list. */
const UX = 'UX design and clickable prototype';
/** A milestone no journey delivers, so its sheet offers to record the delivery in every run. */
const GO_LIVE = 'Go-live';
let briefId = '';
/**
 * The contract's dates and money (gate 3a): the solution design accepted and its payment request sent,
 * with the reading's two issues about the release dates and the reporting rhythms open. The
 * signature's payment request is put in the state each check needs before the app opens. The client's
 * wait for an answer exists only until they answer, so its screens are checked in the contract's
 * journeys (living.spec.ts, J2), in each language and appearance, while it lasts.
 */
let work: Awaited<ReturnType<typeof prepareContractWork>>;
const REPORT = 'Send the Client a written progress report';
const RELEASE = 'Release for user acceptance testing';
const REVIEW_DUTY = 'Review each deliverable and accept it or list its defects in writing';
/** Clause 5.3's rule is stopped before the checks, so the group not sorted yet has a row to open. */
const TEST_DATA = 'Provide anonymised test data for user acceptance testing';
/** Every word of the gate 3a checks comes from the app's own messages; facts and titles from the contract stay as written. */
const MESSAGES = { en, ar } as const;

// The review screens need Deputy's reading, and the plan screens a drafted plan set with an approved
// charter, a second opinion on the scope and the kickoff drafts (hand-written answers, fixtures/).
// The brief's difficult topic is hand-written too.
test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, '/');
  await ensureReading(page.request);
  // The journeys before these approve every plan; the scope gets a new draft, so its second opinion has points to fix.
  type Plan = { documentId: string; versions: { status: string }[] };
  const scope = await trpc<Plan>(page.request, 'plans.get', { projectId: DEMO.project, kind: 'scope' }, 'query');
  if (scope.versions.length > 0 && !scope.versions.some((v) => v.status === 'draft')) {
    await trpc(page.request, 'plans.newVersion', { documentId: scope.documentId }, 'mutation');
  }
  // The registers started, and the four plans drawn from them have confirmed rows (journey R1 does this in the journeys).
  await confirmFacts(page.request);
  await startRegisters(page.request);
  await confirmRegisters(page.request, ['risks', 'stakeholders', 'matrix', 'communication']);
  await preparePlanSet(page.request, { approve: ['charter'], challenge: ['scope'] });
  await prepareKickoff(page.request);
  const { parties } = await trpc<{ parties: { id: string; kind: string }[] }>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const client = parties.find((p) => p.kind === 'client')!;
  briefId = (await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'client', partyId: client.id, meetsOn: '2027-03-15', language: 'en' }, 'mutation')).id;
  type Topic = { by: string; state?: string } | null;
  await expect.poll(async () => (await trpc<{ topic: Topic }>(page.request, 'briefs.get', { briefId }, 'query')).topic?.state, { timeout: 60_000, intervals: [500] }).not.toBe('working');
  // A passage of the contract that Deputy cites, which the reader opens marked; and an invitation
  // (kept from an earlier start of this block, as one address can be invited only once).
  const contract = await trpc<{ passages: { id: string; clauseRef: string | null; text: string }[] }>(page.request, 'projects.document', { documentId: DEMO.contract }, 'query');
  passage = contract.passages.filter((p) => p.clauseRef)[3]!;
  const open = await trpc<{ id: string; email: string }[]>(page.request, 'invitations.list', { projectId: DEMO.project }, 'query');
  invitationId =
    open.find((i) => i.email === INVITEE)?.id ??
    (await trpc<{ id: string }>(page.request, 'invitations.create', { email: INVITEE, orgRole: 'member', projectId: DEMO.project, projectRole: 'team' }, 'mutation')).id;
  work = await prepareContractWork(page.request);
  type Row = { label: string; rule: { id: string } | null };
  const dates = await trpc<{ groups: Record<string, Row[]>; versions: Record<string, number> }>(page.request, 'dates.view', { projectId: DEMO.project }, 'query');
  const testData = Object.values(dates.groups)
    .flat()
    .find((r) => r.rule && r.label === TEST_DATA);
  if (testData) await trpc(page.request, 'dates.stop', { id: testData.rule!.id, version: dates.versions[testData.rule!.id] }, 'mutation');
  await ctx.close();
});

for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test.describe(`${locale}, ${appearance}`, () => {
      test.beforeEach(async ({ page }) => presetLook(page, locale, appearance));
      const m = MESSAGES[locale];
      const schedule = scheduleWords(locale, '2027-03-10');
      const words = taskPanelWords(locale, '2027-03-10');
      const tasks = tasksWords(locale, '2027-03-10');

      test('sign-in', async ({ page }) => {
        await page.goto('/sign-in');
        await expect(page.getByRole('img').first()).toBeVisible();
        await check(page);
      });

      for (const s of SCREENS) {
        test(s.path, async ({ page }) => {
          await signInAs(page, USERS.layla.email, s.path);
          if (s.page) await expectPage(page, s.page[locale]);
          else await expect(heading(page, s.title[locale])).toBeVisible();
          await check(page);
        });
      }

      // The list of risks, issues and what is relied on has an entry open beside it, whose words are the page's first
      // heading, so the page's name is the second. The full table and the map are pages of their own.
      for (const [path, level] of [['/plan/risks', 2], ['/plan/risks?show=risks', 2], ['/plan/risks?view=raid&filter=issues', 2], ['/plan/risks?view=raid&filter=dependencies', 2], ['/plan/risks/table', 1], ['/plan/risks/table?as=map', 1]] as const) {
        test(path, async ({ page }) => {
          await signInAs(page, USERS.layla.email, path);
          await expect(page.getByRole('heading', { level, name: MESSAGES[locale].registerPages.pages.risks, exact: true })).toBeVisible();
          await check(page);
        });
      }

      // Step 3b's drafting and gap checks (docs/spaces-and-registers.md sections 7 and 8): Plan's own page
      // with the checks and the drafts that wait, each opened over it, a check being dismissed with its reason, and
      // project memory's results in the palette.
      test('Plan’s home with its gap checks and drafts, a check being dismissed, and memory in the palette', async ({ page }) => {
        const m = MESSAGES[locale];
        await signInAs(page, USERS.layla.email, '/plan');
        await expectPage(page, m.nav.spaces.plan);
        const waits = Object.values(planHomeWords(locale, '2027-03-10').rests.gaps).map((words) => words.replace('{count}', '\\d+'));
        const gaps = page.getByRole('main').getByRole('button', { name: new RegExp(`^(${waits.join('|')})$`) });
        await expect(gaps).toBeVisible();
        await check(page);
        await gaps.click();
        const sheet = page.getByRole('dialog', { name: m.gapChecks.title });
        await settled(sheet);
        await check(page);
        const dismissing = [m.gapChecks.dismissFor, m.gapChecks.dismissAllFor].map((w) => w.replace('{line}', '')).join('|');
        await sheet.getByRole('button', { name: new RegExp(`^(${dismissing})`) }).first().click();
        await settled(sheet.getByRole('textbox', { name: m.gapChecks.reason }));
        await check(page);
        await page.keyboard.press('Escape');
        await expect(sheet).toHaveCount(0);
        await page.goto('/plan?focus=drafts-to-confirm');
        const drafts = page.getByRole('dialog', { name: m.drafting.waitingTitle });
        await settled(drafts);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(drafts).toHaveCount(0);
        await page.keyboard.press('Control+k');
        await page.getByRole('combobox').fill('Annex');
        await expect(page.getByRole('option', { name: /Scope disputes because Annex A is missing/ })).toBeVisible();
        await settled(page.getByRole('listbox'));
        await check(page);
      });

      test('a meeting brief', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/today/brief/${briefId}`);
        await expectPage(page, locale === 'en' ? 'Meeting with Qamar Health Cluster' : 'اجتماع مع Qamar Health Cluster');
        await check(page);
        // Deleting it is asked once more where the button stands.
        await page.getByRole('button', { name: m.callDay.meeting.delete, exact: true }).click();
        await check(page);
        // The half that may lie on the table.
        await page.goto(`/today/brief/${briefId}?half=table`);
        await expect(page.getByRole('button', { name: m.callDay.print, exact: true })).toBeVisible();
        await check(page);
      });

      test('the two lists of Commitments: what waits for a piece, whose lists they are, a date given to whoever waits, and the message that asks for one', async ({ page }) => {
        const w = waitWords(locale, '2027-03-10');
        await signInAs(page, USERS.layla.email, '/run/commitments');
        const main = page.getByRole('main');
        await expect(leads(page, w.waitsFor.me)).toBeVisible();
        const behind = darkTile(page).locator('[aria-expanded="false"]');
        await behind.click();
        await expect(darkTile(page).getByRole('list').getByRole('button').first()).toBeVisible();
        await check(page);
        await main.getByRole('button', { name: new RegExp(`^${w.whose}`) }).click();
        await expect(page.getByRole('menu', { name: w.whose })).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        // The day that is given says who will read it before it is saved.
        // Dana has no account: her button opens a message to her.
        const give = w.give(['Tariq', 'Sami', 'Yousef'].map((name) => ({ name, ours: true })), []);
        for (const name of [new RegExp(`^${give}`), /Dana/]) {
          await main.getByRole('button', { name }).first().click();
          await settled(page.getByRole('dialog'));
          await check(page);
          await page.keyboard.press('Escape');
          await expect(page.getByRole('dialog')).toHaveCount(0);
        }
      });

      test('a commitment in the task panel', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/run/commitments?view=list');
        await page.getByRole('button', { name: new RegExp(UX) }).first().click();
        await expect(page.getByRole('dialog', { name: UX })).toBeVisible();
        await check(page);
      });

      // What helps people find work (UX-17, UX-18, UX-34, UX-45). Names are matched loosely because in
      // Arabic a Latin name is wrapped in direction marks.
      test('search’s results, the shortcuts sheet, a person’s sheet, a party’s page and the filter menu', async ({ page }) => {
        const en = locale === 'en';
        await signInAs(page, USERS.layla.email, '/plan/team');
        await expectPage(page, en ? 'People' : 'الأشخاص');
        await page.keyboard.press('Control+k');
        await page.getByRole('combobox').fill('design');
        await expect(page.getByRole('option').first()).toBeVisible();
        await settled(page.getByRole('listbox'));
        await check(page);
        await page.keyboard.press('Escape');
        // "?" opens nothing over another panel, and search is one until it has gone.
        await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);

        await page.keyboard.press('?');
        const shortcuts = page.getByRole('dialog', { name: en ? 'Keyboard shortcuts' : 'اختصارات لوحة المفاتيح' });
        await expect(shortcuts).toBeVisible();
        await settled(shortcuts);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(shortcuts).toHaveCount(0);

        await page.getByRole('main').getByRole('list', { name: 'Sarab Systems' }).getByRole('listitem').getByRole('button', { name: new RegExp(`^[\\u2068\\u2069]*${USERS.yousef.name}[\\u2068\\u2069]*$`) }).click();
        const person = page.getByRole('dialog', { name: new RegExp(USERS.yousef.name) });
        await expect(person).toBeVisible();
        await settled(person);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(person).toHaveCount(0);

        await page.getByRole('main').getByRole('link', { name: /Qamar Health Cluster/ }).click();
        await expect(page).toHaveTitle(/^\W*Qamar Health Cluster/);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await check(page);
        await page.getByRole('button', { name: partsWords(locale).asList }).click();
        const owed = page.getByRole('dialog', { name: /Qamar Health Cluster/ });
        await expect(owed).toBeVisible();
        await settled(owed);
        await check(page);

        await page.goto('/run/tasks?view=list');
        await page.getByRole('main').getByRole('button', { name: new RegExp(`^${tasks.filter}`) }).click();
        const panel = page.getByRole('dialog', { name: tasks.narrow.title });
        await expect(panel).toBeVisible();
        await settled(panel);
        await check(page);
      });

      test('the plan’s menus and a readiness item’s menu, open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan/schedule');
        await expect(heading(page, locale === 'en' ? 'Schedule' : 'الجدول الزمني')).toBeVisible();
        const main = page.getByRole('main');
        for (const [button, name] of [[schedule.show, schedule.show], [new RegExp(`^${schedule.zoomSaid}: `), schedule.zoomSaid], [schedule.more, schedule.more]] as const) {
          await main.getByRole('button', { name: button, exact: true }).click();
          const menu = page.getByRole('menu', { name, exact: true });
          await expect(menu).toBeVisible();
          // Measured once the menu has faded in.
          await settled(menu);
          await check(page);
          await page.keyboard.press('Escape');
          await expect(menu).toHaveCount(0);
        }
        // The days as they would be from today, with the bar that offers the move, and the same plan as a table.
        await main.getByRole('button', { name: schedule.reading.today, exact: true }).click();
        await expect(page.getByRole('region', { name: schedule.name, exact: true })).toBeVisible();
        await check(page);
        await main.getByRole('button', { name: schedule.table, exact: true }).click();
        await expect(page.getByRole('table', { name: schedule.tableName })).toBeVisible();
        await check(page);
        // Chosen tasks, with the bar of what can be done to them.
        await page.getByRole('checkbox', { name: new RegExp(SDD) }).first().click();
        await expect(page.getByRole('toolbar', { name: schedule.bulk.label })).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        await page.goto('/report/stages');
        // What a manager says of a check: one of the two answers, which asks for the words that go with it.
        const { mark, shows } = MESSAGES[locale].stagesView;
        await page.getByRole('link', { name: new RegExp(`^${MESSAGES[locale].stages.monitoring}`) }).click();
        await page.getByRole('button', { name: new RegExp(`^${mark}`) }).first().click();
        await expect(page.getByRole('textbox', { name: shows })).toBeFocused();
        await check(page);
      });

      test('the plan’s export sheet, and what an import found', async ({ page }) => {
        const en = locale === 'en';
        await signInAs(page, USERS.layla.email, '/plan/schedule');
        await expect(heading(page, en ? 'Schedule' : 'الجدول الزمني')).toBeVisible();
        const more = page.getByRole('main').getByRole('button', { name: schedule.more, exact: true });
        await more.click();
        await page.getByRole('menuitem', { name: schedule.export, exact: true }).click();
        const exportSheet = page.getByRole('dialog', { name: en ? 'Export the Schedule' : 'تصدير الجدول الزمني' });
        await exportSheet.getByRole('button', { name: en ? 'Choose dates' : 'تواريخ أختارها', exact: true }).click();
        await expect(exportSheet.getByRole('textbox').first()).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        await expect(exportSheet).toHaveCount(0);

        await more.click();
        await page.getByRole('menuitem', { name: en ? 'Import from Microsoft Project or Excel' : 'استيراد من Microsoft Project أو Excel' }).click();
        const importSheet = page.getByRole('dialog', { name: en ? 'Import from Microsoft Project or Excel' : 'الاستيراد من Microsoft Project أو Excel' });
        const chooser = page.waitForEvent('filechooser');
        await importSheet.getByRole('button', { name: en ? 'Choose a file' : 'اختيار ملف' }).click();
        await (await chooser).setFiles(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../server/test/fixtures/import/bid-schedule.xml'));
        await expect(importSheet.getByTestId('import-preview')).toBeVisible();
        await check(page);
      });

      test('Deputy’s panel with its work, a point of the second opinion being answered, and the sponsor’s home', async ({ page }) => {
        const en = locale === 'en';
        await signInAs(page, USERS.layla.email, '/plan/plans/scope');
        await expect(heading(page, en ? 'Scope statement' : 'بيان النطاق')).toBeVisible();
        await page.getByRole('button', { name: en ? /^Deputy’s work/ : /^عمل النائب/ }).click();
        const work = page.getByRole('list', { name: frameWords(locale).deputy.forYou });
        await expect(work.getByRole('listitem').first()).toBeVisible();
        await settled(work);
        await check(page);
        await page.getByRole('button', { name: frameWords(locale).deputy.how }).click();
        const about = page.getByRole('dialog', { name: m.about.title });
        await expect(about).toBeVisible();
        await settled(about);
        await check(page);
        // It took the place of Deputy's panel, and leads back to it.
        await about.getByRole('button', { name: m.deputy.title, exact: true }).click();
        await expect(about).toHaveCount(0);
        await page.getByRole('button', { name: en ? 'Close Deputy' : 'إغلاق النائب' }).click();
        // The journeys before these filled every gap Almodeer's checks find, so the point to answer is Deputy's: beside its
        // words in the plan, and then with the reason asked for that keeps it as it is.
        const point = planPageWords(locale).point;
        const notes = page.getByRole('main').getByRole('note');
        await expect(notes.getByRole('button', { name: point.no, exact: true }).first()).toBeVisible();
        await check(page);
        await notes.getByRole('button', { name: point.no, exact: true }).first().click();
        await expect(page.getByRole('main').getByRole('textbox', { name: point.refuse.label })).toBeVisible();
        await check(page);

        // The sponsor's Today is their own home (docs/reports-and-sponsor.md section 3).
        await signInAs(page, USERS.omar.email, '/today');
        await expect(page).toHaveURL(/\/sponsor$/);
        await expectPage(page, m.nav.spaces.today);
        await settled(page.getByRole('main'));
        await check(page);
      });

      test('a team member’s check-ins', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/run/tasks?view=mine');
        // The piece in hand is asked for a day, on the ruler.
        const land = page.getByRole('main').getByRole('group', { name: tasks.mine.day });
        await expect(land).toBeVisible();
        await check(page);
        // Opened up: the reason beside the day, then a later commitment in its panel, where its owner says how sure they are of
        // it and how much of it is done, with everything that is folded unfolded.
        await page.getByRole('main').getByRole('button', { name: tasks.mine.why, exact: true }).click();
        await expect(page.getByRole('main').getByRole('textbox').first()).toBeVisible();
        await check(page);
        await page.locator('#mine-later').getByRole('button').first().click();
        const panel = page.getByRole('dialog');
        await expect(panel.getByRole('group', { name: words.question.label })).toBeVisible();
        // One at a time, since each that opens is no longer among those still folded.
        const folded = panel.locator('h3 [aria-expanded="false"]');
        for (let left = await folded.count(); left; left -= 1) {
          await folded.first().click();
          await expect(folded).toHaveCount(left - 1);
        }
        await settled(panel);
        await check(page);
      });

      test('the document reader, at a cited passage and with a search', async ({ page }) => {
        const w = contractPaperWords(locale);
        await signInAs(page, USERS.layla.email, `/plan/documents/${DEMO.contract}?passage=${passage.id}`);
        await expect(page.getByRole('heading', { level: 1, name: /Services agreement/ })).toBeVisible();
        await expect(page.getByRole('main').getByText(passage.text.slice(0, 60)).first()).toBeInViewport();
        await check(page);
        await page.getByRole('searchbox', { name: w.find.contract }).fill('acceptance');
        const { of } = paperWords(locale).find;
        await expect(page.getByText(new RegExp(`^${interpolate(of, { at: '1', count: '\\d+' }).replaceAll(' ', '\\s')}$`))).toBeVisible();
        await check(page);
        // Its clauses stand beside it where there is room, and open from a button where there isn't.
        await page.getByRole('searchbox', { name: w.find.contract }).fill('');
        await expect(page.getByRole('navigation', { name: w.clauses.label }).getByRole('button').first()).toBeVisible();
        await page.setViewportSize({ width: 820, height: 1180 });
        await page.getByRole('button', { name: /^\d+\s(clauses|بند)/ }).click();
        await settled(page.getByRole('menu', { name: w.clauses.label }));
        await check(page);
      });

      test('an invitation, from its link and as the only thing waiting', async ({ page }) => {
        const title = locale === 'en' ? /^You’re invited\s+to a project$/ : /^وصلتك دعوة\s+إلى مشروع$/;
        const accept = page.getByRole('button', { name: locale === 'en' ? 'Join the project' : 'الانضمام إلى المشروع' });
        await signInAs(page, INVITEE, `/invite/${invitationId}`);
        await expect(heading(page, title)).toBeVisible();
        await expect(accept).toBeVisible();
        await check(page);
        // Someone with no organisation yet lands on their invitations, with the language and sign-out beside them.
        await page.goto('/');
        await expect(heading(page, title)).toBeVisible();
        await expect(page.getByRole('button', { name: locale === 'en' ? 'Sign out' : 'تسجيل الخروج' })).toBeVisible();
        await expect(accept).toBeVisible();
        await check(page);
      });

      const out = outgoingPageWords(locale);
      const paper = documentsPageWords(locale);
      const w = contractPageWords(locale);
      /** Opens a task's sheet from the Schedule, by the open button in its row. */
      const openTask = async (page: Page, task: string) => {
        await signInAs(page, USERS.layla.email, '/plan/schedule');
        const name = exactly(task);
        await page.getByRole('list', { name: schedule.timeline }).getByRole('button', { name: new RegExp(`^${name}\\. `) }).click();
        const panel = page.getByRole('dialog', { name: new RegExp(`^${name}$`) });
        await expect(panel.getByRole('list', { name: words.path.label })).toBeVisible();
        return panel;
      };
      /** Opens a payment request as the project manager, once it is in the state the check needs. */
      const openSignatureRequest = async (page: Page, state: 'draft' | 'approved') => {
        await signInAs(page, USERS.layla.email, null);
        await page.goto(`/plan/documents/outgoing/${await signatureRequest(page.request, state)}`);
        await expect(heading(page, new RegExp(`^${interpolate(m.outgoingDoc.paymentRequest, { number: '\\d+' })}$`))).toBeVisible();
        await expect(page.getByRole('list', { name: out.steps.label })).toBeVisible();
      };

      /** The contract's dates as a list beside its page. */
      const datesList = async (page: Page) => {
        await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
        await expectPage(page, m.nav.contract);
        await page.getByRole('button', { name: showList }).first().click();
        const list = page.getByRole('dialog', { name: w.list.title });
        await expect(list.getByRole('listitem').first()).toBeVisible();
        await settled(list);
        return list;
      };
      const showList = locale === 'en' ? 'Show as a list' : 'عرضها كقائمة';
      /** One date's own panel, from the list. */
      const openDate = async (page: Page, label: string) => {
        await (await datesList(page)).getByRole('listitem').filter({ hasText: drawn(label) }).getByRole('button').first().click();
        const panel = page.getByRole('dialog', { name: label, exact: true });
        await expect(panel.getByRole('button').first()).toBeVisible();
        await settled(panel);
        return panel;
      };
      /** A promise with no date yet: its row, which opens what would date it. */
      const openPromise = async (page: Page, label: string) => {
        await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
        await page.getByRole('main').getByRole('button', { name: new RegExp(`^${label}`) }).first().click();
        const panel = page.getByRole('dialog', { name: label, exact: true });
        await expect(panel.getByRole('button', { name: m.dates.setRule, exact: true })).toBeVisible();
        await settled(panel);
        return panel;
      };

      test('the contract while two of its points are open, with the letter that asks the client', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
        const { name } = questionWords(locale);
        const twice = page.getByRole('group', { name: name.date }).first();
        for (const clause of [/4\.3/, /B\.2/]) await expect(twice.getByRole('button', { name: clause }).first()).toBeVisible();
        await expect(page.getByRole('group', { name: name.rhythm }).first()).toBeVisible();
        await check(page);
      });

      test('the contract’s dates as a list, while its release has two', async ({ page }) => {
        const list = await datesList(page);
        await expect(list.getByRole('listitem').filter({ hasText: RELEASE }).first()).toContainText(locale === 'en' ? '15 or 22 Jun' : '15 أو 22 يونيو');
        await check(page);
      });

      test('the contract dates with a rule open', async ({ page }) => {
        await (await openDate(page, REPORT)).getByRole('button', { name: m.dates.changeRule }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.dates.rule.editTitle, { label: REPORT }) });
        await expect(sheet.getByRole('textbox', { name: m.dates.rule.firstOn })).toHaveValue(/\S/);
        await settled(sheet);
        await check(page);
      });

      test('a review rule, with the acceptance criteria to choose from when the client stays silent', async ({ page }) => {
        await (await openDate(page, REVIEW_DUTY)).getByRole('button', { name: m.dates.changeRule }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.dates.rule.editTitle, { label: REVIEW_DUTY }) });
        await expect(sheet.getByRole('button', { name: m.dates.rule.silenceOptions.deemed_accepted, pressed: true })).toBeVisible();
        const clause = sheet.getByRole('button', { name: new RegExp(`^${m.dates.rule.silenceClause}`) });
        await expect(clause).toBeVisible();
        await check(page);
        await clause.click();
        await expect(page.getByRole('menuitemradio', { checked: true })).toHaveCount(1);
        await settled(page.getByRole('menu'));
        await check(page);
      });

      test('a promise with no date yet, and a new rule counting from a plan task', async ({ page }) => {
        const promise = await openPromise(page, TEST_DATA);
        await check(page);
        await promise.getByRole('button', { name: m.dates.setRule, exact: true }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.dates.rule.newTitle, { label: TEST_DATA }) });
        await expect(sheet.getByRole('textbox', { name: m.dates.rule.label })).toHaveValue(/\S/);
        await sheet.getByRole('button', { name: m.dates.rule.anchorKinds.task_start }).click();
        await sheet.getByRole('button', { name: new RegExp(`^${m.dates.rule.anchorTask}`) }).click();
        await expect(page.getByRole('menuitemradio').first()).toBeVisible();
        await settled(page.getByRole('menu'));
        await check(page);
      });

      test('keeping a promise off the calendar', async ({ page }) => {
        const promise = await openPromise(page, TEST_DATA);
        await promise.getByRole('button', { name: w.day.keepOff, exact: true }).click();
        await expect(promise.getByRole('textbox', { name: w.day.reason })).toBeVisible();
        await check(page);
      });

      test('stopping a rule', async ({ page }) => {
        const panel = await openDate(page, REPORT);
        await panel.getByRole('button', { name: m.dates.stopRule }).click();
        await expect(panel.getByText(w.day.stopHint)).toBeVisible();
        await check(page);
      });

      test('a date of the contract, to be marked done', async ({ page }) => {
        const panel = await openDate(page, REPORT);
        await expect(panel.getByRole('button', { name: m.dates.markDone, exact: true })).toBeVisible();
        await expect(panel.getByRole('textbox', { name: m.dates.markNote })).toBeVisible();
        await check(page);
      });

      test('preparing the payment request for an event', async ({ page }) => {
        // Opened and checked, never prepared: Go-live has not happened, and the day it happened is the manager's to enter.
        const list = await datesList(page);
        await list.getByRole('list', { name: w.list.fee }).getByRole('listitem').filter({ hasText: drawn(GO_LIVE) }).getByRole('button').first().click();
        const share = page.getByRole('dialog', { name: GO_LIVE, exact: true });
        await settled(share);
        await check(page);
        await share.getByRole('button', { name: w.day.prepare }).click();
        // The milestone's name keeps its own direction inside the title, in both languages.
        const sheet = page.getByRole('dialog', { name: interpolate(m.payment.prepareTitle, { label: isolate(GO_LIVE) }) });
        await expect(sheet).toBeVisible();
        await settled(sheet);
        await check(page);
      });

      test('what payment requests rest on, with every candidate', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
        await expect(page.getByRole('heading', { level: 2, name: w.before.titleOnce })).toBeVisible();
        // The project manager's choices, every candidate with its quote.
        await page.getByRole('button', { name: w.before.changeOne, exact: true }).click();
        const about = page.getByRole('dialog', { name: w.before.titleOnce });
        await expect(about.getByRole('radio').first()).toBeVisible();
        await settled(about);
        await check(page);
      });

      test('the clause picker', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
        await page.getByRole('button', { name: w.undated.fromClause }).click();
        const picker = page.getByRole('dialog', { name: m.dates.clause.title });
        await expect(picker.getByRole('listitem').first()).toBeVisible();
        await settled(picker);
        await check(page);
      });

      test('a rule from a clause, with the sentence chosen', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan/contract?view=dates');
        await page.getByRole('button', { name: w.undated.fromClause }).click();
        const picker = page.getByRole('dialog', { name: m.dates.clause.title });
        await picker.getByRole('searchbox', { name: m.dates.clause.filter }).fill('10.1');
        await picker.getByRole('button', { name: interpolate(m.dates.source.clause, { clause: '10.1' }), exact: true }).click();
        await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
        await check(page);
        await picker.getByRole('button', { name: m.dates.clause.useSentence }).click();
        await expect(picker.getByRole('textbox', { name: m.dates.rule.label })).toBeVisible();
        await expect(picker.getByText(CHANGE_QUOTE)).toBeVisible();
        await check(page);
      });

      test('Today with the contract’s dates coming up', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/today');
        await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: REPORT })).toBeVisible();
        await check(page);
      });

      test('recording a delivery in the task panel', async ({ page }) => {
        const panel = await openTask(page, GO_LIVE);
        // Late work is asked for first, so the delivery may stand beside it or be the one thing to do; it is recorded under the panel's own name for it.
        await panel.getByRole('button', { name: words.more.deliver, exact: true }).click();
        await expect(page.getByRole('dialog').getByRole('radio').first()).toBeVisible();
        await check(page);
      });

      test('a delivery and its acceptance in the task panel', async ({ page }) => {
        const panel = await openTask(page, DESIGN_ACCEPTED);
        await expect(panel.getByRole('list', { name: words.path.label }).getByRole('listitem').filter({ hasText: words.path.accepted })).toContainText(/\d/);
        await check(page);
      });

      test('a payment request, draft', async ({ page }) => {
        await openSignatureRequest(page, 'draft');
        await check(page);
      });

      test('a draft payment request, with a note, its name and Cancel open', async ({ page }) => {
        await openSignatureRequest(page, 'draft');
        await page.getByRole('button', { name: new RegExp(`^(${out.note.add}|${out.note.own.change})$`) }).click();
        await expect(page.getByRole('textbox', { name: out.note.field })).toBeVisible();
        await check(page);
        for (const [item, title] of [[out.menu.name, out.name.title], [out.menu.cancel, out.cancel.title]] as const) {
          await page.getByRole('main').getByRole('button', { name: paperWords(locale).more, exact: true }).click();
          await settled(page.getByRole('menu'));
          await check(page);
          await page.getByRole('menuitem', { name: item, exact: true }).click();
          const panel = page.getByRole('dialog', { name: title });
          await settled(panel);
          await check(page);
          await page.keyboard.press('Escape');
          await expect(panel).toBeHidden();
        }
      });

      test('a payment request, approved, with the way to reopen it', async ({ page }) => {
        await openSignatureRequest(page, 'approved');
        await expect(page.getByRole('heading', { name: out.give.title })).toBeVisible();
        await check(page);
        await page.getByRole('main').getByRole('button', { name: paperWords(locale).more, exact: true }).click();
        await expect(page.getByRole('menuitem', { name: out.menu.reopen, exact: true })).toBeVisible();
        await settled(page.getByRole('menu'));
        await check(page);
      });

      test('a payment request with how it was sent open', async ({ page }) => {
        await openSignatureRequest(page, 'approved');
        await expect(page.getByRole('button', { name: out.give.today, exact: true })).toBeVisible();
        await page.getByRole('button', { name: new RegExp(`^(${out.give.more}|${out.give.how})$`) }).click();
        const how = page.getByRole('dialog', { name: out.how.title });
        await expect(how.getByRole('checkbox').first()).toBeVisible();
        await settled(how);
        await check(page);
      });

      test('a payment request with Download open', async ({ page }) => {
        await openSignatureRequest(page, 'approved');
        await page.getByRole('button', { name: out.give.download, exact: true }).click();
        const download = page.getByRole('dialog', { name: out.give.downloadTitle });
        await expect(download.getByRole('group').first()).toBeVisible();
        await settled(download);
        await check(page);
      });

      /** A payment request is called by its number, and its sheet names the milestone it asks for. */
      const isRequestFor = async (page: Page, milestone: string) => {
        await expect(heading(page, new RegExp(`^${interpolate(m.outgoingDoc.paymentRequest, { number: '\\d+' }).replace(/ /g, '\\s+')}$`))).toBeVisible();
        await expect(page.getByRole('article').getByText(drawn(milestone)).first()).toBeVisible();
      };

      test('a payment request, sent', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/plan/documents/outgoing/${work.sent}`);
        await isRequestFor(page, DESIGN_ACCEPTED);
        await check(page);
      });

      test('a payment request shown in Arabic, with its English quotes', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/plan/documents/outgoing/${work.sent}`);
        await page.getByRole('group', { name: out.read }).getByRole('button', { name: out.languages.ar, exact: true }).click();
        await expect(page.locator('[lang="ar"][dir="rtl"]').filter({ hasText: '960,000 ريال' }).last()).toBeVisible();
        await check(page);
      });

      test('the sent documents, empty, as a reader nothing was shared with', async ({ page }) => {
        // Rami Aoun, for Bayan Hosting, to whom nothing is sent: the sponsor has the weekly status journey C12 shares with them.
        await signInAs(page, USERS.rami.email, '/plan/documents?view=sent');
        await expectPage(page, m.nav.documents);
        await expect(page.getByRole('main').getByRole('link', { name: new RegExp(`^${paper.what.payment_request}`) })).toHaveCount(0);
        await check(page);
      });

      test('the sent documents and a sent payment request, as a reader it was shared with', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/plan/documents?view=sent');
        await expect(page.getByRole('main').getByRole('link', { name: new RegExp(`^${paper.what.payment_request}`) }).first()).toBeVisible();
        await check(page);
        await page.goto(`/plan/documents/outgoing/${work.sent}`);
        await isRequestFor(page, DESIGN_ACCEPTED);
        await check(page);
      });

      test('what Deputy did', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/today');
        await expectPage(page, locale === 'en' ? 'Today' : 'اليوم');
        await page.keyboard.press('Control+j');
        const panel = page.getByRole('complementary', { name: frameWords(locale).deputyName });
        await panel.getByRole('button', { name: frameWords(locale).deputy.did }).click();
        await expect(panel.getByRole('list', { name: frameWords(locale).today }).getByRole('listitem').first()).toBeVisible();
        await check(page);
      });

      test('a client representative’s commitments', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/run/commitments');
        await expect(heading(page, locale === 'en' ? 'Commitments' : 'الالتزامات')).toBeVisible();
        await check(page);
        // How sure they are is asked in a panel; picking At risk offers the optional line for the project manager, unsaved until Save.
        await page.getByRole('button', { name: commitmentPageWords(locale, '2027-03-10').party.how }).first().click();
        const how = page.getByRole('dialog');
        await settled(how);
        await how.getByRole('button', { name: locale === 'en' ? 'At risk' : 'معرّض للخطر', exact: true }).click();
        await expect(page.getByRole('textbox', { name: locale === 'en' ? 'What would help? (optional)' : 'ما الذي قد يساعد؟ (اختياري)' })).toBeVisible();
        await check(page);
      });

      test('a client representative’s Today and stages', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/today');
        await expect(page.getByRole('main').getByRole('img', { name: locale === 'en' ? /^Between you and / : /^ما بينك وبين / })).toBeVisible();
        await check(page);
        // What each side owes, as a list.
        await page.getByRole('main').getByRole('button', { name: locale === 'en' ? 'Show as a list' : 'عرض كقائمة', exact: true }).click();
        await settled(page.getByRole('dialog'));
        await check(page);
        await page.goto('/report/stages');
        await expectPage(page, locale === 'en' ? 'Stages' : 'المراحل');
        await check(page);
      });

      test('the labelled rail and a space’s home on a tablet, and the phone tab bar with the main action', async ({ page }) => {
        await page.setViewportSize({ width: 1024, height: 768 });
        await signInAs(page, USERS.layla.email, '/plan/documents');
        const plan = page.getByRole('navigation', { name: m.nav.mainNavigation }).getByRole('link', { name: m.nav.spaces.plan, exact: true });
        await expect(plan).toHaveAttribute('aria-current', 'true');
        // The files are the second view of Contract.
        await expect(page.getByRole('main').getByRole('group', { name: m.nav.views, exact: true }).getByRole('button', { name: m.nav.documents, exact: true })).toHaveAttribute('aria-pressed', 'true');
        await check(page);
        // The rail holds the spaces, and a space's own screen its pages.
        await plan.click();
        await expect(plansPages(page, locale)).toHaveCount(2);
        await expect(plansPages(page, locale).getByRole('link', { name: m.nav.contract, exact: true })).toBeVisible();
        await check(page);
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto('/plan/documents?view=reading');
        await expectPage(page, m.nav.documents);
        await expect(page.getByRole('button', { name: paper.go.file, exact: true })).toBeVisible();
        await check(page);
      });

      // The phone's screens: Today with its tiles, and the three panels its foot opens, the space homes, the filter sheet and the views menu over the page's title.
      test('Today and its panels, the space homes, the filter sheet and the views menu on a phone', async ({ page }) => {
        // Nine screens and panels, each read by axe in turn.
        test.setTimeout(180_000);
        const m = MESSAGES[locale];
        await page.setViewportSize({ width: 390, height: 844 });
        await signInAs(page, USERS.layla.email, '/today');
        await expectPage(page, m.nav.spaces.today);
        const main = page.getByRole('main');
        await expect(darkTile(page).getByRole('button').first()).toBeVisible();
        await check(page);
        const { foot } = dayWords(locale, '2027-03-10');
        for (const opens of [foot.meeting, foot.since, partsWords(locale).private]) {
          await main.getByRole('button', { name: opens, exact: true }).click();
          await settled(page.getByRole('dialog'));
          await check(page);
          await page.keyboard.press('Escape');
          await expect(page.getByRole('dialog')).toHaveCount(0);
        }
        for (const home of ['plan', 'run'] as const) {
          await page.goto(`/${home}`);
          await expectPage(page, m.nav.spaces[home]);
          if (home === 'run') await expect(main.getByRole('heading', { name: runWords(locale, '2027-03-10').itStands, exact: true })).toBeVisible();
          await check(page);
        }
        await page.goto('/run/commitments?view=list');
        await expect(heading(page, waitWords(locale, '2027-03-10').all)).toBeVisible();
        await shownBy(page).click();
        await settled(page.getByRole('dialog', { name: m.feel.showing }));
        await check(page);
        await page.getByRole('button', { name: m.feel.narrowBy, exact: true }).click();
        const filters = page.getByRole('dialog', { name: m.find.filters.label });
        await settled(filters);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(filters).toHaveCount(0);
        const { more } = commitmentPageWords(locale, '2027-03-10').tools;
        await main.getByRole('button', { name: more, exact: true }).click();
        await expect(page.getByRole('menu', { name: more })).toBeVisible();
        await check(page);
      });

      // The phone and tablet layouts (UX-09, UX-19, UX-52, UX-53, UX-54).
      test('the outline, quick add, a task, the calendar, the board and the workload on a phone, and the upright tablet', async ({ page }) => {
        // Thirteen screens, each measured, in one walk.
        test.setTimeout(120_000);
        const en = locale === 'en';
        await page.setViewportSize({ width: 390, height: 844 });
        await signInAs(page, USERS.layla.email, '/plan/schedule');
        await expect(heading(page, en ? 'Schedule' : 'الجدول الزمني')).toBeVisible();
        await check(page);

        await shownBy(page).click();
        await settled(page.getByRole('dialog'));
        await check(page);
        await page.keyboard.press('Escape');
        await show(page, schedule.byPhase);
        await check(page);

        await page.getByRole('main').getByRole('button', { name: schedule.add, exact: true }).click();
        const add = page.getByRole('dialog', { name: en ? 'Add a task' : 'إضافة مهمة' });
        await settled(add);
        await check(page);
        await page.keyboard.press('Escape');
        await expect(add).toHaveCount(0);

        await show(page, schedule.byDate);
        await page.getByRole('main').getByRole('button', { name: new RegExp(UX) }).first().click();
        const panel = page.getByRole('dialog', { name: UX });
        await settled(panel);
        await check(page);
        await panel.getByRole('button', { name: new RegExp(`^${words.dates.title}`) }).click();
        await panel.getByRole('button', { name: new RegExp(`^${words.dates.placed}: `) }).click();
        await expect(panel.getByRole('button', { name: words.dates.byLinks })).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        await expect(panel).toHaveCount(0);

        for (const view of ['mine', 'list', 'board', 'workload']) {
          await page.goto(`/run/tasks?view=${view}`);
          await expect(heading(page, en ? 'Tasks' : 'المهام')).toBeVisible();
          await check(page);
        }

        await page.setViewportSize({ width: 820, height: 1180 });
        await page.goto('/plan/schedule');
        await expect(page.getByRole('group', { name: schedule.views })).toBeVisible();
        await check(page);
        await page.goto('/today');
        await expectPage(page, en ? 'Today' : 'اليوم');
        await settled(page.getByRole('main'));
        await check(page);
      });
    });
  }
}

// A sent request keeps its status, so these come after every check above that needs the signature's
// request as a draft or approved: it is marked as sent, with no invoice received yet, for its sheets.
for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test.describe(`${locale}, ${appearance}, after the signature’s request is sent`, () => {
      test.beforeEach(async ({ page }) => presetLook(page, locale, appearance));
      const out = outgoingPageWords(locale);

      test('a sent payment request, with the days asked for: when the invoice arrived, and when it was paid', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        await page.goto(`/plan/documents/outgoing/${await signatureRequest(page.request, 'sent')}`);
        await page.getByRole('button', { name: out.invoice.go, exact: true }).click();
        const invoice = page.getByRole('dialog', { name: out.invoice.ask });
        await expect(invoice.getByRole('radio').first()).toBeVisible();
        await settled(invoice);
        await check(page);
        // Another day than the last few is typed.
        await invoice.getByRole('radio', { name: out.day.other }).click();
        await expect(invoice.getByRole('textbox', { name: out.day.other })).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        await expect(invoice).toBeHidden();
        await page.getByRole('button', { name: out.due.go, exact: true }).click();
        const paid = page.getByRole('dialog', { name: out.due.ask });
        await expect(paid.getByRole('radio').first()).toBeVisible();
        await settled(paid);
        await check(page);
      });
    });
  }
}

/**
 * The budget, the decision log and the change log (step 3b), in each language and appearance: the
 * pages, the finance import with a row that matches no line, a client request with its change
 * request, the seeded decision looked back on, and an open decision with one of its options chosen. The
 * money journeys (money.spec.ts) run before these and leave three requests; on their own, these
 * record the one request they open.
 */
const MONEY_SCREENS: { path: string; title: (m: typeof en) => string | RegExp }[] = [
  { path: '/plan/budget', title: (m) => m.money.budget.title },
  { path: '/plan/budget?view=forecast', title: (m) => m.budgetPage.tiles.final },
  { path: '/plan/budget?view=costs', title: (m) => m.budgetPage.costs.title },
  { path: '/plan/budget?view=table', title: (m) => (m === ar ? 'سبعة بنود' : 'Seven lines') },
  { path: '/plan/scope', title: (m) => (m === ar ? DELIVERED.ar : DELIVERED.en) },
  { path: '/plan/scope?view=changes', title: (m) => (m === ar ? /طلب|تغيير/ : /request|change/i) },
  { path: '/run/decisions', title: (m) => m.money.nav.decisions },
  { path: '/run/decisions?view=lookback', title: (m) => m.money.nav.decisions },
];
const FINANCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/finance-costs.xlsx');
/** An open decision with two options of the manager's own; written down once. */
const OPEN_DECISION = { question: 'Where are the trainer sessions held?', options: ['At the Client’s training centre', 'At the Supplier’s office'] };

for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test.describe(`${locale}, ${appearance}, the budget, decisions and changes`, () => {
      test.beforeEach(async ({ page }) => presetLook(page, locale, appearance));
      const m = MESSAGES[locale];
      const d = decisionPageWords(locale, '2027-03-10');

      for (const s of MONEY_SCREENS) {
        test(s.path, async ({ page }) => {
          await signInAs(page, USERS.layla.email, s.path);
          const title = s.title(m);
          await (typeof title === 'string' ? expectPage(page, title) : expect(heading(page, title)).toBeVisible());
          await check(page);
        });
      }

      test('the finance import, with a row that matches no line', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan/budget?view=costs');
        // The month that is awaited has the import on its own row.
        await page.getByRole('button', { name: budgetPageWords(locale).costs.importSaid.split('{month}')[0]! }).click();
        const sheet = page.getByRole('dialog', { name: m.money.budget.importTitle });
        const chooser = page.waitForEvent('filechooser');
        await sheet.getByRole('button', { name: m.money.budget.chooseFile, exact: true }).click();
        await (await chooser).setFiles(FINANCE);
        await expect(sheet.getByRole('button', { name: new RegExp(`${m.money.budget.giveLine}$`) })).toBeVisible();
        await check(page);
      });

      test('a client request and its change request', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        type Log = { log: { id: string; label: string; request: string; status: string }[] };
        let log = await trpc<Log>(page.request, 'changes.list', { projectId: DEMO.project }, 'query');
        if (log.log.length === 0) {
          await trpc(page.request, 'changes.record', { projectId: DEMO.project, request: 'Please train 60 of our staff as trainers before go-live.', receivedOn: '2027-03-10', fromPersonId: null, origin: 'client', language: 'en' }, 'mutation');
          log = await trpc<Log>(page.request, 'changes.list', { projectId: DEMO.project }, 'query');
        }
        const shown = log.log.find((r) => r.status === 'signed') ?? log.log[0]!;
        await page.goto(`/plan/scope/changes/${shown.id}`);
        // Its page is named by its number, and headed by the request in its own words.
        await expect(page.getByText(drawn(interpolate(m.scopePage.change.name, { label: shown.label }))).first()).toBeVisible();
        await expect(heading(page, drawn(asHeading(shown.request)))).toBeVisible();
        await check(page);
      });

      test('the seeded decision, decided, with how it turned out', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        const log = await trpc<{ decisions: { id: string; question: string }[] }>(page.request, 'decisions.list', { projectId: DEMO.project }, 'query');
        const seeded = log.decisions.find((d) => d.question === 'How do we run the client’s design review?')!;
        await page.goto(`/run/decisions/${seeded.id}`);
        await expect(asked(page, seeded.question)).toBeVisible();
        await check(page);
      });

      test('an open decision, with one of its options chosen', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        const log = await trpc<{ decisions: { id: string; question: string }[] }>(page.request, 'decisions.list', { projectId: DEMO.project }, 'query');
        const id =
          log.decisions.find((d) => d.question === OPEN_DECISION.question)?.id ??
          (
            await trpc<{ id: string }>(
              page.request,
              'decisions.create',
              { projectId: DEMO.project, question: OPEN_DECISION.question, context: null, decideBy: null, taskId: null, involved: [], options: OPEN_DECISION.options.map((label) => ({ label, consequence: null })) },
              'mutation',
            )
          ).id;
        await page.goto(`/run/decisions/${id}`);
        await expect(asked(page, OPEN_DECISION.question)).toBeVisible();
        await option(page, new RegExp(OPEN_DECISION.options[0]!), d.was).click();
        await expect(page.getByRole('button', { name: d.record, exact: true })).toBeVisible();
        await check(page);
      });

      test('a slip decision, with what code reads beside it and the days for the new date', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        const id = await openSlip(page.request);
        await page.goto(`/run/decisions/${id}`);
        await expect(page.getByRole('heading', { name: d.slip.title, exact: true })).toBeVisible();
        await option(page, new RegExp(`^${m.money.options.move_date.label}`), d.was).click();
        await expect(page.getByRole('slider', { name: d.newDue.label })).toBeVisible();
        await check(page);
      });

      test('an open issue of the issue log, with "Decide this issue" on its page, and the decision it opens', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        const issue = await openIssueEntry(page.request);
        await page.goto(`/plan/risks?view=raid&filter=issues&entry=${issue.id}`);
        const decide = page.getByRole('main').getByRole('button', { name: riskPageWords(locale, '2027-03-10').decide, exact: true });
        await expect(decide).toBeVisible();
        await check(page);
        await decide.click();
        await expect(asked(page, issue.title)).toBeVisible();
        await expect(page.getByRole('button', { name: d.deputy.ask, exact: true })).toBeVisible();
        await check(page);
        // The decision is deleted again, so the issue stays as the register journeys left it.
        const id = page.url().split('/').pop()!;
        const opened = await trpc<{ decision: { version: number } }>(page.request, 'decisions.get', { projectId: DEMO.project, id }, 'query');
        await trpc(page.request, 'decisions.remove', { id, version: opened.decision.version }, 'mutation');
      });

      test('a decided issue of the reading, with the settle and raise-a-risk sheets open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        const id = await decidedIssue(page.request);
        await page.goto(`/run/decisions/${id}`);
        await expect(asked(page, RELEASE_ISSUE)).toBeVisible();
        await page.getByRole('button', { name: d.settle.act, exact: true }).click();
        const settle = page.getByRole('dialog', { name: d.settle.title });
        await expect(settle.getByRole('textbox', { name: d.settle.note })).toBeVisible();
        await check(page);
        await page.keyboard.press('Escape');
        await expect(settle).toBeHidden();
        await page.getByRole('main').getByRole('button', { name: d.more, exact: true }).click();
        await page.getByRole('menuitem', { name: d.menu.risk, exact: true }).click();
        await expect(page.getByRole('dialog', { name: d.riskPanel.title }).getByRole('textbox', { name: d.riskPanel.words })).toBeVisible();
        await check(page);
      });
    });
  }
}

/** The reading's issue about the testing release's two dates, which code words the options of. */
const RELEASE_ISSUE = CONTRACT_ISSUES.release;


/**
 * Phase 4's screens (docs/foresight.md section 1.3: every new screen passes axe): the forecast's chances
 * on Report → Health, with the outside view, and on Report's home; What if's list, a scenario
 * and Compare; the rehearsal room, rehearsed with Deputy's hand-written ways; Not heard yet; and the
 * private review's list and a review, on the Qamar patient portal as seeded, on 10 March 2027.
 */
type Scenarios = { scenarios: { id: string; name: string }[] };
const DAYS_OFF = 'Holidays from 16 to 20 May 2027';
const DEFER = 'Move Build secure messaging to after go-live';

/** Two scenarios of What if, kept once, that need nothing but the Schedule as seeded. */
async function twoScenarios(request: Page['request']): Promise<string[]> {
  const kept = (await trpc<Scenarios>(request, 'whatIf.list', { projectId: DEMO.project }, 'query')).scenarios;
  const ids: string[] = [];
  for (const name of [DAYS_OFF, DEFER]) {
    const found = kept.find((s) => s.name === name);
    if (found) {
      ids.push(found.id);
      continue;
    }
    const { plan } = await trpc<{ plan: { schedule: { tasks: { id: string; name: string }[] } } }>(request, 'whatIf.get', { projectId: DEMO.project, id: null }, 'query');
    const changes =
      name === DAYS_OFF ? [{ kind: 'daysOff', from: '2027-05-16', to: '2027-05-20' }] : [{ kind: 'defer', taskId: plan.schedule.tasks.find((t) => t.name === 'Build secure messaging')!.id }];
    ids.push((await trpc<{ id: string }>(request, 'whatIf.save', { projectId: DEMO.project, id: null, version: null, name, changes, base: 'plan' }, 'mutation')).id);
  }
  return ids;
}

for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test.describe(`${locale}, ${appearance}, foresight`, () => {
      test.beforeEach(async ({ page }) => presetLook(page, locale, appearance));
      const m = MESSAGES[locale];

      test('the forecast’s chances and past projects on Project health, and the chances on Report’s home', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/report/health');
        await expectPage(page, m.sponsor.report.pages.health);
        await check(page);
        await page.goto('/report/health?ring=schedule');
        await expect(page.getByTestId('health-early')).toBeVisible();
        await check(page);
        await page.goto('/report');
        await expectPage(page, m.nav.spaces.report);
        // The page under its name, rather than what stands in its place while it loads.
        const { how } = sponsorDayWords(locale, '2027-03-10').status;
        const know = page.getByRole('main').getByRole('button', { name: how, exact: true });
        await expect(know).toBeVisible();
        await check(page);
        // The chances are told with the rest of how the page knows what it says.
        await know.click();
        await expect(page.getByRole('dialog', { name: how })).toBeVisible();
        await check(page);
      });

      test('What if: its list, a scenario and Compare', async ({ page }) => {
        const w = whatIfPageWords(locale, '2027-03-10');
        await signInAs(page, USERS.layla.email, null);
        const ids = await twoScenarios(page.request);
        await page.goto('/plan/what-if');
        await expect(heading(page, m.whatIf.title)).toBeVisible();
        await check(page);
        await page.goto(`/plan/what-if/${ids[0]}`);
        await expect(page.getByText(w.bar.not, { exact: true })).toBeVisible();
        await check(page);
        await page.goto(`/plan/what-if/compare?ids=${ids.join(',')}`);
        await expect(page.getByText(w.side.asIs, { exact: true }).first()).toBeVisible();
        await check(page);
      });

      test('the rehearsal room, rehearsed', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        type Room = { rehearsal: { id: string; waysState: string } | null };
        const room = await trpc<Room>(page.request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId: null }, 'query');
        if (!room.rehearsal) {
          const { id } = await trpc<{ id: string }>(page.request, 'rehearsal.start', { projectId: DEMO.project, language: locale }, 'mutation');
          await expect
            .poll(async () => (await trpc<Room>(page.request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId: id }, 'query')).rehearsal?.waysState, { timeout: 60_000, intervals: [500] })
            .not.toBe('waiting');
        }
        await page.goto('/plan/rehearsal');
        await expect(page.getByRole('main').getByText(m.rehearsal.title, { exact: true })).toBeVisible();
        await expect(heading(page, locale === 'en' ? /still fail$/ : /تعثّر/)).toBeVisible();
        await check(page);
      });

      test('Not heard yet', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/run/not-heard');
        await expect(viewOf(page, m.notHeard.title, m.nav.views)).toHaveAttribute('aria-pressed', 'true');
        await check(page);
      });

      test('a private review: one that passed its date, and one that came late', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        await trpc(page.request, 'privateReview.prepare', { projectId: DEMO.project }, 'mutation');
        const w = reviewPageWords(locale, '');
        // The way to the reviews opens the newest that is still to be read, which in this project is not always one of these two.
        await page.goto('/today/review');
        await expect(page).toHaveURL(/\/today\/review\/.+/);
        const reviews = await trpc<{ id: string; milestone: string; occasion: string }[]>(page.request, 'privateReview.list', { projectId: DEMO.project }, 'query');
        const passed = reviews.find((r) => r.occasion === 'passed' && r.milestone === DESIGN_ACCEPTED)!;
        await page.goto(`/today/review/${passed.id}`);
        await expect(heading(page, DESIGN_ACCEPTED)).toBeVisible();
        await expect(page.getByRole('heading', { level: 2, name: w.signs.title })).toBeVisible();
        await check(page);
        // The one that came late is at its foot.
        await page.getByRole('main').getByRole('listitem').filter({ hasText: drawn('Project kick-off') }).getByRole('link').click();
        await expect(heading(page, 'Project kick-off')).toBeVisible();
        await expect(page.getByRole('heading', { level: 2, name: w.next.title })).toBeVisible();
        await expect(page.getByRole('heading', { level: 2, name: w.signs.title })).toHaveCount(0);
        await check(page);
      });
    });
  }
}

// Phase 5a's closure pack on the Qamar patient portal (docs/closure-and-portfolio.md section 1.4): the card under Closing, which shows
// there because no space is locked by stage, and a pack prepared for Qamar Health Cluster as a draft. Every other state is in the
// closure journeys' own checks (closure-pack.spec.ts and closure-answer.spec.ts).
for (const locale of ['en', 'ar'] as const) {
  for (const appearance of ['light', 'dark'] as const) {
    test(`${locale}, ${appearance}, the closure card and a closure pack`, async ({ page }) => {
      await presetLook(page, locale, appearance);
      const m = MESSAGES[locale];
      await signInAs(page, USERS.layla.email, null);
      type Card = { parties: { id: string }[]; packs: { id: string }[] };
      const card = await trpc<Card>(page.request, 'closurePack.card', { projectId: DEMO.project }, 'query');
      const pack = card.packs[0]?.id ?? (await trpc<{ id: string }>(page.request, 'closurePack.prepare', { projectId: DEMO.project, partyId: card.parties[0]!.id }, 'mutation')).id;
      await page.goto('/report/stages');
      await page.getByRole('link', { name: new RegExp(`^${m.stages.closing}`) }).first().click();
      await expect(page.getByRole('link', { name: new RegExp(`^${m.closure.card.open}`) })).toBeVisible();
      await check(page);
      // While the pack's list is on its way, what stands in its place is there to read as well.
      let come = () => {};
      const list = new Promise<void>((done) => (come = done));
      await page.route('**/trpc/**closurePack.offers**', async (route) => {
        await list;
        await route.continue();
      });
      await page.goto(`/report/stages/closure/${pack}`);
      await expect(page.getByRole('article', { name: 'Handover and acceptance' }).or(page.getByRole('article', { name: 'التسليم والقبول' }))).toBeVisible();
      await check(page);
      come();
      await expect(page.getByRole('main').getByRole('progressbar')).toHaveCount(0);
      await check(page);
    });
  }
}
