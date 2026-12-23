import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { ar, en, finishBasis, interpolate, isolate, piecesText, pluralise, scheduleWords, taskPanelWords, tasksWords, type Locale } from '@almodeer/i18n';
import { resetDatabase } from '../global-setup';
import { confirmFacts, confirmRegisters, DEMO, ensureReading, expectAccessible, planTasks, presetLook, showMore, signInAs, startRegisters, trpc, USERS } from './helpers';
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
 *   untouched plan's 22 August, which only the move sheet names; a finished project says the day it was done.
 * - TA2: how much is late and at risk: 5 and 3 on Today, Run, Commitments and Tasks, and one's own on My tasks.
 * - TA3: a client's piece that waits for our late work is never the client's to answer for, until it can start.
 * - TA4: a date gone by stands under "Passed and not marked", never under "Coming up".
 * - TA5: the drawings that lost what they say: the risk names, the folded sidebar's current place, the project's colour, an
 *   Arabic line's names and the full table's headings.
 * - TA6: a held-up task names its cause under "What it waits on", and Fix on a grouped gap opens its entries.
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
    // A page may keep the words of a line together, so any space counts as one.
    const spaced = (words: string) => words.replace(/ /g, '\\s');
    const based = new RegExp(spaced(basis), 'i');
    /** 26 September stands beside its basis, in the milestone's own label under the note that gives it, or in the move's own offer. */
    const rests = async (page: Page, part: Locator, where: string) => {
      const lines = await linesOf(part);
      expect(lines.filter((l) => PLANNED[locale].test(l)), where).toEqual([]);
      const said = lines.filter((l) => EXPECTED[locale].test(l) && !new RegExp(`^${EXPECTED[locale].source}$`).test(l));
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
  await expect(page.getByTestId('work-card')).toContainText(sentence);
  await page.goto('/run/commitments');
  await expect(page.getByRole('main')).toContainText('24 open · 5 late · 3 at risk');
  await page.goto('/run/tasks?view=list');
  // Tasks and the Schedule count them on the word that shows them, beside how many tasks there are.
  for (const at of [null, '/plan/schedule']) {
    if (at) await page.goto(at);
    await expect(page.getByRole('main').getByText(/^28\stasks$/)).toBeVisible();
    await expect(page.getByRole('main').getByRole('button', { name: 'Late 5', exact: true })).toBeVisible();
  }

  // Yousef's own page counts Yousef's tasks; the project's count says that it is the project's.
  const yousef = await open(browser, 'yousef', '/today');
  await expect(yousef.getByTestId('status-late')).toHaveText('5 late tasks in the project');
  await yousef.goto('/run/tasks');
  await expect(yousef.getByRole('main').getByText(/^1\slate, 6\slater$/)).toBeVisible();
  await expect(yousef.getByRole('main')).not.toContainText(/5\slate/);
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
  const refused = { en: [en.commitments.overdue, 'past its date', en.commitments.whenLand], ar: [ar.commitments.overdue, ar.commitments.whenLand] } as const;
  for (const locale of ['en', 'ar'] as const) {
    const m = WORDS[locale];
    const waiting = `${waitsSentence(locale)} ${m.overview.guestNothingYet}`;
    for (const size of ['desktop', 'phone'] as const) {
      const page = await open(browser, 'salma', '/today', { size, locale });
      const main = page.getByRole('main');
      await expect(main).toContainText(waiting);
      // One thing is past its date, and it is ours: Solution design accepted, counted under what is owed to their side.
      const ours = `${pluralise(locale, m.commitments.owes, 7)} · ${pluralise(locale, m.overview.guestPastDate, 1)}`;
      await expect(main).toContainText(ours);
      const theirs = (await main.innerText()).replace(ours, '');
      for (const words of refused[locale]) expect(theirs, `${locale} ${size}`).not.toContain(words);
      // No place in the navigation carries a number: the only figures there are the contract's date, over the places.
      const places = page.getByRole('navigation').filter({ visible: true }).first().getByRole('link');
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
  await expect(salma.getByRole('main')).toContainText(REVIEW);
  await expect(salma.getByRole('main')).not.toContainText(en.overview.guestNothingYet);
  await expect(salma.getByRole('main')).toContainText(pluralise('en', en.overview.guestOverdue, 10, { name: REVIEW }));
  await salma.goto('/run/commitments');
  await expect(salma.getByRole('list', { name: en.commitments.partyGroups.owes })).toContainText('28 Feb');
});

/** "Client review of the design waits for two pieces from the project team: … and …." */
function waitsSentence(locale: Locale): string {
  return interpolate(WORDS[locale].overview.guestWaitsForTwo, { name: REVIEW, pieces: piecesText(locale, [PROTOTYPE, DESIGN]) });
}
