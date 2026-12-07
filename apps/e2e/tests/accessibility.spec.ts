import { ar, en, formatDate, interpolate } from '@almodeer/i18n';
import { expect, test, type Page } from '@playwright/test';
import {
  CHANGE_QUOTE,
  CONTRACT_ISSUES,
  DEMO,
  DESIGN_ACCEPTED,
  USERS,
  ensureReading,
  expectAccessible as check,
  heading,
  prepareContractWork,
  prepareKickoff,
  preparePlanSet,
  presetLook,
  signInAs,
  signatureRequest,
  trpc,
} from './helpers';

/** Automated accessibility checks (WCAG 2.2 AA rules in axe) on every screen, in both languages and appearances. */
const SCREENS: { path: string; title: { en: string; ar: string } }[] = [
  { path: '/plan', title: { en: 'Project plan', ar: 'خطة المشروع' } },
  { path: '/tasks?view=mine', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/tasks?view=list', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/tasks?view=board', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/tasks?view=workload', title: { en: 'Tasks', ar: 'المهام' } },
  { path: '/overview', title: { en: 'Overview', ar: 'نظرة عامة' } },
  { path: '/stages', title: { en: 'Stages', ar: 'المراحل' } },
  { path: '/commitments', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/commitments?view=list', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/commitments?view=people', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/commitments?view=dates', title: { en: 'Commitments', ar: 'الالتزامات' } },
  { path: '/team', title: { en: 'Team', ar: 'الفريق' } },
  { path: '/documents', title: { en: 'Documents', ar: 'المستندات' } },
  { path: '/documents?view=outgoing', title: { en: 'Documents', ar: 'المستندات' } },
  { path: '/documents?view=sent', title: { en: 'Documents', ar: 'المستندات' } },
  { path: '/documents/review', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/documents/review?tab=issues', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/documents/review?tab=questions', title: { en: 'Review', ar: 'المراجعة' } },
  { path: '/plans', title: { en: 'Charter and plans', ar: 'الميثاق والخطط' } },
  { path: '/plans/charter', title: { en: 'Charter', ar: 'ميثاق المشروع' } },
  { path: '/plans/scope', title: { en: 'Scope statement', ar: 'بيان النطاق' } },
  { path: '/plans/responsibilities', title: { en: 'Responsibility matrix', ar: 'مصفوفة المسؤوليات' } },
  { path: '/plans/kickoff', title: { en: 'Kickoff drafts', ar: 'مسودات الانطلاق' } },
];

const SDD = 'Write the solution design document';
/** Someone with no account yet, invited to the demo project, who opens the invitation link. */
const INVITEE = 'invited.reader@example.test';
let passageId = '';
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
/** Clause 5.3's rule is stopped before the checks, so Needs a date has a row to open. */
const TEST_DATA = 'Provide anonymised test data for user acceptance testing';
/** The payment request for the signature instalment, titled after it (helpers.ts, signatureRequest). */
const SIGNATURE = 'Signature';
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
  await preparePlanSet(page.request, { approve: ['charter'], challenge: ['scope'] });
  await prepareKickoff(page.request);
  const { parties } = await trpc<{ parties: { id: string; kind: string }[] }>(page.request, 'commitments.list', { projectId: DEMO.project }, 'query');
  const client = parties.find((p) => p.kind === 'client')!;
  briefId = (await trpc<{ id: string }>(page.request, 'briefs.create', { projectId: DEMO.project, with: 'client', partyId: client.id, meetsOn: '2027-03-15', language: 'en' }, 'mutation')).id;
  type Topic = { by: string; state?: string } | null;
  await expect.poll(async () => (await trpc<{ topic: Topic }>(page.request, 'briefs.get', { briefId }, 'query')).topic?.state, { timeout: 60_000, intervals: [500] }).not.toBe('working');
  // A passage of the contract that Deputy cites, which the reader opens marked; and an invitation
  // (kept from an earlier start of this block, as one address can be invited only once).
  const contract = await trpc<{ passages: { id: string; clauseRef: string | null }[] }>(page.request, 'projects.document', { documentId: DEMO.contract }, 'query');
  passageId = contract.passages.filter((p) => p.clauseRef)[3]!.id;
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

      test('sign-in', async ({ page }) => {
        await page.goto('/sign-in');
        await expect(page.getByRole('img').first()).toBeVisible();
        await check(page);
      });

      for (const s of SCREENS) {
        test(s.path, async ({ page }) => {
          await signInAs(page, USERS.layla.email, s.path);
          await expect(heading(page, s.title[locale])).toBeVisible();
          await check(page);
        });
      }

      test('a meeting brief', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/overview/brief/${briefId}`);
        await expect(heading(page, locale === 'en' ? 'Meeting with Qamar Health Cluster' : 'اجتماع مع Qamar Health Cluster')).toBeVisible();
        await check(page);
      });

      test('a commitment in the task panel', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=list');
        await page.getByRole('button', { name: new RegExp(UX) }).first().click();
        await expect(page.getByRole('dialog', { name: UX })).toBeVisible();
        await check(page);
      });

      test('the plan’s menus and a readiness item’s menu, open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan');
        await expect(heading(page, locale === 'en' ? 'Project plan' : 'خطة المشروع')).toBeVisible();
        for (const name of locale === 'en' ? ['Show', 'More'] : ['اعرض', 'المزيد']) {
          await page.getByRole('button', { name, exact: true }).click();
          // Measured once the popover has faded in, when it is a dialog.
          await expect(page.getByRole('dialog', { name })).toBeVisible();
          await expect(page.getByRole('menu', { name })).toBeVisible();
          await check(page);
          await page.keyboard.press('Escape');
          await expect(page.getByRole('menu', { name })).toHaveCount(0);
        }
        await page.goto('/stages');
        const itemActions = locale === 'en' ? /^Actions for / : /^إجراءات البند: /;
        await page.getByRole('button', { name: itemActions }).first().click();
        await expect(page.getByRole('dialog', { name: itemActions })).toBeVisible();
        await expect(page.getByRole('menu', { name: itemActions })).toBeVisible();
        await check(page);
      });

      test('a team member’s check-ins', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/tasks?view=mine');
        await expect(page.getByRole('region', { name: locale === 'en' ? 'How sure are you?' : 'ما مدى ثقتك؟' })).toBeVisible();
        await check(page);
      });

      test('the document reader, at a cited passage and with a search', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/documents/${DEMO.contract}?passage=${passageId}`);
        await expect(page.getByRole('heading', { level: 1, name: /Services agreement/ })).toBeVisible();
        await expect(page.locator(`#passage-${passageId}`)).toBeInViewport();
        await check(page);
        await page.getByRole('searchbox', { name: locale === 'en' ? 'Find in this document' : 'البحث في هذا المستند' }).fill('acceptance');
        await expect(page.getByRole('listitem').filter({ hasText: /acceptance/i }).first()).toBeVisible();
        await check(page);
      });

      test('an invitation, from its link and as the only thing waiting', async ({ page }) => {
        const title = locale === 'en' ? 'You’ve been invited' : 'لديك دعوة';
        const accept = page.getByRole('button', { name: locale === 'en' ? 'Accept invitation' : 'قبول الدعوة' });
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

      const m = MESSAGES[locale];
      const rowAction = (action: string, label: string) => interpolate(m.common.rowAction, { action, label });
      /** Opens a task's sheet from the Project plan, by the open button in its row. */
      const openTask = async (page: Page, task: string) => {
        await signInAs(page, USERS.layla.email, '/plan');
        await page.getByRole('button', { name: new RegExp(`: ${task}$`) }).first().click();
        const panel = page.getByRole('dialog', { name: task });
        await expect(panel.getByText(m.acceptance.title)).toBeVisible();
        return panel;
      };
      /** Opens a payment request as the project manager, once it is in the state the check needs. */
      const openSignatureRequest = async (page: Page, state: 'draft' | 'approved') => {
        await signInAs(page, USERS.layla.email, null);
        await page.goto(`/documents/outgoing/${await signatureRequest(page.request, state)}`);
        await expect(page.getByRole('heading', { level: 2, name: m.outgoing.status })).toBeVisible();
      };

      /** The start of the notice on a date that relies on an open issue, up to the issue's title. */
      const reliesOn = (title: string) => m.dates.issueNotice.slice(0, m.dates.issueNotice.indexOf('{title}')) + title;

      test('the contract dates while two issues of the reading are open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        // The release shows both its dates, and the first report shows the notice of the two rhythms with a way to the issue.
        const release = page
          .getByRole('region', { name: m.dates.groups.later, exact: true })
          .getByRole('listitem')
          .filter({ hasText: RELEASE })
          .filter({ hasText: interpolate(m.dates.source.clause, { clause: '4.3' }) });
        await expect(release).toContainText(m.dates.openIssue);
        for (const day of ['2027-06-15', '2027-06-22']) await expect(release).toContainText(formatDate(locale, `${day}T00:00:00Z`, 'long'));
        const report = page.getByRole('region', { name: m.dates.groups.coming_up, exact: true }).getByRole('listitem').filter({ hasText: REPORT });
        await expect(report).toContainText(reliesOn(CONTRACT_ISSUES.rhythms));
        await expect(report.getByRole('button', { name: m.dates.seeIssue })).toBeVisible();
        await check(page);
      });

      test('the contract dates with a rule open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: interpolate(m.dates.actionsFor, { label: REPORT }) }).first().click();
        await page.getByRole('menuitem', { name: m.dates.changeRule }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.dates.rule.editTitle, { label: REPORT }) });
        // The rule rests on the open issue of the two rhythms, and its sheet says so.
        await expect(sheet.getByText(reliesOn(CONTRACT_ISSUES.rhythms))).toBeVisible();
        await check(page);
      });

      test('a review rule, with the acceptance criteria to choose from when the client stays silent', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: interpolate(m.dates.actionsFor, { label: REVIEW_DUTY }) }).first().click();
        await page.getByRole('menuitem', { name: m.dates.changeRule }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.dates.rule.editTitle, { label: REVIEW_DUTY }) });
        await expect(sheet.getByRole('radio', { name: m.dates.rule.silenceOptions.deemed_accepted, checked: true })).toBeVisible();
        await expect(sheet.getByRole('radio', { name: /7\.3$/ })).toBeVisible();
        await check(page);
      });

      test('Needs a date, and a new rule counting from a plan task', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        const needs = page.getByRole('region', { name: m.dates.groups.needs_a_date, exact: true });
        await expect(needs.getByRole('button', { name: rowAction(m.dates.setRule, TEST_DATA) })).toBeVisible();
        await check(page);
        await needs.getByRole('button', { name: rowAction(m.dates.setRule, TEST_DATA) }).click();
        const sheet = page.getByRole('dialog', { name: interpolate(m.dates.rule.newTitle, { label: TEST_DATA }) });
        await expect(sheet.getByRole('textbox', { name: m.dates.rule.label })).toHaveValue(/\S/);
        await sheet.getByRole('radio', { name: m.dates.rule.anchorKinds.task_start }).click();
        await expect(sheet.getByRole('radiogroup', { name: m.dates.rule.anchorTask }).getByRole('radio').first()).toBeVisible();
        await check(page);
      });

      test('keeping a fact off the calendar', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: rowAction(m.dates.keepOff, TEST_DATA) }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.dates.keepOffTitle, { label: TEST_DATA }) })).toBeVisible();
        await check(page);
      });

      test('stopping a rule', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: interpolate(m.dates.actionsFor, { label: REPORT }) }).first().click();
        await page.getByRole('menuitem', { name: m.dates.stopRule }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.dates.stopTitle, { label: REPORT }) })).toBeVisible();
        await check(page);
      });

      test('the contract dates with a mark open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: interpolate(m.dates.actionsFor, { label: REPORT }) }).first().click();
        await page.getByRole('menuitem', { name: m.dates.markDone }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.dates.markTitle.done, { label: REPORT }) })).toBeVisible();
        await check(page);
      });

      test('preparing the payment request for an event', async ({ page }) => {
        // Opened and checked, never prepared: Go-live has not happened, and the day it happened is the manager's to enter.
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: rowAction(m.dates.prepareRequest, GO_LIVE) }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.payment.prepareTitle, { label: GO_LIVE }) })).toBeVisible();
        await check(page);
      });

      test('About the contract', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: m.dates.aboutContract, exact: true }).click();
        const about = page.getByRole('dialog', { name: m.contractSetup.title });
        await expect(about.getByRole('button', { name: m.contractSetup.change, exact: true })).toBeVisible();
        await check(page);
        // The project manager's choices, every candidate with its quote.
        await about.getByRole('button', { name: m.contractSetup.change, exact: true }).click();
        await expect(about.getByRole('radio').first()).toBeVisible();
        await check(page);
      });

      test('the clause picker', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: m.dates.fromClause }).click();
        await expect(page.getByRole('dialog', { name: m.dates.clause.title }).getByRole('listitem').first()).toBeVisible();
        await check(page);
      });

      test('a rule from a clause, with the sentence chosen', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: m.dates.fromClause }).click();
        const picker = page.getByRole('dialog', { name: m.dates.clause.title });
        await picker.getByRole('textbox', { name: m.dates.clause.filter }).fill('10.1');
        await picker.getByRole('button', { name: new RegExp(`^${interpolate(m.dates.source.clause, { clause: '10\\.1' })}(?![.\\d])`) }).click();
        await picker.getByRole('radio', { name: CHANGE_QUOTE }).click();
        await picker.getByRole('button', { name: m.dates.clause.useSentence }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.dates.rule.clauseTitle, { clause: '10.1' }) }).getByText(CHANGE_QUOTE)).toBeVisible();
        await check(page);
      });

      test('the Overview with the dates coming up', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/overview');
        await expect(page.getByRole('list', { name: m.today.comingUpTitle }).getByRole('listitem').filter({ hasText: REPORT })).toBeVisible();
        await check(page);
      });

      test('recording a delivery in the task panel', async ({ page }) => {
        const panel = await openTask(page, GO_LIVE);
        await panel.getByRole('button', { name: m.acceptance.recordDelivery }).click();
        await expect(panel.getByRole('radio').first()).toBeVisible();
        await check(page);
      });

      test('a delivery and its acceptance in the task panel', async ({ page }) => {
        const panel = await openTask(page, DESIGN_ACCEPTED);
        await expect(panel.getByText(m.acceptance.statuses.accepted, { exact: true })).toBeVisible();
        await check(page);
      });

      test('a payment request, draft', async ({ page }) => {
        await openSignatureRequest(page, 'draft');
        await check(page);
      });

      test('a draft payment request, with Edit, Cancel and Approve open', async ({ page }) => {
        await openSignatureRequest(page, 'draft');
        await page.getByRole('button', { name: m.outgoing.edit, exact: true }).click();
        const edit = page.getByRole('dialog', { name: m.outgoing.editTitle });
        await expect(edit.getByRole('textbox', { name: m.outgoing.noteField })).toBeVisible();
        await check(page);
        await edit.getByRole('button', { name: m.common.cancel, exact: true }).click();
        await expect(edit).toBeHidden();
        await page.getByRole('button', { name: m.outgoing.cancel, exact: true }).click();
        const cancel = page.getByRole('dialog', { name: interpolate(m.outgoing.cancelTitle, { title: SIGNATURE }) });
        await expect(cancel).toBeVisible();
        await check(page);
        await cancel.getByRole('button', { name: m.outgoing.keep, exact: true }).click();
        await expect(cancel).toBeHidden();
        await page.getByRole('button', { name: m.outgoing.approve, exact: true }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.outgoing.approveTitle, { title: SIGNATURE }) })).toBeVisible();
        await check(page);
      });

      test('a payment request, approved, with Reopen open', async ({ page }) => {
        await openSignatureRequest(page, 'approved');
        await check(page);
        await page.getByRole('button', { name: m.outgoing.reopen, exact: true }).click();
        const reopen = page.getByRole('dialog', { name: interpolate(m.outgoing.reopenTitle, { title: SIGNATURE }) });
        await expect(reopen.getByText(m.outgoing.reopenBody)).toBeVisible();
        await check(page);
        await reopen.getByRole('button', { name: m.common.cancel, exact: true }).click();
        await expect(reopen).toBeHidden();
      });

      test('a payment request with Mark as sent open', async ({ page }) => {
        await openSignatureRequest(page, 'approved');
        await page.getByRole('button', { name: m.outgoing.markSent }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.outgoing.markSentTitle, { title: SIGNATURE }) })).toBeVisible();
        await check(page);
      });

      test('a payment request with Download open', async ({ page }) => {
        await openSignatureRequest(page, 'approved');
        await page.getByRole('button', { name: m.outgoing.download, exact: true }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.outgoing.exportTitle, { title: SIGNATURE }) }).getByRole('radio').first()).toBeVisible();
        await check(page);
      });

      test('a payment request, sent', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/documents/outgoing/${work.sent}`);
        await expect(heading(page, DESIGN_ACCEPTED)).toBeVisible();
        await check(page);
      });

      test('a payment request shown in Arabic, with its English quotes', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/documents/outgoing/${work.sent}`);
        await page.getByRole('radio', { name: m.plans.arabic, exact: true }).click();
        await expect(page.locator('div[lang="ar"][dir="rtl"]').filter({ hasText: '960,000.00 SAR' }).first()).toBeVisible();
        await check(page);
      });

      test('the sent documents, empty, as a reader nothing was shared with', async ({ page }) => {
        await signInAs(page, USERS.omar.email, '/documents?view=sent');
        await expect(page.getByText(m.outgoing.emptySentTitle, { exact: true })).toBeVisible();
        await check(page);
      });

      test('the sent documents and a sent payment request, as a reader it was shared with', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/documents?view=sent');
        const sent = page.getByRole('list', { name: m.outgoing.views.sent });
        await expect(sent.getByRole('listitem').first()).toBeVisible();
        await check(page);
        await page.goto(`/documents/outgoing/${work.sent}`);
        await expect(heading(page, DESIGN_ACCEPTED)).toBeVisible();
        await check(page);
      });

      test('what Deputy did', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/overview');
        await expect(heading(page, locale === 'en' ? 'Overview' : 'نظرة عامة')).toBeVisible();
        await page.keyboard.press('Control+j');
        await expect(page.getByRole('region', { name: m.deputyLog.title }).getByRole('listitem').first()).toBeVisible();
        await check(page);
      });

      test('a client representative’s commitments', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/commitments');
        await expect(heading(page, locale === 'en' ? 'Commitments' : 'الالتزامات')).toBeVisible();
        await expect(page.getByRole('radiogroup').first()).toBeVisible();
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
      const m = MESSAGES[locale];

      test('a sent payment request, with Invoice received and Mark paid open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, null);
        await page.goto(`/documents/outgoing/${await signatureRequest(page.request, 'sent')}`);
        await page.getByRole('button', { name: m.outgoing.invoiceReceived, exact: true }).click();
        const invoice = page.getByRole('dialog', { name: m.outgoing.invoiceTitle });
        await expect(invoice.getByRole('textbox', { name: m.outgoing.invoiceOn })).toBeVisible();
        await check(page);
        await invoice.getByRole('button', { name: m.common.cancel, exact: true }).click();
        await expect(invoice).toBeHidden();
        await page.getByRole('button', { name: m.outgoing.markPaid, exact: true }).click();
        await expect(page.getByRole('dialog', { name: interpolate(m.outgoing.paidTitle, { title: SIGNATURE }) }).getByRole('textbox', { name: m.outgoing.paidField })).toBeVisible();
        await check(page);
      });
    });
  }
}
