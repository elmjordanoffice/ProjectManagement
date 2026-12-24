import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { newProjectPageWords } from '@almodeer/i18n';
import { setLook, trpc } from './helpers';
import { choose, makeProject } from './new-projects';

/**
 * The screenshot matrix's shots of step 3f-a's new projects (docs/delivery-and-agile.md sections 4, 5
 * and 4.7): a new project's three steps, Today's card with Deputy's suggested approach, How
 * the work runs in Project settings, and the Organisation area's four pages. The suggestion is the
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
  const w = newProjectPageWords(ar ? 'ar' : 'en');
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

/** An Organisation page as Maha Qasim, the admin, once its sentence or form has arrived. */
const organisation = (name: string, path: string, ready: string): ProjectShot => ({
  name,
  signedIn: true,
  as: 'maha',
  path,
  ready: async (p) => {
    await expect(p.getByTestId(ready)).toBeVisible();
  },
});

export function projectShots(): ProjectShot[] {
  return [
    { name: 'new-project-start', signedIn: true, path: '/projects/new', ready: (p, ar) => startAt(p, ar, 'start') },
    { name: 'new-project-about', signedIn: true, path: '/projects/new', ready: (p, ar) => startAt(p, ar, 'about') },
    { name: 'new-project-people', signedIn: true, path: '/projects/new', ready: (p, ar) => startAt(p, ar, 'people') },
    {
      name: 'approach-suggestion',
      signedIn: true,
      path: '/today',
      project: suggestedProject,
      ready: async (p) => {
        await expect(p.getByTestId('approach-suggestion')).toBeVisible();
        const card = p.getByTestId('choose-approach');
        await card.evaluate((el) => {
          (el as HTMLElement).style.scrollMarginTop = '96px';
          el.scrollIntoView({ block: 'start' });
        });
      },
    },
    {
      name: 'how-the-work-runs',
      signedIn: true,
      path: '/settings/project',
      project: mixedProject,
      ready: async (p) => {
        const card = p.getByTestId('settings-how-the-work-runs');
        await expect(card.getByTestId('agile-setup')).toBeVisible();
        await card.evaluate((el) => {
          (el as HTMLElement).style.scrollMarginTop = '96px';
          el.scrollIntoView({ block: 'start' });
        });
      },
    },
    organisation('organisation-members', '/organisation/members', 'organisation-sentence'),
    organisation('organisation-projects', '/organisation/projects', 'organisation-sentence'),
    organisation('organisation-templates', '/organisation/templates', 'organisation-sentence'),
    organisation('organisation-settings', '/organisation/settings', 'organisation-settings-form'),
  ];
}
