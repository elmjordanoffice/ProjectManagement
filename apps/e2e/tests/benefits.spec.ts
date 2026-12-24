import { expect, test, type Browser, type Page } from '@playwright/test';
import { resetDatabase } from '../global-setup';
import { DEMO, confirmFacts, confirmRegisters, ensureReading, expectAccessible, heading, mainNav, presetLook, signInAs, startRegisters, trpc, trpcRefusal, USERS } from './helpers';
import { onProject } from './new-projects';
import { B1_TITLE, B2_TITLE, B3_TITLE, ensureBenefits, VALUES_FILE } from './benefits-fixture';
import { moveDay } from './wadi-ghaim';

/** Opens a benefit page's "Show more", where its words as written and its history are, unless it is open already. */
async function moreOf(page: Page): Promise<void> {
  const more = page.getByTestId('benefit-show-more');
  if ((await more.getAttribute('aria-expanded')) !== 'true') await more.click();
}

/**
 * Phase 5b's journeys, benefits after go-live (docs/closure-and-portfolio.md section 12.3, journeys M1 to
 * M5; gate items 13 to 19), on Qamar lab results app as its fixtures play it, its benefits included, on
 * Wednesday 10 March 2027:
 *
 * - M1: B1's page reads how it is measured, each field set on 20 October 2026 by Hana Aziz, said once; Hana
 *   changes where the values come from, which then reads her name and the day; the Benefits page answers "3
 *   benefits: 1 realised, 1 short of its target, 1 too early to say." over a progress row per benefit;
 *   B1's values over time on a phone, a tablet and a desktop. Yousef Karim reads no benefit; Omar Saleh
 *   and Yousef are offered no "Set how it is measured", and a direct call is refused.
 * - M2: on 10 March every month of B1 that has ended holds a value, so its page says when March's can be
 *   recorded and offers "Correct a value"; March 2027 is not offered and a direct call is refused;
 *   November's second value is "Correct the value", with a reason, and both stay in the history.
 * - M3: B3 is too early to say, drawn as one dot; B2 met its target and is realised, and asks for no value;
 *   "Stop measuring" without a reason is refused; QPP's benefits read "Measuring starts after go-live." and
 *   draw no value.
 * - M4: Hana undoes the fixture's import, imports the values file again (4 rows, 2 to keep, B4 no benefit
 *   of QLR, April 2027 not ended) and again (each value already recorded, nothing to add).
 * - M5: on 2 April 2027, Omar's home asks for B1's March value and Hana's Today for B3's; recording clears each.
 * - M6: the new screens pass axe in Arabic and dark; the import's example month reads 2027-02, as it is typed.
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

test('M1: how B1 is measured and who set it; Hana changes where its values come from; the Benefits page answers first; B1’s values over time at three widths', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/scope?view=benefits');
  await expect(page.getByTestId('benefits-sentence')).toHaveText('3 benefits: 1 realised, 1 short of its target, 1 too early to say.');
  await expect(page.getByTestId('benefit-row')).toHaveCount(3);
  await expect(page.getByText('Down from 4,200 to 2,350 since go-live; the target is 1,500 by 30 April 2027.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: new RegExp(`^B1 · ${B1_TITLE.replace('.', '\\.')}`) }).click();
  await expect(page.getByRole('heading', { level: 1, name: B1_TITLE })).toBeVisible();
  await expect(page.getByText('Calls to Qamar’s clinics asking for lab results, a month: 4,200 before go-live, 2,350 for February 2027; the target is 1,500 by 30 April 2027.')).toBeVisible();
  await expect(page.getByTestId('benefit-answer').getByText('Lower is better')).toBeVisible();
  const measure = page.getByTestId('benefit-measure');
  await expect(measure.getByText('Unit: calls a month')).toBeVisible();
  await expect(measure.getByText('Values come from: Qamar’s monthly call centre report')).toBeVisible();
  // Who set the fields and when is said once for the seven set together.
  await expect(measure.getByText('Each set on 20 October 2026 · Hana Aziz').filter({ visible: true })).toHaveCount(1);
  await expect(measure.getByText(/^Set on /).filter({ visible: true })).toHaveCount(0);
  // The history is under "Show more", beneath the answer, the visual and the three blocks.
  await moreOf(page);
  const history = page.getByTestId('benefit-history');
  await expect(history.getByText('Recorded on 3 December 2026 · Omar Saleh').filter({ visible: true })).toHaveCount(1);
  await expect(history.getByText('Imported on 4 March 2027 · Hana Aziz').filter({ visible: true })).toBeVisible();
  await expectAccessible(page);
  // Hana changes where the values come from: the field then reads the day and her name.
  await measure.getByRole('button', { name: 'Change how it is measured' }).click();
  const sheet = page.getByRole('dialog', { name: 'Set how it is measured' });
  await sheet.getByLabel('Values come from').fill('Qamar’s call centre dashboard');
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(measure.getByText('Values come from: Qamar’s call centre dashboard')).toBeVisible();
  await expect(measure.getByText('Set on 10 March 2027 · Hana Aziz').filter({ visible: true })).toBeVisible();
  await expect(measure.getByText('The others set on 20 October 2026 · Hana Aziz').filter({ visible: true })).toHaveCount(1);
  // B1's values over time, drawn for the width it has.
  for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
    const at = await open(browser, 'hana', `/plan/scope/benefits/${ids.B1}`, { viewport });
    const chart = at.getByRole('group', { name: /^Down from 4,200 to 2,350 since go-live.*4 values since measuring started; the latest 2,350 calls a month for February 2027\.$/ });
    await expect(chart).toBeVisible();
    await expect(chart.getByRole('button', { name: '2,350 for February 2027' })).toBeVisible();
    await at.context().close();
  }
  // Yousef reads no benefit; Omar and Yousef are offered no "Set how it is measured", and a direct call is refused.
  const yousef = await open(browser, 'yousef', `/plan/scope/benefits/${ids.B1}`);
  await expect(yousef.getByText('This benefit isn’t here, or you don’t have access to it.')).toBeVisible();
  expect((await trpc<{ benefits: unknown[] }>(yousef.request, 'benefits.list', { projectId: QLR }, 'query')).benefits).toEqual([]);
  const omar = await open(browser, 'omar', `/plan/scope/benefits/${ids.B1}`);
  await expect(omar.getByRole('heading', { level: 1, name: B1_TITLE })).toBeVisible();
  await expect(omar.getByRole('button', { name: /how it is measured/ })).toHaveCount(0);
  for (const who of [yousef, omar]) {
    const refusal = await trpcRefusal(who.request, 'benefits.setMeasure', { id: ids.B1, version: 1, change: { unit: 'calls' } }, 'mutation');
    expect(refusal.status).toBeGreaterThanOrEqual(403);
  }
});

test('M2: every month of B1 holds a value, so Omar is told when March’s can be recorded; March refused; November’s second value is a correction with its reason, both kept', async ({ browser }) => {
  const page = await open(browser, 'omar', `/plan/scope/benefits/${ids.B1}`);
  const answer = page.getByTestId('benefit-answer');
  await expect(answer.getByTestId('benefit-all-held')).toHaveText('Every month so far has a value; March 2027’s can be recorded from 1 April 2027.');
  await expect(answer.getByRole('button', { name: 'Record a value' })).toHaveCount(0);
  expect(await trpcRefusal(page.request, 'benefits.recordValue', { id: ids.B1, kind: 'value', for: '2027-03-31', value: '2200' }, 'mutation')).toEqual({ status: 400, message: 'periodNotEnded' });
  await answer.getByRole('button', { name: 'Correct a value' }).click();
  const correcting = page.getByRole('dialog', { name: 'Correct the value' });
  const months = correcting.getByRole('radiogroup', { name: 'Month' });
  await expect(months.getByRole('radio')).toHaveText(['February 2027', 'January 2027', 'December 2026', 'November 2026']);
  await expectAccessible(page);
  await months.getByRole('radio', { name: 'November 2026' }).click();
  await expect(correcting.getByText('Recorded for November 2026: 3,900 calls a month. Correct it with a reason.')).toBeVisible();
  await correcting.getByLabel('Value', { exact: true }).fill('3,850');
  await expect(correcting.getByRole('button', { name: 'Correct', exact: true })).toBeDisabled();
  await correcting.getByLabel('Why it is corrected').fill('Qamar revised November’s report.');
  await correcting.getByRole('button', { name: 'Correct', exact: true }).click();
  await expect(page.getByText('Value corrected.')).toBeVisible();
  await moreOf(page);
  const history = page.getByTestId('benefit-history');
  await expect(history.getByText('Corrects 3,900: Qamar revised November’s report.')).toBeVisible();
  await expect(history.getByText('3,850 calls a month for November 2026')).toBeVisible();
  await expect(history.getByText('3,900 calls a month for November 2026')).toBeVisible();
  await expectAccessible(page);
});

test('M3: B3 too early, drawn as one dot; B2 met and realised; a verdict without a reason refused; QPP measures after go-live', async ({ browser }) => {
  const page = await open(browser, 'hana', `/plan/scope/benefits/${ids.B3}`);
  await expect(page.getByTestId('benefit-state')).toHaveText('Too early to say which way it is moving: 1 value since measuring started on 1 February 2027; 3 are needed.');
  const chart = page.getByRole('group', { name: /^Too early to say/ });
  await expect(chart.getByRole('button', { name: /for February 2027$/ })).toHaveCount(1);
  await page.goto(`/plan/scope/benefits/${ids.B2}`);
  await expect(page.getByRole('heading', { level: 1, name: B2_TITLE })).toBeVisible();
  await expect(page.getByTestId('benefit-state')).toHaveText('Met its target on 31 December 2026: 2.0 days against 2.0.');
  await expect(page.getByTestId('benefit-verdict').getByText('Realised on 8 February 2027 · Hana Aziz')).toBeVisible();
  await expect(page.getByTestId('benefit-verdict').getByText('Met its target in December and held in January.')).toBeVisible();
  // Realised, it asks for no value until it is measured again.
  await expect(page.getByTestId('benefit-answer').getByRole('button', { name: /a value$/ })).toHaveCount(0);
  await expect(page.getByTestId('benefit-verdict').getByRole('button', { name: 'Measure again' })).toBeVisible();
  await page.goto(`/plan/scope/benefits/${ids.B1}`);
  await page.getByTestId('benefit-verdict').getByRole('button', { name: 'Stop measuring' }).click();
  const sheet = page.getByRole('dialog', { name: 'Stop measuring' });
  await expect(sheet.getByRole('button', { name: 'Record the verdict' })).toBeDisabled();
  await expectAccessible(page);
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  for (const verdict of ['not_realised', 'stopped']) {
    expect(await trpcRefusal(page.request, 'benefits.verdict', { id: ids.B1, verdict, reason: null }, 'mutation')).toEqual({ status: 400, message: 'reasonRequired' });
  }
  // QPP: its benefits confirmed as step 3b's drafts give them; go-live is due on 31 August 2027.
  const layla = await open(browser, 'layla', '/today', { project: DEMO.project });
  // The registers are drafted from the contract's reading, as journey R1 drafts them.
  await ensureReading(layla.request);
  await confirmFacts(layla.request);
  await startRegisters(layla.request);
  await confirmRegisters(layla.request, ['benefits']);
  await layla.goto('/plan/scope?view=benefits');
  await expect(layla.getByText(/2 benefits recorded, resting on 1 deliverable; measuring starts after go-live\./).first()).toBeVisible();
  const qpp = (await trpc<{ benefits: { id: string; state: string }[] }>(layla.request, 'benefits.list', { projectId: DEMO.project }, 'query')).benefits;
  expect(qpp.map((b) => b.state)).toEqual(['not_started', 'not_started']);
  await layla.goto(`/plan/scope/benefits/${qpp[0]!.id}`);
  await expect(layla.getByTestId('benefit-state')).toHaveText('Measuring starts after go-live.');
  await expect(layla.getByRole('group', { name: /values since measuring started/ })).toHaveCount(0);
  await expectAccessible(layla);
});

test('M4: Hana undoes the import, imports the values file again with its preview, and once more finds each value already recorded', async ({ browser }) => {
  const page = await open(browser, 'hana', '/plan/scope/benefits/import');
  await expect(page.getByRole('heading', { level: 1, name: 'Import values' })).toBeVisible();
  const imports = page.getByTestId('benefit-imports');
  await expect(imports.getByText(/Imported on 4 March 2027 · Hana Aziz · 2 values/)).toBeVisible();
  await expectAccessible(page);
  await imports.getByRole('button', { name: 'Undo this import' }).click();
  await page.getByRole('dialog', { name: 'Undo this import?' }).getByRole('button', { name: 'Undo this import' }).click();
  await expect(imports.getByText(/Undone on 10 March 2027 · Hana Aziz/)).toBeVisible();
  const choose = async () => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: /^Choose (a|another) file$/ }).first().click();
    await (await chooser).setFiles(VALUES_FILE);
  };
  await choose();
  const preview = page.getByTestId('import-preview');
  await expect(preview.getByTestId('import-summary')).toHaveText('4 rows read; 2 to keep.');
  await expect(preview.getByText('No benefit of this project').filter({ visible: true })).toBeVisible();
  await expect(preview.getByText('A period that has not ended').filter({ visible: true })).toBeVisible();
  await expectAccessible(page);
  await preview.getByRole('button', { name: 'Import 2 values' }).click();
  await expect(page.getByText('Imported 2 values.')).toBeVisible();
  await expect(imports.getByText(/Imported on 10 March 2027 · Hana Aziz · 2 values/)).toBeVisible();
  await choose();
  await expect(preview.getByTestId('import-summary')).toHaveText('4 rows read; nothing to add.');
  await expect(preview.getByText('Already recorded with this value').filter({ visible: true })).toHaveCount(2);
  await expect(preview.getByRole('button', { name: /^Import / })).toHaveCount(0);
  // B4 is no benefit of QLR, and its month still reads as a month.
  await expect(preview.getByText('B4 · February 2027 · 12')).toBeVisible();
  // B1 holds February's value once, imported again, and the withdrawn one in its history.
  await page.goto(`/plan/scope/benefits/${ids.B1}`);
  await moreOf(page);
  await expect(page.getByTestId('benefit-history').getByText(/^Withdrawn on 10 March 2027 · Hana Aziz$/).filter({ visible: true })).toBeVisible();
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
    await expect(sheet.getByRole('radio', { name: 'March 2027' })).toBeChecked();
    await sheet.getByLabel('Value', { exact: true }).fill('2100');
    await sheet.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(omar.getByText('Value recorded.')).toBeVisible();
    await expect(needs.getByRole('button', { name: 'Record the value', exact: true })).toHaveCount(0);
    await expect(mainNav(omar).getByRole('link', { name: 'Today', exact: true })).toBeVisible();

    const hana = await open(browser, 'hana', '/today');
    const due = hana.getByRole('main');
    await expect(due.getByText(`${B3_TITLE.replace(/\.$/, '')}: the value for March 2027 is due.`)).toBeVisible();
    await expect(due.getByText(B1_TITLE.replace(/\.$/, ''))).toHaveCount(0);
    await expectAccessible(hana);
    await due.getByRole('button', { name: 'Record the value', exact: true }).click();
    const record = hana.getByRole('dialog', { name: 'Record a value' });
    await record.getByLabel('Value', { exact: true }).fill('6800');
    await record.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(hana.getByText('Value recorded.')).toBeVisible();
    await expect(due.getByRole('button', { name: 'Record the value', exact: true })).toHaveCount(0);
  } finally {
    await moveDay(setup.request, '2027-03-10');
  }
});

test('M6: the new screens pass axe in Arabic and dark, on a phone and a desktop; the import’s example month reads as it is typed', async ({ browser }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', colorScheme: 'dark', hasTouch: viewport.width < 600 });
    const page = await ctx.newPage();
    await presetLook(page, 'ar', 'dark');
    await onProject(page, QLR);
    await signInAs(page, USERS.hana.email, '/plan/scope?view=benefits');
    await expect(page.getByTestId('benefits-sentence')).toHaveText('3 منافع: منفعة واحدة تحققت، ومنفعة واحدة دون المستهدف، ومنفعة واحدة من السابق لأوانه الحكم عليها.');
    await expectAccessible(page);
    await page.goto(`/plan/scope/benefits/${ids.B1}`);
    await expect(page.getByTestId('benefit-answer')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'تصحيح قيمة' }).click();
    await expect(page.getByTestId('record-value')).toBeVisible();
    await expectAccessible(page);
    await page.goto('/plan/scope/benefits/import');
    await expect(page.getByTestId('benefit-imports')).toBeVisible();
    await expectAccessible(page);
    // The instruction's month, after Arabic words, is drawn as it is typed: 2027 to the left of 02, as in "2027-02".
    const drawn = await page.getByText(/بالصيغة/).first().evaluate((el) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = n.textContent ?? '';
        const at = text.indexOf('2027-02');
        if (at < 0) continue;
        const box = (from: number, to: number) => {
          const r = document.createRange();
          r.setStart(n!, from);
          r.setEnd(n!, to);
          return r.getBoundingClientRect();
        };
        return { year: box(at, at + 4).left, month: box(at + 5, at + 7).left };
      }
      return null;
    });
    expect(drawn).not.toBeNull();
    expect(drawn!.year).toBeLessThan(drawn!.month);
    await ctx.close();
  }
});
