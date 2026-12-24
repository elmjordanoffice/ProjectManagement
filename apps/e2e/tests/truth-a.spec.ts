import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { ar, comesFirstText, commitmentPageWords, en, finishBasis, interpolate, isolate, pluralise, type Locale } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { confirmFacts, confirmRegisters, DEMO, drawn, ensureReading, expectAccessible, planTasks, presetLook, showMore, signInAs, startRegisters, trpc, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { onProject } from './new-projects';
import { ensureWadiGhaim, moveDay } from './wadi-ghaim';

/**
 * One answer to each question on every page of Today, Plan and Run (docs/architecture.md section 3.19), on
 * the Qamar patient portal with its reading confirmed and four registers started, and on Wadi Ghaim refill
 * app and Qamar lab results app as their fixtures play them, with the day pinned to 10 March 2027:
 *
 * - TA1: when Go-live will happen, in both languages: 26 September "if the rest goes to plan" and never the
 *   untouched plan's 22 August, which only the move sheet names; a finished project says the day it was done.
 * - TA2: how much is late and at risk: 5 and 3 on Today, Run, Commitments and Tasks, and one's own on My tasks.
 * - TA3: a client's piece that waits for our work is never the client's to answer for, until it can start, and nothing of ours is said to be late.
 * - TA4: a date gone by stands under "Passed and not marked", never under "Coming up".
 * - TA5: the drawings that lost what they say: the risk names, the folded sidebar's current place, the project's colour, an
 *   Arabic line's names and the full table's headings.
 * - TA6: a held-up task names its cause under "What it waits on", and a grouped gap opens its entries.
 *
 * TA3 finishes the two late design pieces, so it runs last.
 */
test.describe.configure({ mode: 'serial' });

const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;
const WORDS = { en, ar } as const;
/** 22 August and 26 September as either page writes them, in full or cut short. */
const PLANNED = { en: /22 Aug/, ar: /22 أغسطس/ } as const;
const EXPECTED = { en: /26 Sep/, ar: /26 سبتمبر/ } as const;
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
const linesOf = async (part: Locator): Promise<string[]> => (await part.innerText()).split('\n').map((l) => l.trim()).filter(Boolean);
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
    const m = WORDS[locale];
    const basis = finishBasis(locale, 'restToPlan');
    const based = new RegExp(basis, 'i');
    /** 26 September stands beside its basis, in the milestone's own label under the note that gives it, or in the move's own offer. */
    const rests = async (page: Page, part: Locator, where: string) => {
      const lines = await linesOf(part);
      expect(lines.filter((l) => PLANNED[locale].test(l)), where).toEqual([]);
      const said = lines.filter((l) => EXPECTED[locale].test(l) && l !== (locale === 'en' ? '26 Sep' : '26 سبتمبر'));
      expect(said.length, where).toBeGreaterThan(0);
      const offer = interpolate(m.plan.movePromptKey, { name: own(locale, 'Go-live'), date: locale === 'en' ? '26 Sep 2027' : '26 سبتمبر 2027' });
      for (const line of said) expect(line === offer || based.test(line), `${where}: ${line}`).toBe(true);
      await expect(page.getByTestId('track-card')).toContainText(based);
    };
    const page = await open(browser, 'layla', '/today', { locale });
    await expect(page.getByTestId('status-key-date')).toContainText(based);
    await expect(page.getByTestId('track-card')).toBeVisible();
    await showMore(page, { more: m.todayScreen.showMore, less: m.todayScreen.showLess });
    await expect(page.getByTestId('overview-key-date')).toContainText(based);
    await rests(page, page.getByRole('main'), 'Today');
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

    // The move is about the plan as it stands, so its sheet names the plan's date and the one it would become.
    await page.goto('/today');
    await page.getByTestId('move-unfinished-prompt').getByRole('button', { name: m.plan.moveReview }).click();
    const move = page.getByRole('dialog', { name: m.plan.moveUnfinished });
    await expect(move).toContainText(PLANNED[locale]);
    await expect(move).toContainText(EXPECTED[locale]);
    await expectAccessible(page);

    // A finished project has one date, the day it was delivered; the client's acceptance on 3 November is not counted as lateness (E164).
    const finished = await open(browser, 'hana', '/today', { locale, project: QLR });
    await expect(finished.getByTestId('track-card')).toBeVisible();
    await showMore(finished, { more: m.todayScreen.showMore, less: m.todayScreen.showLess });
    const all = (await linesOf(finished.getByRole('main'))).join('\n');
    expect(all).toMatch(locale === 'en' ? /28 October 2026, 28 days after/ : /28 أكتوبر 2026/);
    expect(all).not.toMatch(locale === 'en' ? /161|30 Apr/ : /161|30 أبريل/);
  });
}

