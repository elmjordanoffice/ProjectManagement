import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { ar, en, finishBasis, interpolate, isolate, piecesText, type Locale } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { confirmFacts, confirmRegisters, DEMO, ensureReading, expectAccessible, expectPage, heading, planTasks, presetLook, projectButton, signInAs, startRegisters, trpc, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { onProject } from './new-projects';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * One answer to each question on every page of Today, Plan and Run (docs/architecture.md section 3.19), on
 * the Qamar patient portal with its reading confirmed and four registers started, and on Wadi Ghaim refill
 * app and Qamar lab results app as their fixtures play them, with the day pinned to 10 March 2027:
 *
 * - TA1: when Go-live will happen, in both languages: 26 September "if the rest goes to plan" and never the
 *   untouched plan's 22 August, which only the offer to move the work names; a finished project says the day it was done.
 * - TA2: how much is late and at risk: 5 and 3 on Run, Commitments and Tasks, one's own on My tasks, and on Today the
 *   late tasks that hold others up, each as late as Commitments says.
 * - TA3: a client's piece that waits for our late work is never the client's to answer for, until it can start.
 * - TA4: a date gone by stands under "Passed and not marked", never under "Coming up".
 * - TA5: the drawings that lost what they say: the risk names, the folded sidebar's current place, an Arabic line's names
 *   and the full table's headings.
 * - TA6: a held-up task names its cause under "What it waits on", and Fix on a grouped gap opens its entries.
 *
 * TA3 finishes the two late design pieces, so it runs last.
 */
test.describe.configure({ mode: 'serial' });

const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;
const WORDS = { en, ar } as const;
/** 22 August and 26 September as either page writes them, in full or cut short. */
const PLANNED = { en: /22\sAug/, ar: /22\sأغسطس/ } as const;
const EXPECTED = { en: /26\sSep/, ar: /26\sسبتمبر/ } as const;
const DESIGN = 'Write the solution design document';
const PROTOTYPE = 'UX design and clickable prototype';
const REVIEW = 'Client review of the design';
let QLR = '';

async function open(browser: Browser, who: keyof typeof USERS, at: string, opts: { size?: keyof typeof SIZES; locale?: Locale; project?: string; moving?: boolean } = {}): Promise<Page> {
  const size = opts.size ?? 'desktop';
  const ctx = await browser.newContext({ viewport: SIZES[size], hasTouch: size === 'phone', reducedMotion: opts.moving ? 'no-preference' : 'reduce' });
  const page = await ctx.newPage();
  await presetLook(page, opts.locale ?? 'en', 'light');
  await onProject(page, opts.project ?? DEMO.project);
  await signInAs(page, USERS[who].email, at);
  return page;
}

/** What the page's main part says, as it is laid out: one entry a line. */
const linesOf = async (part: Locator): Promise<string[]> => (await part.innerText()).replaceAll('\u00a0', ' ').split('\n').map((l) => l.trim()).filter(Boolean);
const own = (locale: Locale, name: string) => (locale === 'ar' ? isolate(name) : name);

test.beforeAll(async ({ browser }) => {
  test.setTimeout(420_000);
  resetDatabase();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInAs(page, USERS.layla.email, null);
  await ensureWadiGhaim(page.request);
  QLR = await ensureKnowledge(page.request);
  await signInAs(page, USERS.layla.email, null);
  await ensureReading(page.request);
  await confirmFacts(page.request);
  await startRegisters(page.request);
  await confirmRegisters(page.request, ['risks', 'assumptions', 'dependencies', 'communication']);
  await moveDay(page.request, '2027-03-10');
  await ctx.close();
});

for (const locale of ['en', 'ar'] as const) {
  test(`TA1 (${locale}): when Go-live will happen has one answer, with what it rests on beside it`, async ({ browser }) => {
    const basis = finishBasis(locale, 'restToPlan');
    const based = new RegExp(basis, 'i');
    /** 26 September stands beside its basis, or in the milestone's own label under the note that gives it. */
    const rests = async (page: Page, part: Locator, where: string) => {
      const lines = await linesOf(part);
      expect(lines.filter((l) => PLANNED[locale].test(l)), where).toEqual([]);
      const said = lines.filter((l) => EXPECTED[locale].test(l) && l !== (locale === 'en' ? '26 Sep' : '26 سبتمبر'));
      expect(said.length, where).toBeGreaterThan(0);
      for (const line of said) expect(based.test(line), `${where}: ${line}`).toBe(true);
      await expect(page.getByTestId('track-card')).toContainText(based);
    };
    const page = await open(browser, 'layla', '/today', { locale });
    // Today names either day in one place, where moving the work is offered: what the Schedule says now, and what it would say.
    const main = page.getByRole('main');
    const moves = main.getByRole('region', { name: locale === 'en' ? /^\d+ tasks are still planned before today$/ : /^\d+ مهام ما زالت مخططة قبل اليوم$/ });
    await expect(moves).toContainText(PLANNED[locale]);
    await expect(moves).toContainText(EXPECTED[locale]);
    const times = async (part: Locator, day: RegExp) => [...(await part.innerText()).matchAll(new RegExp(day, 'g'))].length;
    for (const day of [PLANNED[locale], EXPECTED[locale]]) expect(await times(main, day), 'Today').toBe(await times(moves, day));
    await page.goto('/plan');
    await expect(page.getByTestId('track-card')).toBeVisible();
    await rests(page, page.getByRole('main'), 'Plan');
    await page.goto('/plan/schedule');
    await expect(page.getByTestId('track-card')).toBeVisible();
    await rests(page, page.getByTestId('track-card'), 'Schedule');
    await expect(page.getByTestId('plan-key-date')).toContainText(based);
    for (const fact of ['plan-key-date', 'plan-end']) await expect(page.getByTestId(fact)).not.toContainText(PLANNED[locale]);

    // The sheet of the milestone itself, from the Tasks page, where it is one of Layla's own.
    await page.goto('/run/tasks');
    await page.getByRole('main').getByRole('button', { name: /Go-live/ }).first().click();
    const sheet = page.getByRole('dialog', { name: /Go-live/ });
    await expect(sheet.getByTestId('commitment-lands')).toContainText(based);
    await expect(sheet).toContainText(EXPECTED[locale]);
    expect((await linesOf(sheet)).filter((l) => PLANNED[locale].test(l))).toEqual([]);

    // The move is about the plan as it stands, so what it lists names each task's day now and the one it would become.
    await page.goto('/today');
    await moves.getByRole('button', { name: /24/ }).last().click();
    const move = page.getByRole('dialog', { name: locale === 'en' ? '24 tasks that would move' : '24 مهمة ستُنقل' });
    await move.getByRole('button', { name: /6/ }).click();
    const goLive = move.getByRole('listitem').filter({ hasText: /Go-/ });
    await expect(goLive.first()).toContainText(PLANNED[locale]);
    await expect(goLive.first()).toContainText(EXPECTED[locale]);
    await expectAccessible(page);

    // A finished project has one date, the day it was delivered; the client's acceptance on 3 November is not counted as lateness (E164).
    const finished = await open(browser, 'hana', '/today', { locale, project: QLR });
    await expectPage(finished, locale === 'en' ? 'Today' : 'اليوم');
    await expect(projectButton(finished, 'Qamar lab results app')).toHaveAccessibleName(locale === 'en' ? /28\sOct\s2026/ : /28\sأكتوبر\s2026/);
    const never = locale === 'en' ? /161|30\sApr/ : /161|30\sأبريل/;
    await expect(finished.getByRole('main')).not.toContainText(never);
    await finished.goto('/today/all');
    const row = finished.getByRole('main').getByRole('button', { name: /^\u2068?Qamar lab results app/ });
    await expect(row).toHaveAccessibleName(locale === 'en' ? /28\sOct\s2026 28\sdays late/ : /28\sأكتوبر\s2026/);
    await expect(row).not.toHaveAccessibleName(never);
  });
}

test('TA2: late and at risk are counted once: 5 and 3 on every page, and one’s own on My tasks', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today');
  // Today counts what the two late tasks hold up; how late each is, it says as Commitments does, and it gives no other count of late work.
  await expect(heading(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: new RegExp(`^${DESIGN}, .*24 days late`) })).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: new RegExp(`^${PROTOTYPE}, .*28 days late`) })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(/\d\slate|\d\sat risk/);
  const sentence = 'Of the 12 commitments planned to have started by now, 5 are late and 3 at risk';
  await page.goto('/run');
  await expect(page.getByTestId('work-card')).toContainText(sentence);
  await page.goto('/run/commitments');
  await expect(page.getByRole('main')).toContainText('24 open · 5 late · 3 at risk');
  await page.goto('/run/tasks?view=list');
  await expect(page.getByRole('main')).toContainText('28 tasks · 5 late');
  await page.goto('/plan/schedule');
  await expect(page.getByRole('button', { name: /^5 late tasks/ })).toBeVisible();

  // Yousef's own page counts Yousef's tasks alone.
  const yousef = await open(browser, 'yousef', '/today');
  await expect(heading(yousef, 'One of your tasks is past its date')).toBeVisible();
  await expect(yousef.getByRole('main')).not.toContainText(/\d\slate/);
  await yousef.goto('/run/tasks');
  await expect(yousef.getByRole('main')).toContainText('8 tasks · 1 late');
  await expect(yousef.getByRole('main')).not.toContainText('5 late');
});

