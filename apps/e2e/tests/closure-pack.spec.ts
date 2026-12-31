import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { USERS, drawn, expectAccessible, expectPage, presetLook, signInAs, trpc, trpcStatus } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge } from './knowledge-fixture';
import { copyLink, fromMore } from './report-delivery';
import { moveDay } from './wadi-ghaim';

/**
 * Phase 5a's journeys of the closure pack (docs/closure-and-portfolio.md section 12.3), on Qamar lab results
 * app as its fixture and its knowledge play it, on a database made afresh, with the day pinned to Wednesday
 * 10 March 2027 and Deputy answering from the hand-written fixtures:
 *
 * - C1: the closure card on QLR for Hana and under QPP's Closing for Layla, none for Yousef; Pack 1 prepared
 *   for Qamar Health Cluster with what it already had in it; the go-live photo added from what it hasn't had;
 *   the certificate and the date to answer by; and on a 390-wide phone, a file left out and put back.
 * - C2: Deputy's hand-written letter, one line kept and two left out; a hand edit; why Go-live was late, in Hana's words;
 *   approval only once each thing that asks is settled, the photo let go on purpose and the payments among them.
 * - C3: the PDF in both languages side by side and the Word file; the pack with its files in one; the pack link
 *   made, opened with no account, a file taken through it, then stopped; and what is copied again is only ever a link
 *   that opens, once one was stopped and once the pack was opened and approved again.
 *
 * They run in order, each building on the one before; closure-answer.spec.ts follows on a database of its own.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;
const PHOTO = 'Go-live day';
/** What our own records say or lack: the managers' alone, never on a paper that goes to a client. */
const OURS = /days late|No payment|Signed copy not held/;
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

test('C1: the closure card for the managers, Pack 1 prepared with what Qamar had, the photo added, and a file left out and put back on a phone', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages');
  // With "Handover done", among Closing's checks.
  await expect(page.getByText(/No\s+closure\s+pack\s+yet\.\s+It\s+is\s+what\s+Qamar\s+Health\s+Cluster\s+receives\s+at\s+the\s+end:\s+what\s+was\s+delivered\s+and\s+accepted,\s+the\s+files\s+handed\s+over,\s+and\s+a\s+certificate\s+to\s+sign\./)).toBeVisible();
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
  await layla.getByRole('link', { name: /^Closing/ }).first().click();
  await expect(layla.getByText(/No\s+closure\s+pack\s+yet\.\s+It\s+is\s+what\s+Qamar\s+Health\s+Cluster\s+receives/)).toBeVisible();
  await layla.context().close();

  await page.getByRole('button', { name: /^Prepare the closure pack/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Closure pack' })).toBeVisible();
  PACK = page.url().split('/closure/')[1]!.split('?')[0]!;
  // The sheet as Qamar will get it: what it had is in it, and everything else waits in its panel.
  const sheet = page.getByRole('article', { name: 'Handover and acceptance' });
  await expect(sheet.getByRole('checkbox', { name: 'User guide' })).toBeChecked();
  await expect(sheet.getByRole('checkbox')).toHaveCount(8);
  // How late Go-live was is said plainly. What our own records lack stands in the notes beside the paper, which the managers alone get, and never on it.
  await expect(sheet.getByText('28 days after its contract date', { exact: true })).toBeVisible();
  await expect(sheet.getByText(OURS).and(page.locator(':not([role="note"] *)'))).toHaveCount(0);
  await expect(page.getByRole('note').getByRole('heading', { name: 'No payment is recorded for 2 requests' })).toBeVisible();
  await expect(sheet.getByText('Clause 4.3', { exact: true })).toBeVisible();
  await expect(sheet.getByText('No work, change request or duty is still open.')).toBeVisible();
  await expect(sheet.getByText('Please answer by 24 March 2027.')).toBeVisible();
  await expect(page.getByText('8 of the project’s 17 files')).toBeVisible();
  // Deputy's words are there before a file is added to what they were written about.
  await expect(page.getByText('What no record bears out was left out of it.')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: 'Add more files' }).click();
  const panel = page.getByRole('dialog', { name: 'Not in the pack' });
  await expect(panel.getByRole('button', { name: /^Put it in Documents/ })).toHaveCount(2);
  await expect(panel.getByRole('button', { name: 'Add Qamar lab results app agreement' })).toBeVisible();
  await expectAccessible(page);
  await panel.getByRole('button', { name: `Add ${PHOTO}` }).click();
  await expect(sheet.getByRole('checkbox', { name: PHOTO })).toBeChecked();
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(sheet.getByRole('checkbox')).toHaveCount(9);
  await expectAccessible(page);

  // On a 390-wide phone each file is a row with its tick. Left out, it can be put straight back.
  const phone = await open(browser, 'hana', `/report/stages/closure/${PACK}`, 'phone');
  await phone.getByRole('checkbox', { name: 'User guide' }).click();
  await expect(phone.getByRole('checkbox', { name: 'User guide' })).toHaveCount(0);
  await phone.getByRole('button', { name: 'Undo' }).click();
  await expect(phone.getByRole('checkbox', { name: 'User guide' })).toBeChecked();
  await expect(phone.getByText('Please answer by 24 March 2027.')).toBeVisible();
  await expectAccessible(phone);
  await phone.context().close();
});