test('TA2: late and at risk are counted once: 5 and 3 on every page, and one’s own on My tasks', async ({ browser }) => {
  const page = await open(browser, 'layla', '/today');
  await expect(page.getByTestId('status-late')).toHaveText('5 late tasks');
  await expect(page.getByTestId('status-commitments')).toHaveText('5 commitments late, 3 at risk');
  const sentence = 'Of the 12 commitments planned to have started by now, 5 are late and 3 at risk';
  await expect(page.getByTestId('work-card')).toContainText(sentence);
  await page.goto('/run');
  await expect(page.getByRole('heading', { name: '5 commitments are past their dates' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('3 at risk, can’t start on their dates');
  await page.goto('/run/commitments');
  await expect(page.getByRole('main')).toContainText('24 open: 5 late, 3 at risk');
  await page.goto('/run/tasks?view=list');
  await expect(page.getByRole('main')).toContainText('28 tasks · 5 late');
  await page.goto('/plan/schedule');
  await expect(page.getByRole('button', { name: /^5 late tasks/ })).toBeVisible();

  // Yousef's own page counts Yousef's tasks; the project's count says that it is the project's.
  const yousef = await open(browser, 'yousef', '/today');
  await expect(yousef.getByTestId('status-late')).toHaveText('5 late tasks in the project');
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
  await expect(page.getByTestId('next-card')).toContainText('today');
  await expect(page.getByTestId('next-passed')).toHaveText('Passed and not marked: Solution design accepted, due 7 March 2027.');
  await page.goto('/today/all');
  await showMore(page);
  const all = await linesOf(page.getByRole('main'));
  const head = all.lastIndexOf(passed);
  const then = all.lastIndexOf(coming);
  expect(head).toBeGreaterThan(-1);
  expect(all.slice(head, then > head ? then : undefined).join('\n')).toContain('Solution design accepted');
  if (then > -1) expect(all.slice(then, head > then ? head : undefined).join('\n')).not.toContain('Solution design accepted');
});

test('TA5: the drawings say what they hold: risk names, the current place, the project’s colour, Arabic names and table headings', async ({ browser }) => {
  // A risk's name is read as words wherever the sponsor's home gives it: no word is broken over two lines, and on a
  // desktop the name takes two lines at most. On a tablet the map draws no names, and the list under it sits in half
  // the page, where the longest of these three names takes three lines.
  const risks = ['The testing release is planned for the wrong one of its two dates.', 'Scope disputes because Annex A is missing.', 'The production environment is late because hosting is not approved.'];
  for (const size of ['desktop', 'tablet'] as const) {
    const omar = await open(browser, 'omar', `/sponsor?project=${DEMO.project}`, { size });
    for (const risk of risks) {
      const names = omar.getByTestId('sponsor-home').getByText(risk);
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

  // The project's card wears the colour that All my projects gives the project.
  await page.goto('/today');
  await showMore(page);
  const dotOf = (words: Locator) => words.evaluate((el) => {
    // The dot is drawn just before the words, in the same row.
    for (let at: Element | null = el; at; at = at.parentElement) if (at.previousElementSibling) return getComputedStyle(at.previousElementSibling).backgroundColor;
    return null;
  });
  const main = page.getByRole('main');
  const card = await dotOf(main.getByText('QPP', { exact: true }).first());
  expect(card).toMatch(/^rgb\((?!0, 0, 0\))/);
  await page.goto('/today/all');
  await showMore(page);
  expect(card).toBe(await dotOf(main.getByText('Qamar patient portal', { exact: true }).first()));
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

  // The full table's headings each keep to their own column, with four more columns chosen than it opens with.
  const table = await open(browser, 'layla', '/plan/risks/table');
  await table.getByRole('button', { name: 'Columns' }).click();
  for (const column of ['Early sign', 'Raised', 'Sources', 'Who can see it']) await table.getByRole('menuitemcheckbox', { name: column, exact: true }).click();
  await table.keyboard.press('Escape');
  const heads = table.getByRole('table').getByRole('columnheader');
  await expect(heads.filter({ hasText: 'Sources' })).toHaveCount(1);
  await expect(heads.first()).toBeVisible();
  const boxes = await heads.evaluateAll((els) =>
    els.map((el) => {
      // Its words alone: the first column, which stays while the others pass under it, has a soft edge of its own beside them.
      const rects: DOMRect[] = [];
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const words = document.createRange();
        words.selectNodeContents(texts.currentNode);
        rects.push(...words.getClientRects());
      }
      return { text: el.textContent ?? '', left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)) };
    }),
  );
  expect(boxes.length).toBeGreaterThan(5);
  for (const [i, box] of boxes.entries()) if (i > 0) expect(box.left, `${boxes[i - 1]!.text} | ${box.text}`).toBeGreaterThanOrEqual(boxes[i - 1]!.right);
});

test('TA6: a held-up task names its cause under What it waits on, and a grouped gap opens its entries', async ({ browser }) => {
  const page = await open(browser, 'layla', '/run/tasks');
  await page.getByRole('main').getByRole('button', { name: /Solution design accepted/ }).first().click();
  const sheet = page.getByRole('dialog', { name: /Solution design accepted/ });
  const before = sheet.getByRole('list', { name: en.commitments.chainBefore });
  await expect(before).toContainText(REVIEW);
  await expect(before).toContainText(DESIGN);
  await expect(sheet).toContainText('Held up by two late pieces');

  await page.goto('/plan/risks');
  await page.getByRole('main').getByRole('button', { name: /^\d+ gaps$/ }).click();
  const gaps = page.getByRole('dialog', { name: 'What the registers lack' });
  const group = gaps.getByRole('listitem').filter({ hasText: '5 risks have no review date.' });
  const each = group.getByRole('button', { name: /“.+”/ });
  await expect(each).toHaveCount(5);
  const line = await each.first().innerText();
  await each.first().click();
  await expect(page).toHaveURL(/entry=/);
  await expect(gaps).toHaveCount(0);
  const entry = page.getByRole('main');
  await expect(entry.getByRole('button', { name: 'Correct', exact: true })).toBeVisible();
  const title = /“(.+)”/.exec(line)?.[1];
  expect(title).toBeTruthy();
  await expect(entry).toContainText(title!);
});

/** The new pages give a name in another language a line of its own direction, not marks inside the words. */
const unmarked = (words: string) => words.replace(/[\u2066-\u2069]/g, '');

test('TA3: a client’s piece that waits for our late work asks nothing of the client until it can start', async ({ browser }) => {
  const refused = { en: [en.commitments.overdue, 'past its date', en.commitments.whenLand], ar: [ar.commitments.overdue, ar.commitments.whenLand] } as const;
  for (const locale of ['en', 'ar'] as const) {
    const m = WORDS[locale];
    const waiting = `${waitsSentence(locale)} ${m.overview.guestNothingYet}`;
    for (const size of ['desktop', 'phone'] as const) {
      const page = await open(browser, 'salma', '/today', { size, locale });
      const main = page.getByRole('main');
      await expect(main).toContainText(waiting);
      // One thing is past its date, and it is ours: Solution design accepted. Their page never says so of ours.
      await expect(main).toContainText(pluralise(locale, m.commitments.owes, 7));
      const said = await main.innerText();
      for (const words of refused[locale]) expect(said, `${locale} ${size}`).not.toContain(words);
      for (const name of [PROTOTYPE, DESIGN]) expect(said, `${locale} ${size}`).not.toContain(name);
      // No place in the navigation carries a number: the only figures there are the contract's date, over the places.
      const places = page.getByRole('navigation').filter({ visible: true }).first().getByRole('link');
      await expect(places.first()).toBeVisible();
      expect((await places.allInnerTexts()).join(' '), `${locale} ${size}`).not.toMatch(/\d/);
      await page.goto('/run/commitments');
      const owes = page.getByRole('list', { name: m.commitments.partyGroups.owes });
      await expect(owes).toContainText(drawn(interpolate(commitmentPageWords(locale, '2027-03-10').waitsOnAlone, { what: comesFirstText(locale, [], 2) })));
      await expect(owes).toContainText(unmarked(m.overview.guestNothingYet));
      // Nothing on the page is late and nothing asks for a date; what comes after their piece, our milestone, is named with the contract's date.
      const all = page.getByRole('main');
      await expect(all.getByText(m.commitments.overdue, { exact: true })).toHaveCount(0);
      await expect(all, `${locale} ${size}`).not.toContainText(m.commitments.whenLand);
      const promised = interpolate(m.commitments.linkDue, { name: 'Solution design accepted', date: locale === 'en' ? '7 Mar' : '7 مارس' });
      await expect(owes).toContainText(unmarked(interpolate(m.commitments.linkWaitsForThis, { items: promised })));
      for (const name of [PROTOTYPE, DESIGN]) await expect(all, `${locale} ${size}`).not.toContainText(name);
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
  await expect(salma.getByRole('main')).toContainText(REVIEW);
  await expect(salma.getByRole('main')).not.toContainText(en.overview.guestNothingYet);
  await expect(salma.getByRole('main')).toContainText(pluralise('en', en.overview.guestOverdue, 10, { name: REVIEW }));
  await salma.goto('/run/commitments');
  await expect(salma.getByRole('list', { name: en.commitments.partyGroups.owes })).toContainText('28 Feb');
});

/** "Client review of the design waits for two deliveries from the project team." */
function waitsSentence(locale: Locale): string {
  return interpolate(WORDS[locale].overview.guestWaitsFor, { name: REVIEW, pieces: comesFirstText(locale, [], 2) });
}
