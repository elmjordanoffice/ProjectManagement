import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, confirmFacts, confirmRegisters, drawn, ensureReading, expectAccessible, heading, mainNav, notShared, presetLook, signInAs, startRegisters, trpc, trpcRefusal, USERS } from './helpers';
import { onProject } from './new-projects';
import { B1_TITLE, B2_TITLE, B3_TITLE, ensureBenefits, VALUES_FILE } from './benefits-fixture';
import { moveDay } from './wadi-ghaim';

/** A benefit's name as its pages say it, without the full stop it was written with. */
const named = (title: string) => title.replace(/\.$/, '');
const [B1, B2, B3] = [named(B1_TITLE), named(B2_TITLE), named(B3_TITLE)];

/** Words as they stand on a page: a day keeps its parts on one line, a hyphen its word, and facts are parted by a dot. */
const words = (say: string, end = '') => new RegExp(`${say.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll(' · ', '\\s*·\\s*').replaceAll(' … ', '.*').replaceAll(' ', '\\s+').replaceAll('-', '-\u2060?')}${end}`);

/** A row of a benefit's history, by the period it is for. */
const valueOf = (page: Page, period: string) => page.getByRole('list', { name: 'Where each value came from' }).getByRole('listitem').filter({ hasText: new RegExp(`^\\s*${words(period).source}`) });
/** How it is measured, by what each line is of. */
const measureOf = (page: Page, of: string) => page.getByRole('list', { name: 'How it is measured' }).getByRole('listitem').filter({ hasText: of });
/** A benefit's own page, which its name heads. */
const titled = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
/** How it stands, under its name. */
const stands = (page: Page, said: string | RegExp) => page.getByRole('main').getByText(said, typeof said === 'string' ? { exact: true } : {}).first();

/**
 * Phase 5b's journeys, benefits after go-live (docs/closure-and-portfolio.md section 12.3, journeys M1 to
 * M5; gate items 13 to 19), on Qamar lab results app as its fixtures play it, its benefits included, on
 * Wednesday 10 March 2027:
 *
 * - M1: Benefits answers "One benefit is short of its target" over each benefit before and after against its
 *   target, on a phone, a tablet and a desktop, with its figures in words; B1's page opens on how far there is to go, says
 *   where each value came from and how it is measured, set on 20 October 2026 by Hana Aziz; Hana changes where
 *   the values come from, which then reads her name and the day. Yousef Karim reads no benefit; Omar Saleh
 *   and Yousef are offered no way to change how it is measured, and a direct call is refused.
 * - M2: on 10 March every month of B1 that has ended holds a value, so its page offers "Correct a value" and
 *   Benefits says when March's can be recorded; March 2027 is not offered and a direct call is refused;
 *   November's second value is a correction, with a reason, and both stay in the history.
 * - M3: B3 is too early to say, one value of three; B2 reached its target and is marked as met, and asks for no value;
 *   "Stop measuring" without a reason is refused; the Qamar patient portal's benefits wait for go-live and
 *   draw no value.
 * - M4: Hana undoes the fixture's import, imports the values file again (4 rows, 2 to record, B4 no benefit
 *   of QLR, April 2027 not ended) and again (each value already recorded, nothing new).
 * - M5: on 2 April 2027, Omar's home asks for B1's March value and Hana's Today for B3's; recording clears each.
 * - M6: the pages pass axe in Arabic and dark; the import's example month reads 2027-02, as it is typed.
 * - M7: two people change how B1 is measured at once: the second is told what stands before theirs takes its place.
 */
// In order, one worker; a journey that fails does not hold back those after it, which start from the fixtures as played.
test.describe.configure({ mode: 'default' });

let QLR = '';
let ids: Record<'B1' | 'B2' | 'B3', string>;

async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { project?: string; viewport?: { width: number; height: number } } = {}): Promise<Page> {
  const ctx = await browser.newContext({ viewport: opts.viewport ?? { width: 1440, height: 900 }, reducedMotion: 'reduce', hasTouch: (opts.viewport?.width ?? 1440) < 600 });
  const page = await ctx.newPage();
  await presetLook(page, 'en', 'light');
  await onProject(page, opts.project ?? QLR);
  await signInAs(page, USERS[who].email, at);
  return page;
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(600_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const played = await ensureBenefits(page.request);
  QLR = played.project;
  ids = played.benefits;
  await ctx.close();
});

