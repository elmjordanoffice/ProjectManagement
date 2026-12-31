import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { drawn, expectAccessible, presetLook, signInAs, trpc, trpcStatus, USERS } from './helpers';
import { onProject } from './new-projects';
import { ensureKnowledge } from './knowledge-fixture';
import { moveDay } from './wadi-ghaim';

/**
 * Phase 5a's journeys of sending a closure pack and its answer (docs/closure-and-portfolio.md section 12.3), on
 * Qamar lab results app as its fixture and its knowledge play it, on a database made afresh, with the day pinned
 * to 10 March 2027. Pack 1 is prepared with the go-live photo picked and approved with it included on purpose,
 * as journeys C1 and C2 leave it:
 *
 * - C4: Hana marks it given, the team's tick refused with its reason and the sponsor's allowed; Salma reads it
 *   from Reports and takes the photo through it, while Documents still does not list the photo for
 *   her; Yousef sees nothing of it.
 * - C6: the archive check lists Pack 1 given and unanswered beneath its ten checks; once QLR is archived, the
 *   pack link still serves and Salma reads nothing more; QLR is restored with Salma's access.
 * - C5: on 15 March 2027 Salma returns Pack 1 with comments, handover stays unmet, Hana prepares Pack 2 from it;
 *   Pack 2 approved and given, Salma accepts the handover with one exception, and Report → Stages reads handover as met.
 */
// A journey goes through several people's pages: two minutes for the whole of it. Each check keeps its own ten seconds.
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } } as const;
const PHOTO = 'Go-live day';
let QLR = '';
let PACK = '';
let TOKEN = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, size: keyof typeof SIZES = 'desktop'): Promise<Page> {
  const ctx = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await onProject(page, QLR);
  await signInAs(page, USERS[who].email, at);
  return page;
}

type Offers = { offers: { id: string; packType: string; picked: boolean }[] };
type Pack = { view: 'manager'; version: number; letter: { drafting: boolean } };

/** Prepares a pack (or takes the one given), picks the go-live photo too, and approves it with the photo included on purpose, as Hana. */
async function approvedPack(page: Page, id: string | null, photo: string): Promise<string> {
  const made = id ?? (await trpc<{ id: string }>(page.request, 'closurePack.prepare', { projectId: QLR, partyId: (await trpc<{ parties: { id: string }[] }>(page.request, 'closurePack.card', { projectId: QLR }, 'query')).parties[0]!.id }, 'mutation')).id;
  const offers = await trpc<Offers>(page.request, 'closurePack.offers', { id: made }, 'query');
  // Deputy's letter is drafted as a job just after preparing, which moves the pack's version: pick once it is done.
  await expect.poll(async () => (await trpc<Pack>(page.request, 'closurePack.get', { projectId: QLR, id: made }, 'query')).letter.drafting, { timeout: 30_000 }).toBe(false);
  let pack = await trpc<Pack>(page.request, 'closurePack.get', { projectId: QLR, id: made }, 'query');
  if (!offers.offers.find((o) => o.id === photo)!.picked) {
    await trpc(page.request, 'closurePack.setItems', { id: made, version: pack.version, items: offers.offers.filter((o) => o.picked || o.id === photo).map((o) => ({ type: o.packType, id: o.id })) }, 'mutation');
    pack = await trpc<Pack>(page.request, 'closurePack.get', { projectId: QLR, id: made }, 'query');
  }
  await trpc(page.request, 'closurePack.approve', { id: made, version: pack.version, includeOnPurpose: true }, 'mutation');
  return made;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(300_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.hana.email, null);
  QLR = await ensureKnowledge(page.request);
  await moveDay(page.request, '2027-03-10');
  const photo = (await trpc<{ items: { id: string; title: string }[] }>(page.request, 'archive.items', { projectId: QLR }, 'query')).items.find((i) => i.title === 'Go-live day')!.id;
  PACK = await approvedPack(page, null, photo);
  const link = await trpc<{ ok: true; url: string }>(page.request, 'closurePack.makeLink', { id: PACK, days: 30 }, 'mutation');
  TOKEN = link.url.split('/p/')[1]!;
  await ctx.close();
});

