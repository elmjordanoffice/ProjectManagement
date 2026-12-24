import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { approachName, newProjectPageWords, organisationPageWords, settingsPageWords, type Messages } from '@almodeer/i18n';
import { setLook, trpc, whole } from './helpers';
import { choose, makeProject } from './new-projects';
import { localeOf, toTop, wordsOf } from './shot-page';

/**
 * The screenshot matrix's shots of step 3f-a's new projects (docs/delivery-and-agile.md sections 4, 5
 * and 4.7): a new project's three steps, the project's settings with Deputy's suggested
 * approach and once one is chosen, and the Organisation area's pages; its projects are the portfolio, which has shots of
 * its own (portfolioShots.ts). The suggestion is the
 * HAND-WRITTEN answer of fixtures/wadi-ghaim-reading.ts, about the fictional Wadi Ghaim contract.
 */
export interface ProjectShot {
  name: string;
  signedIn: boolean;
  path: string;
  as?: 'layla' | 'maha';
  /** The project the shot opens, made as the project manager before the app opens. */
  project?: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Wadi Ghaim refill app, read, with Deputy's suggestion waiting: made once for the run. */
let suggestedWork: Promise<string> | null = null;
const suggestedProject = (request: APIRequestContext) =>
  (suggestedWork ??= (async () => {
    const list = await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query');
    const found = list.find((p) => p.code === 'WGS');
    if (found) return found.id;
    // Deputy writes in the language of the project manager it runs as: English, as journey F1 has it.
    await setLook(request, 'en', 'light');
    return (await makeProject(request, { name: 'Wadi Ghaim refill app', code: 'WGS', approach: 'later', contract: 'read' })).projectId;
  })());

/** Wadi Ghaim refill app in Mixed, as chosen from the suggestion: made once for the run. */
let mixedWork: Promise<string> | null = null;
const mixedProject = (request: APIRequestContext) =>
  (mixedWork ??= (async () => {
    const list = await trpc<{ id: string; code: string }[]>(request, 'projects.list', undefined, 'query');
    const found = list.find((p) => p.code === 'WGX');
    if (found) return found.id;
    await setLook(request, 'en', 'light');
    const { projectId } = await makeProject(request, { name: 'Wadi Ghaim refill app, in Mixed', code: 'WGX', approach: 'later', contract: 'read' });
    await choose(request, projectId, 'mixed');
    return projectId;
  })());

/** A new project at one of its steps, with what the steps before it need filled in. */
async function startAt(page: Page, ar: boolean, step: 'start' | 'about' | 'people') {
  const w = newProjectPageWords(localeOf(ar));
  await expect(page.getByRole('button', { name: w.contract.choose })).toBeVisible();
  if (step === 'start') return;
  await page.getByRole('button', { name: w.contract.blank }).click();
  await page.getByRole('textbox', { name: w.details.name }).fill('Wadi Ghaim refill app');
  await page.getByRole('textbox', { name: w.client }).fill('Wadi Ghaim Pharmacies');
  if (step === 'about') return;
  await page.getByRole('button', { name: w.details.next }).click();
  await page.getByRole('button', { name: w.people.add }).first().click();
  const person = page.getByRole('dialog', { name: w.people.add });
  await person.getByRole('textbox', { name: w.person.name }).fill('Hana Aziz');
  await person.getByRole('textbox', { name: w.person.email }).fill('hana@sarab.example');
  await person.getByRole('button', { name: w.person.add }).click();
  await expect(person).toHaveCount(0);
}

/** An Organisation page as Maha Qasim, an owner of the organisation, once it holds what it lists. */
const organisation = (page: 'members' | 'templates' | 'settings', shows: (w: ReturnType<typeof organisationPageWords>, m: Messages) => readonly string[]): ProjectShot => ({
  name: `organisation-${page}`,
  signedIn: true,
  as: 'maha',
  path: `/organisation/${page}`,
  ready: async (p, ar) => {
    const { m, locale } = wordsOf(ar);
    await whole(p, m.projects.organisation.pages[page]);
    const [first, ...others] = shows(organisationPageWords(locale), m).map((name) => p.getByRole('main').getByRole('list', { name, exact: true }).or(p.getByRole('main').getByRole('region', { name, exact: true })));
    await expect(others.reduce((a, b) => a.or(b), first!).first()).toBeVisible();
  },
});

/** The part of a project's settings that says how the work runs. */
const wayOfWorking = async (page: Page, ar: boolean) => {
  const { m, locale } = wordsOf(ar);
  await whole(page, m.settings.title);
  return page.getByRole('main').getByRole('region', { name: settingsPageWords(locale).way.title, exact: true });
};

export function projectShots(): ProjectShot[] {
  return [
    { name: 'new-project-start', signedIn: true, path: '/projects/new', ready: (p, ar) => startAt(p, ar, 'start') },
    { name: 'new-project-about', signedIn: true, path: '/projects/new', ready: (p, ar) => startAt(p, ar, 'about') },
    { name: 'new-project-people', signedIn: true, path: '/projects/new', ready: (p, ar) => startAt(p, ar, 'people') },
    {
      name: 'approach-suggestion',
      signedIn: true,
      path: '/settings/project',
      project: suggestedProject,
      ready: async (p, ar) => {
        const way = await wayOfWorking(p, ar);
        await expect(way.getByTestId('approach-suggestion')).toBeVisible();
        await toTop(way.getByTestId('choose-approach'));
      },
    },
    {
      name: 'how-the-work-runs',
      signedIn: true,
      path: '/settings/project',
      project: mixedProject,
      ready: async (p, ar) => {
        const way = await wayOfWorking(p, ar);
        await expect(way.getByText(approachName(localeOf(ar), 'mixed'), { exact: true }).first()).toBeVisible();
        await toTop(way);
      },
    },
    organisation('members', (_, m) => [m.projects.organisation.pages.members]),
    // Those offered, or how the first one is made.
    organisation('templates', (w) => [w.templates.offered, w.templates.none]),
    organisation('settings', (w) => [w.settings.name]),
  ];
}
