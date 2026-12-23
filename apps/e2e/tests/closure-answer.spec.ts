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
 * - C4: Hana marks it sent, the team's tick refused with its reason and the sponsor's allowed; Salma reads it
 *   from Reports → Sent and downloads the photo through it, while Documents still does not list the photo for
 *   her; Yousef sees nothing of it.
 * - C6: the archive check lists Pack 1 sent and unanswered beneath its ten checks; once QLR is archived, the
 *   pack link still serves and Salma reads nothing more; QLR is restored with Salma's access.
 * - C5: on 15 March 2027 Salma returns Pack 1 with comments, handover stays unmet, Hana prepares Pack 2 from it;
 *   Pack 2 approved and sent, Salma accepts the handover, and Report → Stages reads handover as met.
 */
test.describe.configure({ mode: 'serial' });

const SIZES = { phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } } as const;
const PHOTO = 'The results screen at the first clinic on go-live day.';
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

test('C4: Hana marks Pack 1 sent with the team refused and the sponsor ticked; Salma reads it and downloads the photo through it; Yousef sees nothing', async ({ browser }) => {
  const page = await open(browser, 'hana', `/report/stages/closure/${PACK}`);
  await page.getByRole('button', { name: 'Mark as sent' }).first().click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Holds payments, which the team does not see.')).toBeVisible();
  await expect(sheet.getByRole('switch', { name: 'Salma Rahman' })).toBeChecked();
  await sheet.getByRole('switch', { name: 'The sponsor' }).click();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Mark as sent' }).click();
  await expect(page.getByTestId('pack-sentence')).toHaveText('Sent to Qamar Health Cluster on 10 March 2027; an answer is asked by 24 March 2027.');

  const salma = await open(browser, 'salma', '/report/reports?view=sent');
  await salma.getByRole('link', { name: /Closure pack 1 to Qamar Health Cluster/ }).click();
  // The party reads who handed it over and by when to answer, and goes back to Reports → Sent.
  await expect(salma.getByTestId('pack-sentence')).toHaveText('Sarab Systems handed this over on 10 March 2027; please answer by 24 March 2027.');
  await expect(salma.getByText('Awaiting your answer', { exact: true })).toBeVisible();
  await expect(salma.getByTestId('pack-answer')).toBeVisible();
  const download = salma.waitForEvent('download');
  await salma.getByRole('button', { name: `Download ${PHOTO}` }).click();
  expect((await download).suggestedFilename()).toMatch(/Go-live day\.jpg$/);
  await expectAccessible(salma);
  await salma.goto('/plan/documents');
  await expect(salma.getByRole('heading', { level: 1, name: /^\d+ files you can open$/ })).toBeVisible();
  await expect(salma.getByRole('listitem').getByRole('link').first()).toBeVisible();
  await expect(salma.getByRole('listitem').getByRole('link', { name: new RegExp(`^${drawn('Go-live day')}`) })).toHaveCount(0);
  // Omar, the sponsor ticked, reads it; Yousef sees nothing of it.
  const omar = await open(browser, 'omar', `/report/stages/closure/${PACK}`);
  await expect(omar.getByTestId('pack-sentence')).toBeVisible();
  const yousef = await open(browser, 'yousef', '/report/stages');
  expect(await trpcStatus(yousef.request, 'closurePack.get', { projectId: QLR, id: PACK }, 'query')).toBe(404);
});

test('C6: the archive check lists Pack 1 awaiting an answer; archived, the link still serves and Salma reads nothing; restored with her access', async ({ browser }) => {
  const page = await open(browser, 'hana', '/report/stages/archive');
  await expect(page.getByTestId('archive-pack-line')).toHaveText(
    'Closure pack 1 to Qamar Health Cluster was sent on 10 March 2027 and has no answer yet. Once the project is archived, recording one needs it restored.',
  );
  await expect(page.getByText(/^Closure pack 1 to Qamar Health Cluster, until/)).toBeVisible();
  await expectAccessible(page);
  await trpc(page.request, 'archive.archive', { projectId: QLR, note: 'Closing with the handover pack sent.' }, 'mutation');
  const anon = await browser.newContext({ viewport: SIZES.desktop, reducedMotion: 'reduce' });
  const reader = await anon.newPage();
  await presetLook(reader, 'en', 'light');
  await reader.goto(`/p/${TOKEN}`);
  await expect(reader.getByRole('heading', { level: 1, name: 'Handover and acceptance from Sarab Systems to Qamar Health Cluster.' })).toBeVisible();
  const item = reader.waitForEvent('download');
  await reader.getByRole('button', { name: `Download ${PHOTO}` }).click();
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
  await salma.getByRole('button', { name: 'Return it with comments' }).click();
  const back = salma.getByRole('dialog');
  await back.getByRole('textbox', { name: 'What should change' }).fill('The user guide has no Arabic edition.');
  await back.getByRole('button', { name: 'Return it with comments' }).click();
  await expect(salma.getByTestId('pack-sentence')).toHaveText('Returned on 15 March 2027 · Qamar Health Cluster: The user guide has no Arabic edition.');
  await hana.goto(`/report/stages/closure/${PACK}`);
  await expect(hana.getByTestId('pack-sentence')).toHaveText('Returned on 15 March 2027 · Qamar Health Cluster: The user guide has no Arabic edition.');
  await hana.getByRole('button', { name: 'Prepare a new pack from this one' }).click();
  await expect(hana.getByTestId('pack-sentence')).toHaveText('9 items and 1 milestone for Qamar Health Cluster; 1 flag to settle before approval.');
  const pack2 = hana.url().split('/closure/')[1]!.split('?')[0]!;
  const photo = (await trpc<{ items: { id: string; title: string }[] }>(hana.request, 'archive.items', { projectId: QLR }, 'query')).items.find((i) => i.title === 'Go-live day')!.id;
  await approvedPack(hana, pack2, photo);
  const sent = await trpc<Pack>(hana.request, 'closurePack.get', { projectId: QLR, id: pack2 }, 'query');
  const salmaId = (await trpc<{ people: { id: string }[] }>(hana.request, 'closurePack.sendOptions', { id: pack2 }, 'query')).people[0]!.id;
  await trpc(hana.request, 'closurePack.markSent', { id: pack2, version: sent.version, sentOn: '2027-03-15', share: ['sponsor'], recipients: [salmaId] }, 'mutation');

  await salma.goto(`/report/stages/closure/${pack2}`);
  await salma.getByRole('button', { name: 'Accept the handover' }).first().click();
  const accept = salma.getByRole('dialog');
  await expectAccessible(salma);
  await accept.getByRole('button', { name: 'Accept the handover' }).click();
  await expect(salma.getByTestId('pack-sentence')).toHaveText('Accepted in Almodeer on 15 March 2027 · Salma Rahman.');
  await hana.goto(`/report/stages/closure/${pack2}`);
  await expect(hana.getByTestId('pack-sentence')).toHaveText('Accepted in Almodeer on 15 March 2027 · Salma Rahman.');
  await hana.goto('/report/stages');
  await expect(hana.getByText('Closure pack accepted on 15 March 2027 · Qamar Health Cluster')).toBeVisible();
  await expectAccessible(hana);
});
