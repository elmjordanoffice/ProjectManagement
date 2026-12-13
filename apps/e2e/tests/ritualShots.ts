import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { USERS } from './helpers';
import { ensureWadiGhaim } from './wadiGhaim';

/**
 * The screenshot matrix's shots of step 3f-a's ceremonies and agile charts (docs/delivery-and-agile.md
 * sections 10 to 12), on Wadi Ghaim refill app as its fixture leaves it on 10 March 2027: Lina's
 * stand-up card on Lina's own Today, Sprint 3's review and retrospective as Yousef Karim recorded
 * them, Sprint 4's burndown on Run → Sprint, and done per sprint and Release 1's progress on Report →
 * Health. The fixture is played the first time a shot needs it.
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

/** Brings a part of the page to the middle of the screen, clear of a phone's navigation bar, so the shot shows it whole where it fits. */
async function toTop(page: Page, id: string) {
  const target = page.getByTestId(id);
  await expect(target).toBeVisible();
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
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
      ready: (p) => toTop(p, 'standup-card'),
    },
    {
      name: 'sprint-burndown',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint',
      project,
      ready: (p) => expect(p.getByTestId('burndown-title')).toBeVisible(),
    },
    {
      name: 'standup-summary',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint?view=standup',
      project,
      ready: (p) => expect(p.getByTestId('standup-summary')).toBeVisible(),
    },
    {
      name: 'sprint-review',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint/3/review',
      project,
      ready: (p) => expect(p.getByTestId('review-sentence')).toBeVisible(),
    },
    {
      name: 'sprint-retrospective',
      signedIn: true,
      as: 'yousef',
      path: '/run/sprint/3/retrospective',
      project,
      ready: (p) => expect(p.getByTestId('retro-try')).toBeVisible(),
    },
    {
      name: 'velocity',
      signedIn: true,
      as: 'layla',
      path: '/report/health',
      project,
      ready: (p) => toTop(p, 'velocity-title'),
    },
    {
      name: 'release-progress',
      signedIn: true,
      as: 'layla',
      path: '/report/health',
      project,
      ready: (p) => toTop(p, 'release-1'),
    },
  ];
}