test('TA4: a date gone by stands under its own heading, and Coming up starts today', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/contract?view=dates');
  const { passed, coming_up: coming } = en.dates.groups;
  const gone = page.getByRole('region', { name: passed });
  await expect(gone).toContainText('Solution design accepted');
  await expect(gone).toContainText('Sunday, 7 March 2027');
  await expect(page.getByRole('region', { name: coming })).toContainText('Integration complete');
  await expect(page.getByRole('region', { name: coming })).not.toContainText(/March 2027|Solution design accepted/);

  await page.goto('/plan');
  const things = page.getByTestId('plan-things');
  await expect(things.getByRole('list', { name: passed })).toContainText('Solution design accepted');
  const under = await linesOf(things);
  const next = under.slice(under.indexOf(coming) + 1);
  expect(under.indexOf(passed)).toBeLessThan(under.indexOf(coming));
  expect(next).toContain('Integration complete');
  expect(next).not.toContain('Solution design accepted');

  await page.goto('/today');
  // Today says that it has passed where it says what waits on it, and what is coming up starts today.
  const main = page.getByRole('main');
  await expect(main.getByText('3 days late, due 7 March')).toBeVisible();
  const ahead = main.getByRole('list').filter({ hasText: 'Build secure messaging' });
  await expect(ahead.getByRole('listitem').first()).toContainText('15 Mar');
  await expect(ahead).not.toContainText('Solution design accepted');
  await page.goto('/today/all');
  const waited = main.getByRole('region', { name: 'Others wait on you' }).getByRole('listitem').filter({ hasText: 'Solution design accepted' });
  await expect(waited).toContainText('7 Mar');
  await expect(waited).toContainText('3 days late');
  await expect(main.getByText('Coming up', { exact: true })).toHaveCount(0);
});

