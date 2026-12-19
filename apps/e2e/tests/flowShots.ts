import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { USERS } from './helpers';
import { ensureJabalFlow } from './jabal-sahr';

/**
 * The screenshot matrix's shots of step 3f-b's continuous flow and converting (docs/delivery-and-agile.md
 * sections 14 and 15), on Jabal Sahr clinics booking as the journeys leave it on Wednesday 17 March
 * 2027: Run → Flow's Board, Flow over time and Item age; How the work runs with Convert; the Convert
 * preview; and, on Run → Tasks, the sprints kept read-only "From when the project worked in sprints".
 * The project is made the first time a shot needs it.
 */
export interface FlowShot {
  name: string;
  signedIn: boolean;
  path: string;
  as: keyof typeof USERS;
  project: (request: APIRequestContext) => Promise<string>;
  ready: (page: Page, ar: boolean) => Promise<void>;
}

/** Brings a part of the page to the middle of the screen, so the shot shows it whole where it fits. */
async function toCentre(page: Page, id: string) {
  const target = page.getByTestId(id);
  await expect(target).toBeVisible();
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
}

const project = (request: APIRequestContext) => ensureJabalFlow(request);

export function flowShots(): FlowShot[] {
  return [
    { name: 'flow-board', signedIn: true, as: 'layla', path: '/run/flow', project, ready: (p) => expect(p.getByTestId('flow-sentence')).toBeVisible() },
    { name: 'flow-over-time', signedIn: true, as: 'layla', path: '/run/flow?view=over-time', project, ready: (p) => expect(p.getByRole('img', { name: /./ }).first()).toBeVisible() },
    { name: 'flow-item-age', signedIn: true, as: 'layla', path: '/run/flow?view=age', project, ready: (p) => expect(p.getByTestId('item-age-title')).toBeVisible() },
    { name: 'how-the-work-runs-convert', signedIn: true, as: 'layla', path: '/settings/project', project, ready: (p) => toCentre(p, 'convert-open') },
    {
      name: 'convert-preview',
      signedIn: true,
      as: 'layla',
      path: '/settings/project',
      project,
      ready: async (p) => {
        await p.getByTestId('convert-open').click();
        await expect(p.getByTestId('convert-preview')).toBeVisible();
      },
    },
    { name: 'kept-sprints', signedIn: true, as: 'layla', path: '/run/tasks?view=list', project, ready: (p) => toCentre(p, 'kept-sprints') },
  ];
}
