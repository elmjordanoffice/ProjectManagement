import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { sprintPageWords } from '@almodeer/i18n';
import { USERS, drawn, whole } from './helpers';
import { DAY, localeOf, toTop, wordsOf } from './shot-page';
import { ensureWadiGhaim } from './wadi-ghaim';

/**
 * The screenshot matrix's shots of step 3f-a's ceremonies and agile charts (docs/delivery-and-agile.md
 * sections 10 to 12), on Wadi Ghaim refill app as its fixture leaves it on 10 March 2027: Lina's
 * stand-up over Lina's own Today, Sprint 3's review and retrospective as Yousef Karim recorded
 * them, the stand-up on Run → Sprint, and how likely each release is to be done by its day on Report
 * → Health, beside the Schedule. What each sprint finished is on Backlog, with its releases (`backlog-releases`), and
 * Run → Sprint's own view, with Sprint 4's burndown, is the `sprint` shot of the work in
 * sprints. The fixture is played the first time a shot needs it.
 */
export interface RitualShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  /** Before the app opens, as someone who reads the project: the project the app opens on. */
  project: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** The stand-up over the reader's own Today, opened from the tile that asks for it or, once it is answered, from the page's foot. */
export async function openStandup(page: Page, ar: boolean): Promise<Locator> {
  const { m } = wordsOf(ar);
  await whole(page, m.nav.spaces.today);
  const main = page.getByRole('main');
  await main
    .getByRole('button', { name: drawn(m.day.matter.answerStandup), exact: true })
    .or(main.getByRole('button', { name: drawn(m.day.foot.standup), exact: true }))
    .first()
    .click();
  const panel = page.getByRole('dialog', { name: m.agile.standup.card });
  await expect(panel.getByRole('textbox', { name: sprintPageWords(localeOf(ar), DAY).standup.today })).toBeVisible();
  return panel;
}

/** A sprint's own record is open: how it went, and nothing on its way. */
async function recorded(page: Page, part: string) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByTestId(part)).toBeVisible();
  await expect(page.getByRole('main').getByTestId('loading')).toHaveCount(0);
}

const project = (request: APIRequestContext) => ensureWadiGhaim(request);

export function ritualShots(): RitualShot[] {
  return [
    {
      name: 'standup',
      signedIn: true,
      as: 'lina',
      path: '/today',
      project,
      ready: async (p, ar) => void (await openStandup(p, ar)),
    },
    {
      name: 'standup-summary',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint?view=standup',
      project,
      ready: async (p, ar) => {
        const { standup, sprint } = sprintPageWords(localeOf(ar), DAY);
        await whole(p, sprint({ number: 4, name: null }));
        // How many answers have come, and a row of each who can tell him in person, with the one way to write it down.
        await expect(p.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
        const others = p.getByRole('main').getByRole('list', { name: standup.others });
        await expect(others.getByRole('listitem').first().getByRole('button')).toBeVisible();
      },
    },
    {
      name: 'sprint-review',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint/3/review',
      project,
      ready: (p) => recorded(p, 'review-held'),
    },
    {
      name: 'sprint-retrospective',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint/3/retrospective',
      project,
      ready: (p) => recorded(p, 'retro-try'),
    },
    {
      name: 'release-progress',
      signedIn: true,
      as: 'layla',
      path: '/report/health?ring=schedule',
      project,
      ready: async (p) => {
        await recorded(p, 'health-releases');
        await expect(p.getByTestId('health-releases').getByRole('listitem').first()).toBeVisible();
        await toTop(p.getByTestId('health-releases'));
      },
    },
  ];
}