test('TA5: the drawings say what they hold: risk names, the current place, the project’s colour, Arabic names and table headings', async ({ browser }) => {
  // A risk's name is read as words where the sponsor's Today gives it: no word is broken over two lines, and on a desktop
  // the name takes two lines at most. On a tablet the longest of these three names takes three.
  const risks = ['The testing release is planned for the wrong one of its two dates.', 'Scope disputes because Annex A is missing.', 'The production environment is late because hosting is not approved.'];
  for (const size of ['desktop', 'tablet'] as const) {
    const omar = await open(browser, 'omar', `/sponsor?project=${DEMO.project}`, { size });
    for (const risk of risks) {
      const names = omar.getByRole('region', { name: 'What could make it worse' }).getByText(risk);
      await expect(names.first()).toBeVisible();
      const read = await names.evaluateAll((els) =>
        els.map((el) => {
          const words = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!;
          const broken = [...(words.textContent ?? '').matchAll(/[\p{L}\p{N}]+/gu)].filter((w) => {
            const range = document.createRange();
            range.setStart(words, w.index);
            range.setEnd(words, w.index + w[0].length);
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
          });
          return { lines: Math.round(el.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(el).lineHeight)), broken: broken.map((w) => w[0]) };
        }),
      );
      for (const name of read) {
        expect(name.broken, `${size}: ${risk}`).toEqual([]);
        expect(name.lines, `${size}: ${risk}`).toBeLessThanOrEqual(size === 'desktop' ? 2 : 3);
      }
    }
    await omar.context().close();
  }

  // Folded, the sidebar still marks one place as where the person is: the one it was folded at, then the next one.
  const page = await open(browser, 'layla', '/today', { moving: true });
  const nav = page.getByRole('navigation', { name: 'Main' });
  const here = nav.locator('[aria-current="page"]');
  await page.getByRole('button', { name: en.shell.collapseSidebar }).click();
  await nav.getByRole('link', { name: /^Run/ }).click();
  await expect(page).toHaveURL(/\/run$/);
  await expect(here).toHaveCount(1);
  await expect(here).toHaveAccessibleName(/^Run/);
  await nav.getByRole('link', { name: /^Today/ }).click();
  await expect(here).toHaveCount(1);
  await expect(here).toHaveAccessibleName(/^Today/);

  await page.context().close();

  // In an Arabic line the word before a name stands apart from it: «من» and the name are two boxes with a space between.
  const arabic = await open(browser, 'layla', '/run/tasks', { locale: 'ar' });
  await expect(arabic.getByText(ar.now.youWaitOn, { exact: true })).toBeVisible();
  const gaps = await arabic.getByRole('main').evaluate((main) => {
    const found: number[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent ?? '';
      if (text.trim() !== 'من') continue;
      const name = n.parentElement?.nextElementSibling;
      if (!name) continue;
      const word = document.createRange();
      word.setStart(n, text.indexOf('من'));
      word.setEnd(n, text.indexOf('من') + 2);
      const letters = document.createRange();
      letters.selectNodeContents(name);
      found.push(word.getBoundingClientRect().left - Math.min(name.getBoundingClientRect().right, letters.getBoundingClientRect().right));
    }
    return found;
  });
  expect(gaps.length).toBeGreaterThan(0);
  for (const gap of gaps) expect(gap).toBeGreaterThan(2);
  await arabic.context().close();

  // The full table's headings each keep to their own column.
  const table = await open(browser, 'layla', '/plan/risks');
  await table.getByRole('button', { name: en.registerPages.fullTable, exact: true }).click();
  const heads = table.getByRole('dialog').getByRole('columnheader');
  await expect(heads.first()).toBeVisible();
  const boxes = await heads.evaluateAll((els) =>
    els.map((el) => {
      const words = document.createRange();
      words.selectNodeContents(el);
      const r = words.getBoundingClientRect();
      return { text: el.textContent ?? '', left: r.left, right: r.right };
    }),
  );
  expect(boxes.length).toBeGreaterThan(5);
  for (const [i, box] of boxes.entries()) if (i > 0) expect(box.left, `${boxes[i - 1]!.text} | ${box.text}`).toBeGreaterThanOrEqual(boxes[i - 1]!.right);
});