test('the day a client is asked to answer by, set elsewhere while it is being changed here, is shown and stands until it was seen', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  type Pack = { version: number; answerBy: string };
  const stands = () => trpc<Pack>(page.request, 'closurePack.get', { projectId: QLR, id: PACK }, 'query');
  const elsewhere = async (on: string) => trpc(page.request, 'closurePack.setAnswerBy', { id: PACK, version: (await stands()).version, on }, 'mutation');
  const sheet = page.getByRole('article', { name: 'Handover and acceptance' });
  const panel = page.getByRole('dialog', { name: 'When should Qamar Health Cluster answer?' });
  const day = panel.getByRole('textbox', { name: 'The day' });
  const keep = panel.getByRole('button', { name: 'Save', exact: true });

  await fromMore(page, 'Change the day to answer by');
  await day.fill('26 March 2027');
  await elsewhere('2027-03-25');
  await keep.click();
  await expect(panel.getByRole('alert')).toContainText('Someone changed “The day” while you were writing.');
  await expect(panel.getByText(/^Now: 25\sMarch\s2027$/)).toBeVisible();
  await expect(day).toHaveValue('26 March 2027');
  expect((await stands()).answerBy).toBe('2027-03-25');
  // Seen, it can be written over.
  await keep.click();
  await expect(panel).toBeHidden();
  await expect(sheet.getByText(/^Please answer by 26\sMarch\s2027\.$/)).toBeVisible();
  expect((await stands()).answerBy).toBe('2027-03-26');

  // Where the pack has moved on and the day hasn't, one press is enough.
  await fromMore(page, 'Change the day to answer by');
  await day.fill('24 March 2027');
  await elsewhere('2027-03-26');
  await keep.click();
  await expect(panel).toBeHidden();
  await expect(sheet.getByText('Please answer by 24 March 2027.')).toBeVisible();
  expect((await stands()).answerBy).toBe('2027-03-24');
  await page.context().close();
});

