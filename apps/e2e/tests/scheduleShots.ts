import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { scheduleWords, settingsPageWords, taskPanelWords, tasksWords } from '@almodeer/i18n';
import { DEMO, trpc, whole } from './helpers';
import { exactly, show, shownBy } from './plan-pages';
import { anyCount, DAY, loads, localeOf, notLoaded, openTaskPanel, phoneSized, planReady, SDD, wordsOf } from './shot-page';
import { failAnswer, rewriteAnswer } from './shot-states';

/**
 * The screenshot matrix's shots of the Schedule beyond its first look, and of a task's panel at work, on the Qamar patient
 * portal as seeded: the dates as planned, what can be shown and what is laid over the bars, all that its menu holds, the
 * unfinished work from today with the one press that moves it, what would move and by how much, several tasks chosen, a task
 * being added, rows pasted, the working days with what a change to them moves, its files in and out, the page with no plan
 * yet, on its way and not read, a task's dates and all that waits on it, and a link to a task that somebody deleted. Tasks
 * has what narrows its list, and a task added there. The last one adds a task and deletes it, which leaves the plan as it was.
 */
export interface ScheduleShot {
  name: string;
  signedIn: boolean;
  path: string | ((request: APIRequestContext) => Promise<string>);
  before?: (page: Page) => Promise<void>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

const HOME = '/plan/schedule';
const CHOSEN = ['Build appointment booking', 'Build test results and prescription renewals'] as const;
const GONE = 'Order the interface licences';
/** Waits for the environments, which are late, in every picture of the demo; and what nothing late or at risk stands before yet. */
const HELD = 'Build secure messaging';
const AHEAD = 'System testing';

const main = (p: Page) => p.getByRole('main');
const words = (ar: boolean) => scheduleWords(localeOf(ar), DAY);

/** One of the ways in the Schedule's own menu, or in the one of what is laid over the bars. */
async function way(p: Page, menu: string, name: string): Promise<Locator> {
  await main(p).getByRole('button', { name: menu, exact: true }).click();
  const open = p.getByRole('menu', { name: menu });
  await expect(open).toBeVisible();
  return open.locator('[role^="menuitem"]').filter({ hasText: new RegExp(`^${exactly(name)}`) });
}

/** Everything unfinished, as if it started today. */
async function fromToday(p: Page, ar: boolean): Promise<void> {
  const { reading } = words(ar);
  await planReady(p, ar);
  if (phoneSized(p)) return show(p, reading.today);
  await p.getByRole('group', { name: reading.label }).getByRole('button', { name: reading.today, exact: true }).click();
}

/** A panel that the Schedule opened from its menu. */
async function panelFrom(p: Page, ar: boolean, name: string, title: string): Promise<void> {
  await planReady(p, ar);
  await (await way(p, words(ar).more, name)).click();
  await expect(p.getByRole('dialog', { name: title })).toBeVisible();
}

/** A task that was added, and deleted again: the link to it is all that is left. */
async function deleted(request: APIRequestContext): Promise<string> {
  const { id, version } = await trpc<{ id: string; version: number }>(request, 'plan.addTask', { projectId: DEMO.project, name: GONE, afterTaskId: null }, 'mutation');
  await trpc(request, 'plan.deleteTasks', { projectId: DEMO.project, tasks: [{ taskId: id, version }] }, 'mutation');
  return `${HOME}?task=${id}`;
}

/** Opens one part of a task's panel, which stands folded until it is asked for. */
async function part(panel: Locator, title: string): Promise<void> {
  const head = panel.getByRole('heading', { level: 3 }).getByRole('button', { name: new RegExp(`^${exactly(title)}`) });
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
  await expect(head).toHaveAttribute('aria-expanded', 'true');
  await head.evaluate((node) => node.scrollIntoView({ block: 'start' }));
}

export function scheduleShots(): ScheduleShot[] {
  return [
    { name: 'schedule-planned', signedIn: true, path: HOME, ready: planReady },
    {
      // The critical path, the links and the baseline over the bars. A phone draws no bars, and shows what is late alone.
      name: 'schedule-layers',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        const w = words(ar);
        await planReady(p, ar);
        if (phoneSized(p)) {
          await show(p, w.filters.late);
          await expect(main(p).getByText(SDD).first()).toBeVisible();
          return expect(main(p).getByText(AHEAD)).toHaveCount(0);
        }
        const menu = (p.viewportSize()?.width ?? 0) < 1100 ? w.more : w.show;
        const layer = (name: string) => p.getByRole('menu', { name: menu }).getByRole('menuitemcheckbox').filter({ hasText: new RegExp(`^${exactly(name)}`) });
        await (await way(p, menu, w.layers.path)).click();
        await layer(w.layers.links).click();
        for (const name of [w.layers.path, w.layers.links]) await expect(layer(name)).toHaveAttribute('aria-checked', 'true');
        await p.keyboard.press('Escape');
        await expect(p.getByRole('menu')).toHaveCount(0);
      },
    },
    {
      // What can be drawn over the bars, from the menu that holds it. A phone has the ways to look at the plan, and which of it.
      name: 'schedule-show',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        const { show: menu, more } = words(ar);
        await planReady(p, ar);
        if (phoneSized(p)) {
          await shownBy(p).click();
          return expect(p.getByRole('dialog').getByRole('radio').first()).toBeVisible();
        }
        await way(p, (p.viewportSize()?.width ?? 0) < 1100 ? more : menu, words(ar).layers.path);
      },
    },
    {
      name: 'schedule-more',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        await planReady(p, ar);
        await expect(await way(p, words(ar).more, words(ar).workingDays)).toBeVisible();
      },
    },
    {
      // The unfinished work as if it started today, with the page's one action before it is pressed.
      name: 'schedule-from-today',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        await fromToday(p, ar);
        await expect(main(p).getByRole('button', { name: anyCount((n) => words(ar).count(words(ar).foot.move, n)) })).toBeVisible();
      },
    },
    {
      // What would move, with both days of each, and the contract's dates that it would miss.
      name: 'schedule-moves',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        await fromToday(p, ar);
        await main(p).getByRole('button', { name: words(ar).foot.see, exact: true }).click();
        await expect(p.getByRole('dialog').getByRole('listitem').first()).toBeVisible();
      },
    },
    {
      name: 'schedule-chosen',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        const w = words(ar);
        await planReady(p, ar);
        if ((p.viewportSize()?.width ?? 0) < 1100) await (await way(p, w.more, w.chooseSeveral)).click();
        for (const name of CHOSEN) await main(p).getByRole('checkbox', { name: new RegExp(`^${exactly(w.fill(w.choose, { name }))}`) }).click();
        await expect(p.getByRole('toolbar', { name: w.bulk.label })).toContainText(w.count(w.chosen, CHOSEN.length));
      },
    },
    {
      name: 'schedule-adding',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        const { add, adding } = words(ar);
        await planReady(p, ar);
        await main(p).getByRole('button', { name: add, exact: true }).click();
        const name = phoneSized(p) ? p.getByRole('dialog', { name: add }).getByRole('textbox').first() : p.getByRole('textbox', { name: adding.task });
        await name.fill(ar ? 'طلب تراخيص الربط' : GONE);
      },
    },
    {
      name: 'schedule-paste',
      signedIn: true,
      path: HOME,
      // The page asks the server what the rows would add; they are read from the clipboard as a press of the keys gives them.
      ready: async (p, ar) => {
        await planReady(p, ar);
        await p.evaluate((rows) => {
          const data = new DataTransfer();
          data.setData('text/plain', rows);
          document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        }, 'Draft the test plan\t4 days\tLina Farouk\nReview the test plan\t2\t\n');
        const sheet = p.getByRole('dialog', { name: wordsOf(ar).m.plan.paste.title });
        await expect(sheet.getByTestId('import-preview')).toBeVisible();
      },
    },
    { name: 'schedule-days', signedIn: true, path: HOME, ready: (p, ar) => panelFrom(p, ar, words(ar).workingDays, settingsPageWords(localeOf(ar)).week.title) },
    {
      // A working day fewer, and what it moves, before it is made.
      name: 'schedule-days-moved',
      signedIn: true,
      path: HOME,
      ready: async (p, ar) => {
        const { week, moves } = settingsPageWords(localeOf(ar));
        await panelFrom(p, ar, words(ar).workingDays, week.title);
        const panel = p.getByRole('dialog', { name: week.title });
        await panel.getByRole('button', { name: new RegExp(`${ar ? 'الخميس' : 'Thursday'}$`) }).click();
        await expect(panel.getByText(moves.title, { exact: true })).toBeVisible();
        await expect(panel.getByRole('row').nth(1)).toBeVisible();
      },
    },
    { name: 'schedule-import', signedIn: true, path: HOME, ready: (p, ar) => panelFrom(p, ar, words(ar).import, wordsOf(ar).m.transfer.importTitle) },
    { name: 'schedule-export', signedIn: true, path: HOME, ready: (p, ar) => panelFrom(p, ar, words(ar).export, wordsOf(ar).m.transfer.exportTitle) },
    {
      name: 'schedule-empty',
      signedIn: true,
      path: HOME,
      before: (p) =>
        rewriteAnswer(p, 'plan.get', (data) => {
          const plan = data as { counts: Record<string, unknown> };
          const none = Object.fromEntries(Object.entries(plan.counts).map(([name, count]) => [name, typeof count === 'number' ? 0 : count]));
          return { ...plan, tasks: [], links: [], criticalPath: [], keyDate: null, baseline: null, counts: none };
        }),
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.plan);
        await expect(main(p).getByText(words(ar).empty.title, { exact: true })).toBeVisible();
      },
    },
    {
      name: 'schedule-loading',
      signedIn: true,
      path: HOME,
      // The plan held back, so the page's shape shows.
      before: async (p) => {
        await p.route(/\/trpc\/[^?]*plan\.get(,|\?|$)/, () => undefined);
      },
      ready: (p) => loads(main(p)),
    },
    { name: 'schedule-error', signedIn: true, path: HOME, before: (p) => failAnswer(p, 'plan.get'), ready: (p, ar) => notLoaded(main(p), ar) },
    { name: 'task-dates', signedIn: true, path: HOME, ready: async (p, ar) => part(await openTaskPanel(p, ar, 'Integrate with the hospital information system'), taskPanelWords(localeOf(ar), DAY).dates.title) },
    { name: 'task-waits', signedIn: true, path: HOME, ready: async (p, ar) => part(await openTaskPanel(p, ar, 'Integrate with the hospital information system'), taskPanelWords(localeOf(ar), DAY).waits.fold) },
    {
      name: 'tasks-late',
      signedIn: true,
      path: '/run/tasks?view=list&filter=risk',
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.tasks);
        // One that is late, one that is at risk because it waits for late work, and none of what is well ahead.
        for (const name of [SDD, HELD]) await expect(main(p).getByText(name).first()).toBeVisible();
        await expect(main(p).getByText(AHEAD)).toHaveCount(0);
      },
    },
    {
      // Whose work, which phase and what is due, over the list.
      name: 'tasks-filter',
      signedIn: true,
      path: '/run/tasks?view=list',
      ready: async (p, ar) => {
        const { filter, narrow } = tasksWords(localeOf(ar), DAY);
        await whole(p, wordsOf(ar).m.nav.tasks);
        if (phoneSized(p)) {
          await shownBy(p).click();
          await p.getByRole('dialog').getByRole('button', { name: wordsOf(ar).m.feel.narrowBy, exact: true }).click();
        } else await main(p).getByRole('button', { name: filter, exact: true }).click();
        await expect(p.getByRole('dialog', { name: narrow.title })).toBeVisible();
      },
    },
    {
      name: 'tasks-adding',
      signedIn: true,
      path: '/run/tasks?view=list',
      ready: async (p, ar) => {
        await whole(p, wordsOf(ar).m.nav.tasks);
        await main(p).getByRole('button', { name: words(ar).add, exact: true }).click();
        await p.getByRole('dialog', { name: wordsOf(ar).m.handheld.quickAdd.title }).getByRole('textbox').first().fill(ar ? 'طلب تراخيص الربط' : GONE);
      },
    },
    { name: 'tasks-loading', signedIn: true, path: '/run/tasks?view=list', before: async (p) => void (await p.route(/\/trpc\/[^?]*plan\.get(,|\?|$)/, () => undefined)), ready: (p) => loads(main(p)) },
    {
      name: 'task-deleted',
      signedIn: true,
      path: deleted,
      ready: async (p, ar) => {
        const w = taskPanelWords(localeOf(ar), DAY);
        const panel = p.getByRole('dialog', { name: w.deleted.title });
        await expect(panel).toContainText(GONE);
        await expect(panel.getByRole('button', { name: w.deleted.back })).toBeVisible();
      },
    },
  ];
}