test('C4: Hana marks Pack 1 given with the team refused and the sponsor ticked; Salma reads it and downloads the photo through it; Yousef sees nothing', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  await page.getByRole('button', { name: 'Give it on another day, or to other people' }).click();
  const how = page.getByRole('dialog', { name: 'Who gets it, and when' });
  const readers = how.getByRole('group', { name: 'Who else reads it here' });
  await expect(readers.getByRole('checkbox', { name: /^The team/ })).toBeDisabled();
  await expect(readers.getByText(/^Holds .*payments.* the team doesn’t see$/)).toBeVisible();
  await expect(how.getByRole('checkbox', { name: /^Salma Rahman/ })).toBeChecked();
  await readers.getByRole('checkbox', { name: /^The sponsor/ }).click();
  await expectAccessible(page);
  await how.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Mark as given today' }).click();
  await expect(page.getByRole('heading', { name: 'Qamar Health Cluster has it' })).toBeVisible();
  await expect(page.getByText('Given today. This copy never changes.')).toBeVisible();
  await expect(page.getByText('Their answer is due by 24 March.')).toBeVisible();

  const salma = await open(browser, 'salma', '/report/reports');
  // The pack that waits for her answer is the first thing on Reports, with one button.
  const asked = salma.getByTestId('tile-lead');
  await expect(asked).toContainText('Closure pack 1');
  await asked.getByRole('link', { name: 'Read and answer' }).click();
  // The party gets the one question, by when, and the sheet it was given, and goes back to Reports.
  await expect(salma.getByRole('heading', { name: 'Do you accept the handover?' })).toBeVisible();
  await expect(salma.getByText('Please answer by 24 March.', { exact: true })).toBeVisible();
  const sheet = salma.getByRole('article', { name: 'Handover and acceptance' });
  await expect(sheet.getByText('Approved by Hana Aziz, 10 March 2027')).toBeVisible();
  await expect(sheet.getByRole('checkbox')).toHaveCount(0);
  const download = salma.waitForEvent('download');
  await sheet.getByRole('button', { name: new RegExp(`^${drawn(PHOTO)}`) }).click();
  expect((await download).suggestedFilename()).toMatch(/Go-live day\.jpg$/);
  await expectAccessible(salma);
  await salma.goto('/plan/documents');
  await expect(salma.getByRole('heading', { level: 1, name: /^\d+ files you can open$/ })).toBeVisible();
  await expect(salma.getByRole('listitem').getByRole('link').first()).toBeVisible();
  await expect(salma.getByRole('listitem').getByRole('link', { name: new RegExp(`^${drawn('Go-live day')}`) })).toHaveCount(0);
  // Omar, the sponsor ticked, reads it; Yousef sees nothing of it.
  const omar = await open(browser, 'omar', `/report/stages/closure/${PACK}`);
  await expect(omar.getByRole('article', { name: 'Handover and acceptance' })).toBeVisible();
  await expect(omar.getByText('Do you accept the handover?')).toHaveCount(0);
  const yousef = await open(browser, 'yousef', '/report/stages');
  expect(await trpcStatus(yousef.request, 'closurePack.get', { projectId: QLR, id: PACK }, 'query')).toBe(404);
});

test('C6: the archive check lists Pack 1 awaiting an answer; archived, the link still serves and Salma reads nothing; restored with her access', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages/archive');
  const pack = page.getByRole('list', { name: 'Before it is archived' }).getByRole('listitem').filter({ hasText: 'Closure pack 1 to Qamar Health Cluster' });
  await expect(pack).toContainText('Given 10 March and not answered yet. After archiving, an answer can be recorded only once the project is restored.');
  await expect(page.getByRole('list', { name: 'Links that still open' }).getByRole('listitem').filter({ hasText: 'Closure pack 1 to Qamar Health Cluster' })).toContainText(/Opens until \d+\s\w+/);
  await expectAccessible(page);
  await trpc(page.request, 'archive.archive', { projectId: QLR, note: 'Closing with the handover pack given.' }, 'mutation');
  const anon = await browser.newContext({ viewport: SIZES.desktop, reducedMotion: 'reduce' });
  const reader = await anon.newPage();
  await presetLook(reader, 'en', 'light');
  await reader.goto(`/p/${TOKEN}`);
  await expect(reader.getByRole('heading', { level: 1, name: 'Handover and acceptance' })).toBeVisible();
  const item = reader.waitForEvent('download');
  await reader.getByRole('button', { name: new RegExp(`^${drawn(PHOTO)}`) }).click();
  await item;
  await anon.close();
  const salma = await open(browser, 'salma', '/report/stages');
  expect(await trpcStatus(salma.request, 'closurePack.get', { projectId: QLR, id: PACK }, 'query')).not.toBe(200);
  await trpc(page.request, 'archive.restore', { projectId: QLR, note: 'The handover is still to be answered.', guests: (await trpc<{ guests: { userId: string; name: string }[] }>(page.request, 'archive.restoreSheet', { projectId: QLR }, 'query')).guests.filter((g) => g.name === 'Salma Rahman').map((g) => g.userId), managerId: null }, 'mutation');
});