test('M1: Benefits answers first at three widths, with each benefit’s figures in words; B1’s page says where each value came from and who set how it is measured; Hana changes where its values come from', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/scope?view=benefits');
  await expect(page.getByRole('heading', { level: 1, name: 'One benefit is short of its target' })).toBeVisible();
  // A tile for each: its name, how it stands, and how much of the way to its target it has come.
  for (const [benefit, stands] of [[B1, 'Short of its target'], [B2, 'Met'], [B3, 'Too early to say, 1 value of 3']] as const) {
    await expect(page.getByRole('heading', { level: 2, name: benefit })).toBeVisible();
    await expect(page.getByText(stands, { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: `Open ${benefit}` })).toBeVisible();
  }
  const drawing = page.getByRole('img', { name: new RegExp(`^${B1}: Short of its target`) });
  await expect(drawing).toHaveAccessibleName(words('2,350 calls in February, 4,200 before, Target 1,500 by 30 April', '$'));
  await expectAccessible(page);
  // Up to six benefits have a tile each, which says in words what the list of a longer page says of it, and opens the same page.
  // More of them are drawn on one scale, and "Show as a list" stands under that alone.
  const tileOf = (benefit: string) => page.getByTestId('tile').filter({ has: page.getByRole('heading', { level: 2, name: benefit }) });
  await expect(page.getByTestId('tile').filter({ has: page.getByRole('link', { name: /^Open / }) })).toHaveCount(3);
  for (const said of ['2,350', 'calls in February', '4,200 before', 'Target 1,500 by 30 April']) await expect(tileOf(B1)).toContainText(words(said));
  // Drawn for the width it has.
  for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }]) {
    const at = await open(browser, 'hana', '/plan/scope?view=benefits', { viewport });
    await expect(at.getByRole('img', { name: new RegExp(`^${B1}: Short of its target`) })).toBeVisible();
    await expectAccessible(at);
    await at.goto(`/plan/scope/benefits/${ids.B1}`);
    await expect(titled(at, B1)).toBeVisible();
    await expect(stands(at, '850 to go by 30 April')).toBeVisible();
    await expect(at.getByRole('img', { name: words('February: 2,350 calls; Target 1,500 calls by 30 April', '$') })).toBeVisible();
    await expectAccessible(at);
    await at.context().close();
  }

  await page.goto('/plan/scope?view=benefits');
  await page.getByRole('link', { name: `Open ${B1}` }).click();
  await expect(titled(page, B1)).toBeVisible();
  await expect(stands(page, '850 to go by 30 April')).toBeVisible();
  await expect(page.getByRole('img', { name: 'September 2026, before: 4,200 calls; November 2026: 3,900 calls; December 2026: 3,100 calls; January: 2,600 calls; February: 2,350 calls; Target 1,500 calls by 30 April' })).toBeVisible();
  await expect(valueOf(page, 'November 2026')).toContainText(words('Recorded on 3 December 2026 · Omar Saleh'));
  await expect(valueOf(page, 'February')).toContainText(words('Imported on 4 March from … Hana Aziz'));
  await expect(measureOf(page, 'What is counted')).toContainText('calls a month');
  await expect(measureOf(page, 'Better when')).toContainText('Lower');
  await expect(measureOf(page, 'Read from')).toContainText('Qamar’s monthly call centre report');
  // Who set the fields and when is said once for the seven set together.
  await expect(page.getByText(words('Set on 20 October 2026 · Hana Aziz', '$')).filter({ visible: true })).toHaveCount(1);
  await expectAccessible(page);
  // Hana changes where the values come from: that then reads the day and her name.
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'How it is measured' });
  await sheet.getByRole('textbox', { name: 'Where the figures come from' }).fill('Qamar’s call centre dashboard');
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(measureOf(page, 'Read from')).toContainText(words('Set on 10 March · Hana Aziz … Qamar’s call centre dashboard'));
  await expect(page.getByText(words('The rest set on 20 October 2026 · Hana Aziz'))).toBeVisible();
  // Yousef reads no benefit; Omar and Yousef are offered no way to change how it is measured, and a direct call is refused.
  const yousef = await open(browser, 'yousef', `/plan/scope/benefits/${ids.B1}`);
  await expect(yousef.getByRole('heading', { level: 1, name: 'Benefit', exact: true })).toBeVisible();
  await expect(notShared(yousef)).toBeVisible();
  await expect(yousef.getByText(B1)).toHaveCount(0);
  expect((await trpc<{ benefits: unknown[] }>(yousef.request, 'benefits.list', { projectId: QLR }, 'query')).benefits).toEqual([]);
  const omar = await open(browser, 'omar', `/plan/scope/benefits/${ids.B1}`);
  await expect(titled(omar, B1)).toBeVisible();
  await expect(omar.getByRole('heading', { level: 2, name: 'How it is measured' })).toBeVisible();
  await expect(omar.getByRole('button', { name: 'Change', exact: true })).toHaveCount(0);
  for (const who of [yousef, omar]) {
    const refusal = await trpcRefusal(who.request, 'benefits.setMeasure', { id: ids.B1, version: 1, change: { unit: 'calls' } }, 'mutation');
    expect(refusal.status).toBeGreaterThanOrEqual(403);
  }
});