test('C2: Deputy’s letter keeps its sentence on Go-live and drops the two resting on the heading alone, a hand edit is marked, and approval waits until what asks is settled', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  const sheet = page.getByRole('article', { name: 'Handover and acceptance' });
  // The photo went in after the words were written, and the page says so. Written again, they stand on the pack as it is.
  await expect(page.getByRole('button', { name: 'Settle 4 things' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'The pack changed after this was written' })).toBeVisible();
  await page.getByRole('button', { name: 'Write it again' }).click();
  await expect(page.getByText('What no record bears out was left out of it.')).toBeVisible({ timeout: 60_000 });
  await expect(sheet.getByText(drawn('Go-live was accepted on 3 November 2026.'))).toBeVisible();
  await expect(page.getByText(drawn('A hand-written test answer, not from Deputy.'))).toBeVisible();
  // The heading licenses no state since the review of Phase 5 (finding 3): neither "hands over" nor the figure is kept.
  await expect(page.getByText('This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.')).toHaveCount(0);
  await expect(page.getByText('The app now serves 14 clinics.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Change it' }).click();
  const letter = page.getByRole('dialog', { name: 'The opening words' });
  await letter.getByRole('textbox', { name: 'Sentence 1' }).fill('Go-live was accepted on 3 November 2026 by Qamar Health Cluster.');
  await letter.getByRole('button', { name: 'Save the words' }).click();
  await expect(sheet.getByText(drawn('Go-live was accepted on 3 November 2026 by Qamar Health Cluster.'))).toBeVisible();
  await expect(page.getByText(drawn('A hand-written test answer, not from Deputy. Hana Aziz changed it.'))).toBeVisible();
  // Why Go-live was late is Hana's to say: it stands under its days, and Qamar reads it.
  await page.getByRole('button', { name: 'Say why' }).click();
  const why = page.getByRole('dialog', { name: 'Why it was late' });
  await why.getByRole('textbox', { name: 'The reason' }).fill('The hosting approval came on 14 October.');
  await expectAccessible(page);
  await why.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(why).toBeHidden();
  await expect(sheet.getByText(drawn('The hosting approval came on 14 October.'))).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change why it was late' })).toBeVisible();
  // What asks stands beside the sheet, one card for each, and the page's action leads to the first of them.
  const approve = page.getByRole('button', { name: 'Approve the pack' });
  await expect(approve).toHaveCount(0);
  await expect(page.getByText('Qamar Health Cluster hasn’t had this one before')).toBeVisible();
  await page.getByRole('button', { name: 'Settle 3 things' }).click();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Go without it' }).click();
  await expect(page.getByRole('button', { name: 'Settle 2 things' })).toBeVisible();
  await page.getByRole('button', { name: 'Give it anyway' }).click();
  await page.getByRole('button', { name: 'None to record' }).click();
  // That nothing goes out yet is said before it is approved, not after.
  await expect(page.getByText('Approving sends nothing. You give it to them next, and can reopen it until then.')).toBeVisible();
  await approve.click();
  await expect(page.getByRole('heading', { name: 'Give it to Qamar Health Cluster' })).toBeVisible();
  await expect(page.getByText('It can’t change now, unless it is reopened.')).toBeVisible();
  await expect(sheet.getByText('Approved by Hana Aziz, 10 March 2027')).toBeVisible();
});

