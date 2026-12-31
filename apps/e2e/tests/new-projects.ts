/**
 * Making the projects of step 3f-a's journeys and screenshots through the API, as the New project
 * page makes them (docs/delivery-and-agile.md section 4.2): Wadi Ghaim refill app and its copies,
 * fictional and written by us, from the hand-written contract fixture. Deputy answers from the
 * hand-written fixtures of fixtures/wadi-ghaim-reading.ts.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { newProjectPageWords } from '@almodeer/i18n';
import { DEMO as SEED } from '../../../packages/db/seed/demo';
import { DEMO, projectButton, trpc } from './helpers';

const here = path.dirname(fileURLToPath(import.meta.url));

/** The Wadi Ghaim contract fixture, as a file to choose and as bytes to upload. */
export const WADI_CONTRACT_PATH = path.resolve(here, '../fixtures/contracts/wadi-ghaim-contract.docx');
/** One that names seven dates of its own, some of which it leaves open (packages/documents/scripts/openDatesFixtures.ts). */
export const RIMAL_CONTRACT_PATH = path.resolve(here, '../fixtures/contracts/rimal-clinic-fit-out.docx');
const WADI_CONTRACT = readFileSync(WADI_CONTRACT_PATH);

export interface MadeProject {
  projectId: string;
  clientPartyId: string | null;
}

type Approach = 'step_by_step' | 'sprints' | 'mixed' | 'later';

/** Creates a project as the person signed in on this request context, with the contract when asked; returns once what was asked has happened. */
export async function makeProject(
  request: APIRequestContext,
  opts: { name: string; code: string; approach: Approach; template?: string; contract?: 'read' | 'parsed' | null },
): Promise<MadeProject> {
  const created = await trpc<MadeProject>(
    request,
    'newProject.create',
    {
      name: opts.name,
      code: opts.code,
      client: 'Wadi Ghaim Pharmacies',
      ourParty: null,
      startsOn: '2027-01-03',
      finishesOn: '2027-07-29',
      template: opts.template ?? 'mixed',
      approach: opts.approach,
      managerId: null,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    },
    'mutation',
  );
  if (opts.contract) {
    const res = await request.post(`/api/projects/${created.projectId}/documents`, {
      headers: { 'x-almodeer-org': DEMO.org },
      multipart: {
        file: { name: 'wadi-ghaim-contract.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: WADI_CONTRACT },
        kind: 'contract',
        ...(opts.contract === 'read' ? { read: '1' } : {}),
      },
    });
    expect(res.status()).toBe(201);
    if (opts.contract === 'read') await suggested(request, created.projectId);
    else {
      type Docs = { status: string }[];
      await expect.poll(async () => (await trpc<Docs>(request, 'projects.documents', { projectId: created.projectId }, 'query')).map((d) => d.status), { timeout: 30_000 }).toEqual(['parsed']);
    }
  }
  return created;
}

type ApproachView = { suggestion: { pending: boolean; latest: { state: string } | null } | null };

/** Waits until the contract is read and Deputy's suggestion is checked and kept. */
export async function suggested(request: APIRequestContext, projectId: string): Promise<void> {
  await expect
    .poll(async () => (await trpc<ApproachView>(request, 'approach.get', { projectId }, 'query')).suggestion?.latest?.state ?? 'waiting', { timeout: 60_000, intervals: [500] })
    .toBe('suggested');
}

/** Opens the app on this project as its current one, as choosing it from the switcher does, whoever of the demo signs in: the choice is kept under the person. */
export async function onProject(page: Page, projectId: string): Promise<void> {
  const people = Object.values(SEED.users).map((user) => user.id);
  await page.addInitScript(([org, id, people]) => people.forEach((person) => localStorage.setItem(`almodeer.kept.${person}.${org}.project`, id)), [DEMO.org, projectId, people] as const);
}

/**
 * From the menu of the project that is open to the details of a new one, which the Wadi Ghaim contract fills but for its name: that is
 * typed, because the contract only offers its title. What an earlier run left there of the same person is deleted first, as
 * "Start over" does.
 */
export async function toNewDetails(page: Page, locale: 'en' | 'ar'): Promise<ReturnType<typeof newProjectPageWords>> {
  const w = newProjectPageWords(locale);
  await trpc(page.request, 'newProject.forget', { file: null }, 'mutation');
  await projectButton(page, 'Wadi Ghaim refill app').click();
  await page.getByRole('menuitem', { name: locale === 'ar' ? 'مشروع جديد' : 'New project' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: w.contract.choose }).click();
  await (await chooser).setFiles(WADI_CONTRACT_PATH);
  await page.getByRole('button', { name: w.contract.next }).click({ timeout: 30_000 });
  await expect(page.getByRole('textbox', { name: w.client })).toHaveValue('Wadi Ghaim Pharmacies');
  await page.getByRole('textbox', { name: w.details.name }).fill('Wadi Ghaim refill app');
  return w;
}

type ReadingItem = { id: string; version: number; kind: string; reviewStatus: string };

/** Confirms the reading's milestone facts, as the project manager does in the review. */
export async function confirmMilestones(request: APIRequestContext, projectId: string): Promise<void> {
  const items = await trpc<ReadingItem[]>(request, 'reading.items', { projectId }, 'query');
  for (const item of items.filter((i) => i.kind === 'milestone' && i.reviewStatus === 'proposed')) {
    await trpc(request, 'reading.review', { action: 'confirm', itemId: item.id, version: item.version }, 'mutation');
  }
}

/** Chooses how the work runs as the project manager, as the card's "Choose" does. */
export async function choose(request: APIRequestContext, projectId: string, choice: 'step_by_step' | 'sprints' | 'mixed'): Promise<void> {
  const view = await trpc<{ projectVersion: number }>(request, 'approach.get', { projectId }, 'query');
  await trpc(request, 'approach.choose', { projectId, choice, version: view.projectVersion, language: 'en' }, 'mutation');
}