test('M2: every month of B1 holds a value, so Omar is told when March’s can be recorded; March refused; November’s second value is a correction with its reason, both kept', async ({ browser }) => {
  const page = await open(browser, 'omar', '/plan/scope?view=benefits');
  await expect(page.getByRole('listitem').filter({ hasText: 'values can be recorded' }).first()).toContainText(words('March’s values can be recorded'));
  await page.goto(`/plan/scope/benefits/${ids.B1}`);
  await expect(stands(page, '850 to go by 30 April')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Record / })).toHaveCount(0);
  expect(await trpcRefusal(page.request, 'benefits.recordValue', { id: ids.B1, kind: 'value', for: '2027-03-31', value: '2200' }, 'mutation')).toEqual({ status: 400, message: 'periodNotEnded' });
  await page.getByRole('button', { name: 'Correct a value' }).click();
  const correcting = page.getByRole('dialog', { name: 'Correct a value' });
  await correcting.getByRole('button', { name: 'Month: February' }).click();
  const months = page.getByRole('menu', { name: 'Month' }).getByRole('menuitemradio');
  await expect(months).toHaveText(['February', 'January', 'December 2026', 'November 2026']);
  await expectAccessible(page);
  await months.filter({ hasText: 'November 2026' }).click();
  await expect(correcting.getByText('It says 3,900 calls now. Both stay in its history.')).toBeVisible();
  await correcting.getByRole('textbox', { name: 'The figure' }).fill('3,850');
  await expect(correcting.getByRole('button', { name: 'Correct it' })).toBeDisabled();
  await correcting.getByRole('textbox', { name: 'Why it changes' }).fill('Qamar revised November’s report.');
  await correcting.getByRole('button', { name: 'Correct it' }).click();
  await expect(page.getByText('November 2026’s value corrected')).toBeVisible();
  await expect(valueOf(page, 'November 2026')).toContainText('Corrected on 10 March. It was 3,900 calls: Qamar revised November’s report.');
  await expect(page.getByRole('img', { name: words('November 2026: 3,850 calls;') })).toBeVisible();
  await expectAccessible(page);
});