test('C5: Salma returns Pack 1 with comments, Hana prepares Pack 2 from it, and Salma accepts Pack 2, meeting handover', async ({ browser }) => {
  const hana = await open(browser, 'hana', '/report/stages');
  await moveDay(hana.request, '2027-03-15');
  const salma = await open(browser, 'salma', `/report/stages/closure/${PACK}`);
  await salma.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: 'Return it' }).click();
  await expect(salma.getByRole('button', { name: 'Return the pack' })).toBeDisabled();
  await salma.getByRole('textbox', { name: 'What should change?' }).fill('The user guide has no Arabic edition.');
  await salma.getByRole('button', { name: 'Return the pack' }).click();
  await expect(salma.getByRole('heading', { name: 'You returned the pack' })).toBeVisible();
  await expect(salma.getByText('On 15 March: “The user guide has no Arabic edition.”')).toBeVisible();
  await hana.goto(`/report/stages/closure/${PACK}`);
  await expect(hana.getByRole('heading', { name: 'Returned, with what should change' })).toBeVisible();
  await expect(hana.getByText('The user guide has no Arabic edition.')).toBeVisible();
  await hana.getByRole('button', { name: 'Prepare pack 2' }).click();
  await expect(hana.getByRole('article').getByText('Closure pack 2, 15 March 2027')).toBeVisible();
  const pack2 = hana.url().split('/closure/')[1]!.split('?')[0]!;
  const photo = (await trpc<{ items: { id: string; title: string }[] }>(hana.request, 'archive.items', { projectId: QLR }, 'query')).items.find((i) => i.title === 'Go-live day')!.id;
  await approvedPack(hana, pack2, photo);
  const sent = await trpc<Pack>(hana.request, 'closurePack.get', { projectId: QLR, id: pack2 }, 'query');
  const salmaId = (await trpc<{ people: { id: string }[] }>(hana.request, 'closurePack.sendOptions', { id: pack2 }, 'query')).people[0]!.id;
  await trpc(hana.request, 'closurePack.markSent', { id: pack2, version: sent.version, sentOn: '2027-03-15', share: ['sponsor'], recipients: [salmaId] }, 'mutation');

  await salma.goto(`/report/stages/closure/${pack2}`);
  await salma.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: 'Accept' }).click();
  // Their name and role stand on the certificate before they accept, and what they except is on it as they write it.
  const certificate = salma.getByRole('article', { name: 'Handover and acceptance' });
  await expect(certificate.getByText('Director of digital health')).toBeVisible();
  await salma.getByRole('textbox', { name: 'Exceptions, if any' }).fill('The Arabic user guide follows in April.');
  await expect(certificate.getByText('The Arabic user guide follows in April.')).toBeVisible();
  await expectAccessible(salma);
  await salma.getByRole('button', { name: 'Accept the handover' }).click();
  await expect(salma.getByRole('heading', { name: 'You accepted the handover' })).toBeVisible();
  await expect(certificate.getByText('Exceptions: The Arabic user guide follows in April.')).toBeVisible();
  await hana.goto(`/report/stages/closure/${pack2}`);
  await expect(hana.getByRole('heading', { name: 'Qamar Health Cluster accepted the handover' })).toBeVisible();
  await expect(hana.getByText('With exceptions: “The Arabic user guide follows in April.”')).toBeVisible();
  await hana.goto('/report/stages');
  // Closing tells of the handover once, by its closure pack: which one, for whom, that they accepted it, and when.
  const handover = hana.getByRole('list', { name: 'Closure pack', exact: true });
  await expect(handover.getByText(/^Closure\s+pack\s+2\s+to\s+Qamar\s+Health\s+Cluster$/)).toBeVisible();
  await expect(handover.getByText(/^Accepted\s+in\s+Almodeer\s+on\s+15\s+March\s+2027\s*·\s*Salma\s+Rahman$/)).toBeVisible();
  await expectAccessible(hana);
});