test('TA6: a held-up task names its cause under What it waits on, and Fix on a grouped gap opens its entries', async ({ browser }) => {
  const page = await open(browser, 'layla', '/run/tasks');
  await page.getByRole('main').getByRole('button', { name: /Solution design accepted/ }).first().click();
  const sheet = page.getByRole('dialog', { name: /Solution design accepted/ });
  const before = sheet.getByRole('list', { name: en.commitments.chainBefore });
  await expect(before).toContainText(REVIEW);
  await expect(before).toContainText(DESIGN);
  await expect(sheet).toContainText('Held up by two late pieces');

  await page.goto('/plan/risks');
  const gaps = page.getByTestId('register-gaps');
  await expect(gaps).toContainText('5 risks have no review date.');
  await gaps.getByRole('button', { name: /^Fix/ }).first().click();
  const each = gaps.getByRole('listitem').getByRole('listitem');
  await expect(each).toHaveCount(5);
  const line = (await each.first().innerText()).split('\n')[0]!;
  await each.first().getByRole('button', { name: /^Fix/ }).click();
  await expect(page).toHaveURL(/entry=/);
  const entry = page.getByRole('dialog');
  await expect(entry.getByRole('button', { name: en.registerPages.sheet.correct, exact: true })).toBeVisible();
  const title = /“(.+)”/.exec(line)?.[1];
  expect(title).toBeTruthy();
  await expect(entry).toContainText(title!);
});