test('M3: B3 too early, one value of three; B2 met; a verdict without a reason refused; the Qamar patient portal measures after go-live', async ({ browser }) => {
  const page = await open(browser, 'hana', `/plan/scope/benefits/${ids.B3}`);
  await expect(stands(page, /^Too\s+early\s+to\s+say/)).toBeVisible();
  await expect(page.getByText('1 value since measuring started on 1 February. 3 are needed.')).toBeVisible();
  // The head says it whole, so the page doesn't say it again.
  await expect(page.getByRole('main').getByText(/Too early to say/)).toHaveCount(1);
  await expect(page.getByRole('img', { name: /February: 7,400/ })).toBeVisible();
  await page.goto(`/plan/scope/benefits/${ids.B2}`);
  await expect(titled(page, B2)).toBeVisible();
  await expect(stands(page, 'Met on 8 February')).toBeVisible();
  await expect(page.getByText('8 February · Hana Aziz')).toBeVisible();
  await expect(page.getByText('Met its target in December and held in January.')).toBeVisible();
  // Met, it asks for no value until it is measured again.
  await expect(page.getByRole('button', { name: /value$/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Measure it again' })).toBeVisible();
  await page.goto(`/plan/scope/benefits/${ids.B1}`);
  await page.getByRole('button', { name: 'Stop measuring' }).click();
  const sheet = page.getByRole('dialog', { name: 'Stop measuring' });
  await expect(sheet.getByRole('button', { name: 'Stop measuring' })).toBeDisabled();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Close' }).click();
  for (const verdict of ['not_realised', 'stopped']) {
    expect(await trpcRefusal(page.request, 'benefits.verdict', { id: ids.B1, verdict, reason: null }, 'mutation')).toEqual({ status: 400, message: 'reasonRequired' });
  }
  // The Qamar patient portal: its benefits confirmed as step 3b's drafts give them; go-live is due on 31 August 2027.
  const layla = await open(browser, 'layla', '/today', { project: DEMO.project });
  // The registers are drafted from the contract's reading, as journey R1 drafts them.
  await ensureReading(layla.request);
  await confirmFacts(layla.request);
  await startRegisters(layla.request);
  await confirmRegisters(layla.request, ['benefits']);
  await layla.goto('/plan/scope?view=benefits');
  await expect(layla.getByRole('heading', { level: 1, name: words('Benefits are measured after go-live, due 31 August') })).toBeVisible();
  const qpp = (await trpc<{ benefits: { id: string; state: string }[] }>(layla.request, 'benefits.list', { projectId: DEMO.project }, 'query')).benefits;
  expect(qpp.map((b) => b.state)).toEqual(['not_started', 'not_started']);
  await layla.goto(`/plan/scope/benefits/${qpp[0]!.id}`);
  await expect(stands(layla, words('Measured after go-live, due 31 August'))).toBeVisible();
  // What it needs is said once, with its one action. There is no value and nothing to judge yet, so neither has a tile.
  await expect(stands(layla, 'How it is measured isn’t set yet')).toBeVisible();
  await expect(layla.getByRole('button', { name: 'Set how it is measured' })).toBeVisible();
  for (const tile of ['Where each value came from', 'Verdict']) await expect(layla.getByRole('heading', { level: 2, name: tile })).toHaveCount(0);
  await expect(layla.getByRole('button', { name: /^Record / })).toHaveCount(0);
  await expectAccessible(layla);
  // Once it is set, its target is read on the page before there is a value to draw it against.
  await layla.getByRole('button', { name: 'Set how it is measured' }).click();
  const set = layla.getByRole('dialog', { name: 'How it is measured' });
  await set.getByRole('textbox', { name: 'What is counted, in a word or two' }).fill('% of bookings');
  await set.getByRole('button', { name: 'Higher', exact: true }).click();
  await set.getByRole('textbox', { name: 'The target, as a figure' }).fill('60');
  await set.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(measureOf(layla, 'Target')).toContainText('60');
  // What is still missing is asked for, and nothing says that what was just saved isn't set.
  await expect(layla.getByText('What you set is saved', { exact: true })).toBeVisible();
  await expect(stands(layla, 'How often is it measured?')).toBeVisible();
  await expect(layla.getByRole('button', { name: 'Set how often' })).toBeVisible();
  await expect(layla.getByRole('main').getByText(/isn’t set yet/)).toHaveCount(0);
});

test('M4: Hana undoes the import, imports the values file again after reading what it holds, and once more finds each value already recorded', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/scope/benefits/import');
  await expect(page.getByRole('heading', { level: 1, name: 'Bring in values from a file' })).toBeVisible();
  const imports = page.getByRole('list', { name: 'Imports' }).getByRole('listitem');
  await expect(imports).toHaveText([words('4 March · Hana Aziz · 2 values')]);
  await expectAccessible(page);
  await imports.getByRole('button', { name: /^Undo this import: / }).click();
  await page.getByRole('dialog', { name: 'Undo this import?' }).getByRole('button', { name: 'Undo this import' }).click();
  await expect(imports.first()).toContainText(words('Undone on 10 March … Hana Aziz'));
  const choose = async (button: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: button }).click();
    await (await chooser).setFiles(VALUES_FILE);
  };
  await choose('Choose a file');
  await expect(page.getByRole('heading', { level: 1, name: '2 values will be added' })).toBeVisible();
  const taken = page.getByRole('list', { name: 'Recorded from this file' }).getByRole('listitem');
  await expect(taken).toHaveCount(2);
  const out = page.getByRole('list', { name: 'Left out' }).getByRole('listitem');
  await expect(out.filter({ hasText: 'No benefit of this project' })).toHaveCount(1);
  await expect(out.filter({ hasText: 'A period that has not ended' })).toHaveCount(1);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Import 2 values' }).click();
  await expect(page.getByText('2 values imported')).toBeVisible();
  await expect(imports.first()).toContainText(words('10 March · Hana Aziz · 2 values'));
  await choose('Choose a file');
  await expect(page.getByRole('heading', { level: 1, name: 'Nothing new in this file' })).toBeVisible();
  await expect(page.getByText('2 rows hold what is recorded already.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Import / })).toHaveCount(0);
  // B4 is no benefit of QLR, and its month still reads as a month.
  await expect(out.filter({ hasText: 'B4' })).toContainText(words('February 2027 · 12'));
  // B1 holds February's value once, imported again, and the withdrawn one in its history.
  await page.goto(`/plan/scope/benefits/${ids.B1}`);
  await expect(valueOf(page, 'February')).toHaveCount(1);
  await expect(valueOf(page, 'February')).toContainText(words('2,350 … withdrawn on 10 March'));
});

test('M5: on 2 April 2027 Omar’s home asks for B1’s March value and Hana’s Today for B3’s; recording clears each', async ({ browser }) => {
  const setup = await (await browser.newContext()).newPage();
  await signInAs(setup, USERS.hana.email, null);
  await moveDay(setup.request, '2027-04-02');
  try {
    // Omar is the sponsor of the Qamar patient portal too, so their home opens on all their projects; QLR's own is named.
    const omar = await open(browser, 'omar', `/sponsor?project=${QLR}`);
    const needs = omar.getByRole('main');
    await expect(heading(omar, '1 thing needs you')).toBeVisible();
    await expect(needs.getByRole('heading', { level: 2, name: 'A benefit’s value to record', exact: true })).toBeVisible();
    await expect(needs.getByText(`${B1_TITLE.replace(/\.$/, '')}: the value for March 2027 is due.`)).toBeVisible();
    await expect(mainNav(omar).getByRole('link', { name: 'Today, 1 thing needs you', exact: true })).toBeVisible();
    await expectAccessible(omar);
    await needs.getByRole('button', { name: 'Record the value', exact: true }).click();
    const sheet = omar.getByRole('dialog', { name: 'Record a value' });
    await expect(sheet.getByRole('button', { name: 'Month: March' })).toBeVisible();
    await sheet.getByRole('textbox', { name: 'The figure' }).fill('2100');
    await expectAccessible(omar);
    await sheet.getByRole('button', { name: 'Record it' }).click();
    await expect(omar.getByText('March’s value recorded')).toBeVisible();
    await expect(needs.getByRole('button', { name: 'Record the value', exact: true })).toHaveCount(0);
    await expect(mainNav(omar).getByRole('link', { name: 'Today', exact: true })).toBeVisible();

    const hana = await open(browser, 'hana', '/today');
    const due = hana.getByRole('main');
    await expect(due.getByText(`${B3_TITLE.replace(/\.$/, '')}: the value for March 2027 is due.`)).toBeVisible();
    await expect(due.getByText(B1_TITLE.replace(/\.$/, ''))).toHaveCount(0);
    await expectAccessible(hana);
    await due.getByRole('button', { name: 'Record the value', exact: true }).click();
    const record = hana.getByRole('dialog', { name: 'Record a value' });
    await record.getByRole('textbox', { name: 'The figure' }).fill('6800');
    await record.getByRole('button', { name: 'Record it' }).click();
    await expect(hana.getByText('March’s value recorded')).toBeVisible();
    await expect(due.getByRole('button', { name: 'Record the value', exact: true })).toHaveCount(0);
  } finally {
    await moveDay(setup.request, '2027-03-10');
  }
});

test('M7: how a benefit is measured is changed by two people at once: whoever keeps it second is told what stands, and nothing is written over unseen', async ({ browser }) => {
  const page = await open(browser, 'hana', `/plan/scope/benefits/${ids.B1}`);
  type Measured = { benefit: { version: number; measure: { targetValue: number; valuesFrom: string } } };
  const read = async () => (await trpc<Measured>(page.request, 'benefits.get', { id: ids.B1 }, 'query')).benefit;
  const { measure: before } = await read();
  const set = async (change: object) => trpc(page.request, 'benefits.setMeasure', { id: ids.B1, version: (await read()).version, change }, 'mutation');
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'How it is measured' });
  await sheet.getByRole('textbox', { name: 'The target, as a figure' }).fill('1600');
  // From another window the target is changed first, and where the values come from with it.
  await set({ targetValue: 1400, valuesFrom: 'The clinics’ own count' });
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(sheet.getByRole('alert')).toContainText('Someone changed “The target, as a figure” while you were writing.');
  await expect(sheet.getByText('Now: 1,400')).toBeVisible();
  await expect(sheet.getByRole('textbox', { name: 'Where the figures come from' })).toHaveValue('The clinics’ own count');
  expect((await read()).measure).toMatchObject({ targetValue: 1400 });
  await sheet.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(sheet).toHaveCount(0);
  expect((await read()).measure).toMatchObject({ targetValue: 1600, valuesFrom: 'The clinics’ own count' });
  await set({ targetValue: before.targetValue, valuesFrom: before.valuesFrom });
  await page.context().close();
});