test('C3: the PDF side by side and the Word file, the pack with its files, and the pack link opened with no account, then stopped', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  const taking = page.getByRole('dialog', { name: 'Download the pack' });
  for (const [what, language, ending] of [['The pack as PDF', 'Both, side by side', /\.pdf$/], ['The pack as Word', 'English', /\.docx$/], [/^The pack and its files, in one file/, null, /\.zip$/]] as const) {
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    await taking.getByRole('radio', { name: what }).click();
    if (language) await taking.getByRole('button', { name: language }).click();
    const download = page.waitForEvent('download', { timeout: 60_000 });
    await taking.getByRole('button', { name: 'Download', exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(ending);
    // A file that was taken leaves nothing to do here; the one with everything in it stays to be taken again.
    if (language) await expect(taking).toBeHidden();
  }
  await expect(taking.getByText(/Ready until/)).toBeVisible();
  await expectAccessible(page);
  await taking.getByRole('button', { name: 'Close' }).click();

  await fromMore(page, 'Its links');
  const links = page.getByRole('dialog', { name: 'Links to this pack' });
  await links.getByRole('button', { name: 'Make a link and copy it' }).click();
  const url = (await links.getByTestId('live-link-url').innerText()).trim();
  await expect(links.getByText('Opens until 9 April', { exact: true })).toBeVisible();
  // Opened with no account.
  const anon = await browser.newContext({ viewport: SIZES.desktop, reducedMotion: 'reduce' });
  const reader = await anon.newPage();
  await presetLook(reader, 'en', 'light');
  await reader.goto(new URL(url).pathname);
  await expect(reader.getByRole('heading', { level: 1, name: 'Handover and acceptance' })).toBeVisible();
  await expect(reader.getByRole('heading', { name: 'Please answer by 24 March 2027' })).toBeVisible();
  await expect(reader.getByText('Approved by Hana Aziz, 10 March 2027')).toBeVisible();
  await expect(reader.getByText(drawn('The hosting approval came on 14 October.'))).toBeVisible();
  await expect(reader.getByText('Every opening of this link is counted. Sarab Systems sees how many there were and on which day the last was.')).toBeVisible();
  await expect(reader.getByText(OURS)).toHaveCount(0);
  await expect(reader.getByRole('navigation')).toHaveCount(0);
  await expect(reader.getByRole('checkbox')).toHaveCount(0);
  const item = reader.waitForEvent('download');
  await reader.getByRole('button', { name: new RegExp(`^${drawn(PHOTO)}`) }).click();
  expect((await item).suggestedFilename()).toMatch(/Go-live day\.jpg$/);
  const whole = reader.waitForEvent('download');
  await reader.getByRole('button', { name: 'Download the pack' }).click();
  expect((await whole).suggestedFilename()).toMatch(/\.pdf$/);
  await expectAccessible(reader);
  await page.reload();
  await fromMore(page, 'Its links');
  const before = links.getByRole('list', { name: 'Links made before' });
  await expect(before.getByText('Made on 10 March by Hana Aziz. Opened once, on 10 March.', { exact: true })).toBeVisible();
  await before.getByRole('button', { name: /^Stop/ }).click();
  await expect(before.getByText(/^Stopped/)).toBeVisible();
  await reader.reload();
  // It says that the link was ended and who to ask, and is no page that didn't load, which would offer to try again.
  await expect(reader.getByRole('heading', { level: 1, name: 'This link no longer opens' })).toBeVisible();
  await expect(reader.getByText('Ask Sarab Systems for a new one.', { exact: true })).toBeVisible();
  await expect(reader.getByRole('button', { name: 'Try again' })).toHaveCount(0);

  // A link made on this page is copied again only while it opens: neither once it was stopped, nor once the pack was opened again.
  await links.getByRole('button', { name: 'Close' }).click();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const again = page.getByRole('button', { name: 'Copy the link again', exact: true });
  const second = await copyLink(page, 'Copy the link');
  expect(await copyLink(page, 'Copy the link again')).toBe(second);
  await fromMore(page, 'Its links');
  await before.getByRole('button', { name: /^Stop/ }).click();
  await expect(before.getByText(/^Stopped/)).toHaveCount(2);
  await links.getByRole('button', { name: 'Close' }).click();
  await expect(again).toHaveCount(0);
  const third = await copyLink(page, 'Copy the link');
  await fromMore(page, 'Reopen it');
  // Opened again it keeps what it was told of the file they never had, and asks only for the signed copy that still isn't here and whether
  // a payment came in.
  await expect(page.getByRole('button', { name: 'Settle 2 things' })).toBeVisible();
  await expect(page.getByText('Qamar Health Cluster hasn’t had this one before')).toHaveCount(0);
  await page.getByRole('button', { name: 'Go without it' }).click();
  await page.getByRole('button', { name: 'None to record' }).click();
  await page.getByRole('button', { name: 'Approve the pack' }).click();
  await expect(page.getByRole('heading', { name: 'Give it to Qamar Health Cluster' })).toBeVisible();
  await expect(again).toHaveCount(0);
  const fourth = await copyLink(page, 'Copy the link');
  expect(new Set([url, second, third, fourth]).size).toBe(4);
  for (const gone of [second, third]) {
    await reader.goto(new URL(gone).pathname);
    await expect(reader.getByRole('heading', { level: 1, name: 'This link no longer opens' })).toBeVisible();
  }
  await reader.goto(new URL(fourth).pathname);
  await expect(reader.getByRole('heading', { level: 1, name: 'Handover and acceptance' })).toBeVisible();
  await anon.close();
});
