import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO, USERS, ensureReading, heading, prepareContractWork, prepareKickoff, preparePlanSet, presetLook, signInAs, trpc } from './helpers';

/** Automated accessibility checks (WCAG 2.2 AA rules in axe) on every screen, in both languages and appearances. */
async function check(page: Page) {
  // Sheets fade in over a moment, and a page can be visible before that ends; text caught mid-fade reads as low
  // contrast, so axe waits until every animation that ends has ended (a spinner turns for as long as it shows).
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
}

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
let briefId = '';
/** The contract's dates and money (gate 3a): a delivery waiting for the client, and a payment request in each state. */
let work: Awaited<ReturnType<typeof prepareContractWork>>;
const REPORT = 'Send the Client a written progress report';

/** The words of the gate 3a checks that differ by language; facts and titles from the contract stay as written. */
const W = {
  en: {
    actionsFor: `Actions for ${REPORT}`,
    changeRule: 'Change the rule',
    editTitle: `Change the rule for “${REPORT}”`,
    markDone: 'Mark done',
    markTitle: `Mark “${REPORT}” done`,
    aboutContract: 'About the contract',
    change: 'Change',
    fromClause: 'Add a date from a clause',
    accept: (task: string) => `Accept: ${task}`,
    acceptTitle: (task: string) => `Accept ${task}`,
    waiting: 'Waiting for your answer',
    status: 'Status',
    markSent: 'Mark as sent',
    markSentTitle: /^Mark .+ as sent$/,
    delivery: 'Delivery and acceptance',
    deputyLog: 'What Deputy did',
    sent: 'Sent',
  },
  ar: {
    actionsFor: `إجراءات ${REPORT}`,
    changeRule: 'عدّل القاعدة',
    editTitle: `تعديل قاعدة «${REPORT}»`,
    markDone: 'وسمه بأنه تمّ',
    markTitle: `وسم «${REPORT}» بأنه تمّ`,
    aboutContract: 'عن العقد',
    change: 'عدّل',
    fromClause: 'أضف موعدًا من بند',
    accept: (task: string) => `اقبل: ${task}`,
    acceptTitle: (task: string) => `قبول ${task}`,
    waiting: 'بانتظار ردّك',
    status: 'الحالة',
    markSent: 'سِمه بأنه أُرسل',
    markSentTitle: /^وسم .+ بأنه أُرسل$/,
    delivery: 'التسليم والقبول',
    deputyLog: 'ما فعله النائب',
    sent: 'المُرسَلة',
  },
} as const;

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
  work = await prepareContractWork(page.request);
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
        await signInAs(page, USERS.layla.email, '/commitments');
        await page.getByRole('button', { name: new RegExp(SDD) }).first().click();
        await expect(page.getByRole('dialog', { name: SDD })).toBeVisible();
        await check(page);
      });

      test('a team member’s check-ins', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/tasks?view=mine');
        await expect(page.getByRole('region', { name: locale === 'en' ? 'How sure are you?' : 'ما مدى ثقتك؟' })).toBeVisible();
        await check(page);
      });

      test('the contract dates with a rule open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: W[locale].actionsFor }).first().click();
        await page.getByRole('menuitem', { name: W[locale].changeRule }).click();
        await expect(page.getByRole('dialog', { name: W[locale].editTitle })).toBeVisible();
        await check(page);
      });

      test('the contract dates with a mark open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: W[locale].actionsFor }).first().click();
        await page.getByRole('menuitem', { name: W[locale].markDone }).click();
        await expect(page.getByRole('dialog', { name: W[locale].markTitle })).toBeVisible();
        await check(page);
      });

      test('About the contract', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: W[locale].aboutContract, exact: true }).click();
        const about = page.getByRole('dialog', { name: W[locale].aboutContract });
        await expect(about.getByRole('button', { name: W[locale].change, exact: true })).toBeVisible();
        await check(page);
        // The project manager's choices, every candidate with its quote.
        await about.getByRole('button', { name: W[locale].change, exact: true }).click();
        await expect(about.getByRole('radio').first()).toBeVisible();
        await check(page);
      });

      test('the clause picker', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/commitments?view=dates');
        await page.getByRole('button', { name: W[locale].fromClause }).click();
        await expect(page.getByRole('dialog', { name: W[locale].fromClause }).getByRole('listitem').first()).toBeVisible();
        await check(page);
      });

      test('a delivery and its acceptance in the task panel', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/plan');
        await page.getByRole('button', { name: new RegExp(`: ${work.waitingTask}$`) }).first().click();
        await expect(page.getByRole('dialog', { name: work.waitingTask }).getByText(W[locale].delivery)).toBeVisible();
        await check(page);
      });

      test('the client’s acceptance, with the answer open', async ({ page }) => {
        await signInAs(page, USERS.salma.email, '/overview');
        await expect(page.getByRole('region', { name: W[locale].waiting })).toBeVisible();
        await check(page);
        await page.getByRole('button', { name: W[locale].accept(work.waitingTask) }).click();
        await expect(page.getByRole('dialog', { name: W[locale].acceptTitle(work.waitingTask) })).toBeVisible();
        await check(page);
      });

      for (const state of ['draft', 'approved', 'sent'] as const) {
        test(`a payment request, ${state}`, async ({ page }) => {
          await signInAs(page, USERS.layla.email, `/documents/outgoing/${work.documents[state]}`);
          await expect(page.getByRole('heading', { level: 2, name: W[locale].status })).toBeVisible();
          await check(page);
        });
      }

      test('a payment request with Mark as sent open', async ({ page }) => {
        await signInAs(page, USERS.layla.email, `/documents/outgoing/${work.documents.approved}`);
        await page.getByRole('button', { name: W[locale].markSent }).click();
        await expect(page.getByRole('dialog', { name: W[locale].markSentTitle })).toBeVisible();
        await check(page);
      });

      test('the sent documents and a sent payment request, as a reader it was shared with', async ({ page }) => {
        await signInAs(page, USERS.yousef.email, '/documents?view=sent');
        const sent = page.getByRole('list', { name: W[locale].sent });
        await expect(sent.getByRole('listitem').first()).toBeVisible();
        await check(page);
        await page.goto(`/documents/outgoing/${work.documents.sent}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await check(page);
      });

      test('what Deputy did', async ({ page }) => {
        await signInAs(page, USERS.layla.email, '/overview');
        await expect(heading(page, locale === 'en' ? 'Overview' : 'نظرة عامة')).toBeVisible();
        await page.keyboard.press('Control+j');
        await expect(page.getByRole('region', { name: W[locale].deputyLog }).getByRole('listitem').first()).toBeVisible();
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