test('TA3: a client’s piece that waits for our late work asks nothing of the client until it can start', async ({ browser }) => {
  // Both languages at both sizes, two pages each, and then the project moves on.
  test.setTimeout(180_000);
  const late = { en: /late|past (its|their) date/i, ar: /متأخر|فات موعد|تجاوز/ } as const;
  for (const locale of ['en', 'ar'] as const) {
    const m = WORDS[locale];
    const waiting = `${waitsSentence(locale)} ${m.overview.guestNothingYet}`;
    for (const size of ['desktop', 'phone'] as const) {
      const page = await open(browser, 'salma', '/today', { size, locale });
      const main = page.getByRole('main');
      await expect(heading(page, locale === 'en' ? 'Your next step waits for two deliveries' : 'خطوتك التالية بانتظار تسليمين')).toBeVisible();
      await expect(main.getByRole('listitem').filter({ hasText: REVIEW }).first()).toContainText(locale === 'en' ? 'Waits for both' : 'بانتظارهما');
      // Nothing on their page is said to be past its date, theirs or ours.
      await expect(main, `${locale} ${size}`).not.toContainText(late[locale]);
      // No place in the navigation carries a number: nothing needs them.
      const places = page.getByRole('navigation', { name: m.nav.mainNavigation }).getByRole('link');
      await expect(places.first()).toBeVisible();
      expect((await places.allInnerTexts()).join(' '), `${locale} ${size}`).not.toMatch(/\d/);
      await page.goto('/run/commitments');
      const owes = page.getByRole('list', { name: m.commitments.partyGroups.owes });
      await expect(owes).toContainText(waiting);
      // Their own rows carry no Late tag and ask for no date; what their piece holds up, our milestone, is named as late.
      await expect(owes.getByText(m.commitments.overdue, { exact: true })).toHaveCount(0);
      await expect(owes, `${locale} ${size}`).not.toContainText(m.commitments.whenLand);
      await expect(owes).toContainText(interpolate(m.commitments.linkHoldsUp, { items: interpolate(m.commitments.linkOverdue, { name: own(locale, 'Solution design accepted') }) }));
      await page.context().close();
    }
  }

  // Once Yousef's document and Dana's prototype are done, the review can start, and it is asked for with its date.
  const layla = await open(browser, 'layla', '/today');
  const tasks = await planTasks(layla.request);
  for (const name of [DESIGN, PROTOTYPE]) {
    const task = tasks.get(name)!;
    const { version } = (await trpc<{ tasks: { id: string; version: number }[] }>(layla.request, 'plan.get', { projectId: DEMO.project }, 'query')).tasks.find((x) => x.id === task.id)!;
    await trpc(layla.request, 'tasks.updateProgress', { taskId: task.id, version, status: 'done', percent: 100 }, 'mutation');
  }
  const salma = await open(browser, 'salma', '/today');
  await expect(heading(salma, 'One of your tasks is past its date')).toBeVisible();
  await expect(salma.getByRole('main')).toContainText(REVIEW);
  await expect(salma.getByRole('main')).toContainText('10 days late');
  await expect(salma.getByRole('radiogroup', { name: 'The day it will be done' })).toBeVisible();
  await salma.goto('/run/commitments');
  await expect(salma.getByRole('list', { name: en.commitments.partyGroups.owes })).toContainText('28 Feb');
});

/** "Client review of the design waits for two pieces from the project team: … and …." */
function waitsSentence(locale: Locale): string {
  return interpolate(WORDS[locale].overview.guestWaitsForTwo, { name: REVIEW, pieces: piecesText(locale, [PROTOTYPE, DESIGN]) });
}
