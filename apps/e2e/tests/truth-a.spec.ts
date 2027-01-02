import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { ar, comesFirstText, commitmentPageWords, dayWords, en, finishBasis, interpolate, scheduleWords, taskPanelWords, tasksWords, waitWords, type Locale } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { DEMO, USERS, confirmFacts, confirmRegisters, darkTile, drawn, ensureReading, expectAccessible, expectPage, leads, planTasks, presetLook, projectButton, signInAs, startRegisters, tile, trpc } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';
import { onProject } from './new-projects';
import { panelOf, unfold } from './plan-pages';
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
 * - TA3: a client's piece that waits for our late work is never the client's to answer for, until it can start, and nothing of ours is said to be late.
 * - TA4: a date gone by stands under "Past, and not marked as done", never under "Coming up".
 * - TA5: the drawings that lost what they say: the risk names, the folded sidebar's current place, an Arabic line's names
 *   and the full table's headings.
 * - TA6: a held-up task names its cause under "What it waits on", and a grouped gap opens its entries.
 *
 * TA3 finishes the two late design pieces, so it runs last.
 */
test.describe.configure({ mode: 'serial' });

const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } } as const;
const WORDS = { en, ar } as const;
/** 22 August and 26 September as either page writes them, in full or cut short, their two words kept on one line or not. */
const PLANNED = { en: /22\sAug/, ar: /22\sأغسطس/ } as const;
const EXPECTED = { en: /26\sSep/, ar: /26\sسبتمبر/ } as const;
const GO_LIVE = /^Go-\u2060?live/;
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
    // A page may keep the words of a line together, so any space counts as one.
    const spaced = (words: string) => words.replace(/ /g, '\\s');
    const based = new RegExp(spaced(basis), 'i');
    /** 26 September stands beside its basis wherever it stands: in the line itself, or read out with the column of a table whose row gives it. */
    const rests = async (part: Locator, table: Locator, where: string) => {
      // The table first: it is waited for, and what is read after it is read of the page that holds it.
      const cells = await linesOf(table);
      const lines = await linesOf(part);
      expect(lines.filter((l) => PLANNED[locale].test(l)), where).toEqual([]);
      // Its first words can stand on the page before it too, where Arabic has no capital to tell the two apart.
      const whole = lines.findIndex((_, i) => cells.every((cell, n) => lines[i + n] === cell));
      const from = whole < 0 ? lines.indexOf(cells[0]!) : whole;
      expect(lines.slice(from, from + cells.length), where).toEqual(cells);
      const said = lines.filter((l, i) => EXPECTED[locale].test(l) && (i < from || i >= from + cells.length));
      // A page says a thing once, so one line beside the table is enough; every line that names the day names its basis.
      expect(said.length, where).toBeGreaterThan(0);
      // A line that doesn't is told with the page around it, which says where it stood.
      for (const line of said) expect(based.test(line), `${where}: ${line}\n${lines.join(' | ')}`).toBe(true);
      // Each as it is heard: its name comes from the words inside it.
      const columns = await Promise.all((await table.getByRole('radio').all()).map(async (one) => (await one.ariaSnapshot()).split('\n')[0]!));
      const named = columns.filter((l) => EXPECTED[locale].test(l));
      expect(named.length, where).toBeGreaterThan(0);
      for (const line of named) expect(line, where).toMatch(new RegExp(`${EXPECTED[locale].source}\\S*\\s${spaced(basis)}`, 'i'));
    };
    const page = await open(browser, 'layla', '/today', { locale });
    // Today names either day in one place, where moving the work is offered: what the Schedule says now, and what it would say.
    const main = page.getByRole('main');
    const moves = tile(page, locale === 'en' ? /^\d+ tasks are still planned before today$/ : /^\d+ مهام ما زالت مخططة قبل اليوم$/);
    await expect(moves).toContainText(PLANNED[locale]);
    await expect(moves).toContainText(EXPECTED[locale]);
    const times = async (part: Locator, day: RegExp) => [...(await part.innerText()).matchAll(new RegExp(day, 'g'))].length;
    for (const day of [PLANNED[locale], EXPECTED[locale]]) expect(await times(main, day), 'Today').toBe(await times(moves, day));
    await page.goto('/plan');
    await expect(darkTile(page)).toContainText(based);
    await rests(page.getByRole('main'), page.getByRole('main').getByRole('radiogroup'), 'Plan');
    // The Schedule says it in the sentence over its days, and again beside the offer to move what is unfinished, where the
    // plan's own day is named as what the Schedule holds until then. The days themselves are the plan's or, from today, the expected ones.
    await page.goto('/plan/schedule');
    const schedule = page.getByRole('main');
    const said = scheduleWords(locale, '2027-03-10');
    await expect(schedule.getByText(based).first()).toContainText(EXPECTED[locale]);
    await expect(schedule.getByText(based).first()).not.toContainText(PLANNED[locale]);
    await schedule.getByRole('button', { name: said.reading.today, exact: true }).click();
    const foot = page.getByRole('region', { name: said.name, exact: true });
    await expect(foot).toContainText(based);
    const until = new RegExp(spaced(said.fill(said.foot.until, { date: `${PLANNED[locale].source}\\S*` }).replace(/\.$/, '')));
    for (const line of (await linesOf(foot)).filter((l) => PLANNED[locale].test(l) || EXPECTED[locale].test(l))) expect(until.test(line) || based.test(line), `the foot: ${line}`).toBe(true);

    // The panel of the milestone itself, from My tasks, where it is one of Layla's own: folded, its dates say when it is expected
    // and why; unfolded, the plan's day stands under the plan's name.
    await page.goto('/run/tasks?view=mine');
    const work = tasksWords(locale, '2027-03-10');
    const golive = page.getByRole('main').getByRole('button', { name: GO_LIVE }).first();
    await expect(golive).toBeVisible();
    const lands = (await linesOf(page.getByRole('main'))).filter((l) => new RegExp(spaced(work.fill(work.mine.lands, { date: EXPECTED[locale].source }))).test(l));
    expect(lands.length).toBeGreaterThan(0);
    for (const line of lands) expect(line).toMatch(new RegExp(spaced(work.mine.basis)));
    await golive.click();
    const sheet = page.getByRole('dialog', { name: GO_LIVE });
    const dates = taskPanelWords(locale, '2027-03-10').dates;
    const fold = sheet.getByRole('button', { name: new RegExp(`^${dates.title}\\. `) });
    await expect(fold).toContainText(EXPECTED[locale]);
    await expect(fold).toContainText(based);
    expect((await linesOf(sheet)).filter((l) => PLANNED[locale].test(l))).toEqual([]);
    await fold.click();
    await expect(sheet.getByRole('button', { name: new RegExp(`^${dates.on}: `) })).toContainText(PLANNED[locale]);
    const facts = await linesOf(sheet);
    expect(facts[facts.findIndex((l) => l === dates.plan) + 1]).toMatch(EXPECTED[locale]);

    // The move is about the plan as it stands, so what it lists names each task's day now and the one it would become.
    await page.goto('/today');
    await moves.getByRole('button', { name: dayWords(locale, '2027-03-10').seeAll(24), exact: true }).click();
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
  // Today counts what the two late tasks hold up, and says how late each is as Commitments does. It counts late work in one tile, with the same numbers.
  await expect(leads(page, /^\d+ commitments wait on two late tasks$/)).toBeVisible();
  await expect(darkTile(page).getByRole('button', { name: new RegExp(`^${DESIGN} .*24 days late$`) })).toBeVisible();
  await expect(darkTile(page).getByRole('button', { name: new RegExp(`^${PROTOTYPE} .*28 days late$`) })).toBeVisible();
  await expect(tile(page, 'Commitments').getByRole('img', { name: /^28 commitments: 4 done, 5 late, 3 at risk and 16 to come\.$/ })).toBeVisible();
  const counted = (await linesOf(page.getByRole('main'))).join('\n').match(/\d+\s(late|at risk)\b/g) ?? [];
  for (const count of counted) expect(count.replace(/\s/g, ' ')).toMatch(/^(5 late|3 at risk)$/);
  await page.goto('/run');
  await expect(page.getByRole('heading', { name: '5 commitments are past their dates' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('3 at risk, can’t start on their dates');
  await expect(page.getByRole('main')).toContainText(/12\s*were planned to start by now/);
  await page.goto('/run/commitments?view=list');
  await expect(page.getByRole('main')).toContainText('24 open: 5 late, 3 at risk');
  await page.goto('/run/tasks?view=list');
  // Tasks and the Schedule count them on the words that show them: how many tasks there are, and how many of them are late.
  for (const at of [null, '/plan/schedule']) {
    if (at) await page.goto(at);
    await expect(page.getByRole('main').getByRole('button', { name: 'All 28', exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Late 5', exact: true })).toBeVisible();
  }

  // Yousef's own page counts Yousef's tasks alone.
  const yousef = await open(browser, 'yousef', '/today');
  await expect(leads(yousef, /^\d+ commitments wait on your late task$/)).toBeVisible();
  await expect(tile(yousef, 'Your commitments').getByRole('img', { name: /, 1 late, / })).toBeVisible();
  await expect(yousef.getByRole('main')).not.toContainText(/[2-9]\slate\b/);
  await yousef.goto('/run/tasks');
  await expect(yousef.getByRole('main').getByText(/^1\slate, 6\slater$/)).toBeVisible();
  await expect(yousef.getByRole('main')).not.toContainText(/5\slate/);
});

test('TA4: a date gone by stands under its own heading, and Coming up starts today', async ({ browser }) => {
  const page = await open(browser, 'layla', '/plan/contract?view=dates');
  const { passed, coming_up: coming } = en.dates.groups;
  await page.getByRole('button', { name: 'Show as a list' }).click();
  const dates = page.getByRole('dialog', { name: 'Dates in the contract' });
  const gone = dates.getByRole('list', { name: passed });
  await expect(gone).toContainText('Solution design accepted');
  await expect(gone).toContainText(/7\sMar/);
  await expect(dates.getByRole('list', { name: coming })).toContainText('Integration complete');
  await expect(dates.getByRole('list', { name: coming })).not.toContainText(/\sMar(ch)?\b|Solution design accepted/);

  await page.goto('/plan');
  await expectPage(page, 'Plan');
  await expect(tile(page, passed).getByRole('list', { name: passed })).toContainText('Solution design accepted');
  await expect(tile(page, coming).getByRole('list', { name: coming })).not.toContainText('Solution design accepted');
  const under = await linesOf(page.getByRole('main'));
  const next = under.slice(under.indexOf(coming) + 1);
  expect(under.indexOf(passed)).toBeGreaterThan(-1);
  expect(under.indexOf(passed)).toBeLessThan(under.indexOf(coming));
  expect(next).toContain('Integration complete');
  expect(next).not.toContain('Solution design accepted');

  await page.goto('/today');
  // Today says that it has passed where it says what waits for the late work, and what is coming up starts today.
  const main = page.getByRole('main');
  await darkTile(page).getByRole('button', { name: /See what waits$/ }).click();
  const behind = page.getByRole('dialog', { name: 'What waits on two late tasks' });
  await expect(behind.getByRole('listitem').filter({ hasText: 'Solution design accepted' })).toContainText(/7\sMar\s*3\sdays late/);
  await behind.getByRole('button', { name: 'Close', exact: true }).click();
  const ahead = main.getByRole('list').filter({ hasText: 'Build secure messaging' });
  await expect(ahead.getByRole('listitem').first()).toContainText(/15\s*March/);
  await expect(ahead).not.toContainText('Solution design accepted');
  await page.goto('/today/all');
  await expect(main.getByText('Coming up', { exact: true })).toHaveCount(0);
  await main.getByRole('button', { name: 'Solution design accepted: 3 people wait on you', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Solution design accepted', exact: true })).toContainText(/3\sdays\slate, due 7\sMarch/);
});

test('TA5: the drawings say what they hold: risk names, the current place, the project’s colour, Arabic names and table headings', async ({ browser }) => {
  // A risk's name is read as words where the sponsor's Today gives it: no word is broken over two lines, and on a desktop
  // the name takes two lines at most. On a tablet the longest of these three names takes three.
  const risks = ['The testing release is planned for the wrong one of its two dates.', 'Scope disputes because Annex A is missing.', 'The production environment is late because hosting is not approved.'];
  for (const size of ['desktop', 'tablet'] as const) {
    const omar = await open(browser, 'omar', `/sponsor?project=${DEMO.project}`, { size });
    for (const risk of risks) {
      const names = tile(omar, 'What could make it worse').getByText(risk);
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

  // In an Arabic line the word before a name stands apart from it, whether the two are in one line of words or in two boxes side by side.
  const arabic = await open(browser, 'layla', '/run/tasks?view=mine', { locale: 'ar' });
  await expect(arabic.getByText(tasksWords('ar', '2027-03-10').mine.waits, { exact: true })).toBeVisible();
  const gaps = await arabic.getByRole('main').evaluate((main) => {
    const found: { between: string; gap: number }[] = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let last: { letter: string; box: DOMRect } | null = null;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      for (const { 0: letter, index } of (n.textContent ?? '').matchAll(/[\p{Script=Arabic}A-Za-z]/gu)) {
        const at = document.createRange();
        at.setStart(n, index);
        at.setEnd(n, index + letter.length);
        const box = at.getBoundingClientRect();
        if (!box.width) continue;
        // A Latin letter straight after an Arabic one, on its line and to its left, begins a name in the sentence.
        const line = last && Math.abs(last.box.bottom - box.bottom) < 4 && box.left < last.box.left;
        if (line && /[A-Za-z]/.test(letter) && /\p{Script=Arabic}/u.test(last!.letter)) {
          // The run of letters that this one opens, on this line: its right edge is what stands beside the word.
          const words = document.createRange();
          words.selectNodeContents(n);
          const run = [...words.getClientRects()].find((r) => r.left <= box.left + 1 && r.right >= box.right - 1 && r.top <= box.bottom && r.bottom >= box.top) ?? box;
          found.push({ between: `${last!.letter} ${n.textContent}`, gap: last!.box.left - run.right });
        }
        last = { letter, box };
      }
    }
    return found;
  });
  expect(gaps.length).toBeGreaterThan(0);
  for (const { between, gap } of gaps) expect(gap, between).toBeGreaterThan(2);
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
  const page = await open(browser, 'layla', '/run/tasks?view=mine');
  await page.getByRole('main').getByRole('button', { name: 'Solution design accepted', exact: true }).first().click();
  const sheet = panelOf(page, 'Solution design accepted');
  // Both late pieces are named with who has them and how late they are, and what stands straight before it under its order.
  const before = sheet.getByRole('list', { name: 'Waits for', exact: true });
  for (const [name, owner, late] of [[DESIGN, 'Yousef Karim', 24], [PROTOTYPE, 'Dana Yassin', 28]] as const) {
    const piece = before.getByRole('listitem').filter({ hasText: name });
    await expect(piece).toContainText(owner);
    await expect(piece).toContainText(new RegExp(`${late}\\sdays late`));
  }
  await unfold(sheet, 'Order');
  await expect(sheet.getByRole('list', { name: 'Starts after', exact: true })).toContainText(REVIEW);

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
  // Both languages at both sizes, two pages each, and then the project moves on.
  test.setTimeout(180_000);
  const late = { en: /late|past (its|their) date/i, ar: /متأخر|فات موعد|تجاوز/ } as const;
  for (const locale of ['en', 'ar'] as const) {
    const m = WORDS[locale];
    for (const size of ['desktop', 'phone'] as const) {
      const page = await open(browser, 'salma', '/today', { size, locale });
      const main = page.getByRole('main');
      await expect(leads(page, locale === 'en' ? 'Your next step waits for two deliveries' : 'خطوتك التالية بانتظار تسليمين')).toBeVisible();
      await expect(main.getByRole('listitem').filter({ hasText: REVIEW }).first()).toContainText(locale === 'en' ? 'Waits for both' : 'بانتظارهما');
      // Nothing on their page is said to be past its date, theirs or ours.
      await expect(main, `${locale} ${size}`).not.toContainText(late[locale]);
      for (const name of [PROTOTYPE, DESIGN]) await expect(main, `${locale} ${size}`).not.toContainText(name);
      // No place in the navigation carries a number: nothing needs them.
      const places = page.getByRole('navigation', { name: m.nav.mainNavigation }).getByRole('link');
      await expect(places.first()).toBeVisible();
      expect((await places.allInnerTexts()).join(' '), `${locale} ${size}`).not.toMatch(/\d/);
      await page.goto('/run/commitments');
      const { side, yoursFirst } = waitWords(locale, '2027-03-10');
      const owes = page.getByRole('list', { name: side.owes });
      await expect(owes).toContainText(drawn(interpolate(commitmentPageWords(locale, '2027-03-10').waitsOnAlone, { what: comesFirstText(locale, [], 2) })));
      await expect(owes).toContainText(unmarked(m.overview.guestNothingYet));
      // Nothing on the page is late and nothing asks for a date; our milestone, which comes after their piece, says so with the contract's date.
      const all = page.getByRole('main');
      await expect(all.getByText(m.commitments.overdue, { exact: true })).toHaveCount(0);
      await expect(all, `${locale} ${size}`).not.toContainText(side.give);
      const promised = page.getByRole('list', { name: side.owed }).getByRole('listitem').filter({ hasText: 'Solution design accepted' });
      for (const words of [locale === 'en' ? '7 Mar' : '7 مارس', yoursFirst(true), REVIEW]) await expect(promised).toContainText(words);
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
  await expect(leads(salma, '10 days late')).toBeVisible();
  await expect(salma.getByRole('main')).toContainText(REVIEW);
  await expect(salma.getByRole('main')).toContainText('10 days late');
  await darkTile(salma).getByRole('button', { name: 'Say when it will be done', exact: true }).click();
  await expect(salma.getByRole('dialog').getByRole('radiogroup', { name: 'The day it will be done' })).toBeVisible();
  await salma.goto('/run/commitments');
  // Late now, it leads their page.
  await expect(darkTile(salma)).toContainText(REVIEW);
  await expect(darkTile(salma)).toContainText('28 Feb');
});
