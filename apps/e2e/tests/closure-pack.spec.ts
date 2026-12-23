import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { expectAccessible, expectPage, presetLook, signInAs, trpc, trpcStatus, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge } from './knowledge-fixture';
import { moveDay } from './wadi-ghaim';

/**
 * Phase 5a's journeys of the closure pack (docs/closure-and-portfolio.md section 12.3), on Qamar lab results
 * app as its fixture and its knowledge play it, on a database made afresh, with the day pinned to Wednesday
 * 10 March 2027 and Deputy answering from the hand-written fixtures:
 *
 * - C1: the closure card on QLR for Hana and under QPP's Closing for Layla, none for Yousef; Pack 1 prepared
 *   for Qamar Health Cluster with what it already had ticked; the go-live photo picked and flagged; the
 *   document's sections and the date to answer by; on a 390-wide phone, the list of toggles.
 * - C2: Deputy's hand-written letter, kept 1 and dropped 2; a hand edit; approval refused until "Include these
 *   on purpose", then given.
 * - C3: the PDF in both languages side by side and the Word file; the package; the pack link made, opened with
 *   no account, an item downloaded, then stopped.
 *
 * They run in order, each building on the one before; closure-answer.spec.ts follows on a database of its own.
 */
test.describe.configure({ mode: 'serial' });

const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;
const PHOTO = 'The results screen at the first clinic on go-live day.';
let QLR = '';
let PACK = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, size: keyof typeof SIZES = 'desktop', project = QLR): Promise<Page> {
  const ctx = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await onProject(page, project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.hana.email, null);
  QLR = await ensureKnowledge(page.request);
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

test('C1: the closure card for the managers, Pack 1 prepared with what Qamar had, the photo picked and flagged, and the document', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages');
  // In "Handover done", among Closing's checks.
  const handover = (on: Page) => on.getByRole('listitem').filter({ hasText: 'Handover done' }).first();
  await expect(handover(page)).toContainText(/No\s+closure\s+pack\s+yet\.\s+It\s+is\s+what\s+Qamar\s+Health\s+Cluster\s+receives\s+at\s+the\s+end:\s+what\s+was\s+delivered\s+and\s+accepted,\s+the\s+files\s+handed\s+over,\s+and\s+a\s+certificate\s+to\s+sign\./);
  await expectAccessible(page);
  // Yousef, Omar and Salma are offered no pack, and a direct call to prepare is refused.
  for (const who of ['yousef', 'omar', 'salma'] as const) {
    const other = await open(browser, who, '/report/stages');
    await expectPage(other, 'Stages');
    await expect(other.getByRole('group', { name: 'The project’s stages' })).toBeVisible();
    await expect(other.getByText(/closure\s+pack\s+yet/)).toHaveCount(0);
    await expect(other.getByRole('button', { name: /closure pack/i })).toHaveCount(0);
    expect(await trpcStatus(other.request, 'closurePack.prepare', { projectId: QLR, partyId: '01a2309e-0000-7000-8000-000000000000' }, 'mutation')).toBe(403);
    await other.context().close();
  }
  // QPP offers the same under Closing, since no space is locked by stage.
  const qpp = (await trpc<{ id: string; code: string }[]>(page.request, 'projects.list', undefined, 'query')).find((p) => p.code === 'QPP')!.id;
  const layla = await open(browser, 'layla', '/report/stages', 'desktop', qpp);
  await layla.getByRole('button', { name: /^Closing/ }).first().click();
  await expect(handover(layla)).toContainText(/No\s+closure\s+pack\s+yet\.\s+It\s+is\s+what\s+Qamar\s+Health\s+Cluster\s+receives/);
  await layla.context().close();

  await handover(page).getByRole('button', { name: /^Prepare the closure pack/ }).click();
  await expect(page.getByTestId('pack-sentence')).toHaveText('8 items and 1 milestone for Qamar Health Cluster; ready for approval.');
  PACK = page.url().split('/closure/')[1]!.split('?')[0]!;
  const items = page.getByTestId('pack-items');
  await expect(items.getByRole('checkbox', { name: 'Hand over User guide' })).toHaveAttribute('aria-checked', 'true');
  await expect(items.getByRole('checkbox', { name: 'Hand over Qamar lab results app agreement' })).toHaveAttribute('aria-checked', 'false');
  await expect(items.getByRole('button', { name: 'Keep it in the archive first' })).toHaveCount(2);
  await items.getByRole('checkbox', { name: `Hand over ${PHOTO}` }).click();
  await expect(page.getByTestId('pack-sentence')).toHaveText('9 items and 1 milestone for Qamar Health Cluster; 1 flag to settle before approval.');
  await expect(items.getByText('Not shared with Qamar Health Cluster before.')).toBeVisible();
  const doc = page.getByTestId('pack-document-en');
  await expect(doc.getByText('Go-live: due 30 September 2026 (Clause 4.3); done on 28 October 2026; accepted in Almodeer on 3 November 2026 · Salma Rahman.')).toBeVisible();
  await expect(doc.getByText('Nothing is still open between Qamar Health Cluster and us.')).toBeVisible();
  await expect(doc.getByText('Please answer by 24 March 2027.')).toBeVisible();
  await expectAccessible(page);

  // On a 390-wide phone, "What goes in" is a list of toggles, and the document the second view.
  const phone = await open(browser, 'hana', `/report/stages/closure/${PACK}`, 'phone');
  await expect(phone.getByRole('switch', { name: `Hand over ${PHOTO}` })).toBeChecked();
  await phone.getByRole('radio', { name: 'The document' }).click();
  await expect(phone.getByText('Please answer by 24 March 2027.')).toBeVisible();
  await expectAccessible(phone);
});