test('M6: the pages pass axe in Arabic and dark, on a phone and a desktop; the import’s example month reads as it is typed', async ({ browser }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', colorScheme: 'dark', hasTouch: viewport.width < 600 });
    const page = await ctx.newPage();
    await presetLook(page, 'ar', 'dark');
    await onProject(page, QLR);
    await signInAs(page, USERS.hana.email, '/plan/scope?view=benefits');
    await expect(page.getByRole('heading', { level: 1, name: 'منفعة واحدة دون المستهدف' })).toBeVisible();
    await expectAccessible(page);
    await page.goto(`/plan/scope/benefits/${ids.B1}`);
    await page.getByRole('button', { name: 'تصحيح قيمة' }).click();
    await expect(page.getByRole('dialog', { name: 'تصحيح قيمة' })).toBeVisible();
    await expectAccessible(page);
    await page.goto('/plan/scope/benefits/import');
    await expect(page.getByRole('heading', { level: 1, name: 'إضافة القيم من ملف' })).toBeVisible();
    await expectAccessible(page);
    // The month a row can be for, among Arabic words, is drawn as it is typed: 2027 to the left of 02, as in "2027-02".
    const example = await page.getByText(/للشهر/).first().evaluate((el, month) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = n.textContent ?? '';
        const at = text.indexOf(month);
        if (at < 0) continue;
        const box = (from: number, to: number) => {
          const r = document.createRange();
          r.setStart(n!, from);
          r.setEnd(n!, to);
          return r.getBoundingClientRect();
        };
        return { year: box(at, at + 4).left, month: box(at + month.length - 2, at + month.length).left };
      }
      return null;
    }, drawn('2027-02'));
    expect(example).not.toBeNull();
    expect(example!.year).toBeLessThan(example!.month);
    await ctx.close();
  }
});