test('C2: Deputy’s letter keeps its sentence on Go-live and drops the two resting on the heading alone, a hand edit is marked, and approval waits for "Include these on purpose"', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  const doc = page.getByTestId('pack-document-en');
  await expect(doc.getByText('Kept 1, dropped 2')).toBeVisible({ timeout: 30_000 });
  await expect(doc.getByText('Go-live was accepted in Almodeer on 3 November 2026.')).toBeVisible();
  await expect(doc.getByText('A hand-written test answer, not from Deputy')).toBeVisible();
  // The heading licenses no state since the review of Phase 5 (finding 3): neither "hands over" nor the figure is kept.
  await expect(doc.getByText('This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.')).toHaveCount(0);
  await expect(doc.getByText('The app now serves 14 clinics.')).toHaveCount(0);
  await doc.getByRole('button', { name: 'Edit' }).click();
  const letter = page.getByRole('dialog');
  await letter.getByRole('textbox', { name: 'Sentence 1' }).fill('Go-live was accepted in Almodeer on 3 November 2026 by Qamar Health Cluster.');
  await letter.getByRole('button', { name: 'Save' }).click();
  await expect(doc.getByText('Edited by Hana Aziz')).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).first().click();
  const approve = page.getByRole('dialog');
  await expect(approve.getByText(`Flagged: ${PHOTO}`)).toBeVisible();
  await expect(approve.getByRole('button', { name: 'Approve' })).toBeDisabled();
  await expectAccessible(page);
  await approve.getByRole('switch', { name: 'Include these on purpose' }).click();
  await approve.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByTestId('pack-sentence')).toHaveText('Approved on 10 March 2027; export it or make a link, send it, then mark it sent.');
});

test('C3: the PDF side by side and the Word file, the package, and the pack link opened with no account, then stopped', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  for (const [format, language, ending] of [['PDF', 'Both side by side', /\.pdf$/], ['Word', 'English', /\.docx$/]] as const) {
    await page.getByRole('button', { name: 'Export' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('radio', { name: format }).click();
    await sheet.getByRole('radio', { name: language }).click();
    const download = page.waitForEvent('download');
    await sheet.getByRole('button', { name: 'Download' }).click();
    expect((await download).suggestedFilename()).toMatch(ending);
  }
  await page.getByRole('button', { name: 'Download the package' }).click();
  const pkg = page.getByRole('dialog');
  await pkg.getByRole('button', { name: 'Build the package' }).click();
  await expect(pkg.getByText(/Ready until/)).toBeVisible({ timeout: 60_000 });
  const zip = page.waitForEvent('download');
  await pkg.getByRole('button', { name: 'Download' }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await pkg.getByRole('button', { name: 'Close' }).last().click();

  await page.getByRole('button', { name: 'Make a link' }).click();
  const link = page.getByRole('dialog');
  await link.getByRole('button', { name: 'Make the link' }).click();
  const url = (await link.getByTestId('pack-link-url').textContent())!;
  await expect(link.getByText('Expires on 9 April 2027')).toBeVisible();
  // Opened with no account.
  const anon = await browser.newContext({ viewport: SIZES.desktop, reducedMotion: 'reduce' });
  const reader = await anon.newPage();
  await presetLook(reader, 'en', 'light');
  await reader.goto(new URL(url).pathname);
  await expect(reader.getByRole('heading', { level: 1, name: 'Handover and acceptance from Sarab Systems to Qamar Health Cluster.' })).toBeVisible();
  await expect(reader.getByText('Approved by Hana Aziz on 10 March 2027. This is the approved version, and it does not change.')).toBeVisible();
  await expect(reader.getByRole('list').first().getByRole('listitem')).toHaveCount(9);
  const item = reader.waitForEvent('download');
  await reader.getByRole('button', { name: `Download ${PHOTO}` }).click();
  expect((await item).suggestedFilename()).toMatch(/Go-live day\.jpg$/);
  await expectAccessible(reader);
  await link.getByRole('button', { name: 'Close' }).last().click();
  await page.getByRole('button', { name: 'Make a link' }).click();
  const history = page.getByRole('dialog');
  await expect(history.getByText(/opened once, last on 10 March 2027\.$/)).toBeVisible();
  await history.getByRole('button', { name: 'Stop the link' }).click();
  await expect(history.getByText(/^Stopped on/)).toBeVisible();
  await reader.reload();
  await expect(reader.getByText('This link has expired or is no longer available. Ask Sarab Systems for a new one.')).toBeVisible();
  await anon.close();
});
