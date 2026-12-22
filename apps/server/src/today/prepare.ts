/**
 * What opening All my projects prepares (docs/one-today.md section 5.5; decision E140): the steps each
 * project's own Today runs when it opens, for the projects the app names, one at a time, as the
 * person, through the same routes, so each keeps its own checks and guards:
 * - for the project manager, their new people prompts (`people.refresh`) and their private reviews
 *   due (`privateReview.prepare`), each recorded in their own transaction;
 * - for the manager and co-manager, the contract's step (`dates.prepare`: a payment request for an
 *   acceptance given in the app, a slip decision for a will-miss check-in, a report due) and the
 *   registers' (`drafting.prepare`, which drafts with Deputy only when Deputy is on).
 * Anyone else runs none of them. Opening is never a visit: nothing here starts, moves or clears a
 * "Since you last looked" list. A step refused does what a refusal does on a project's Today: nothing.
 */
import type { Locale } from '@almodeer/i18n';
import { log } from '../logger';
import { asPerson, callerFor, heldProject, type DigestContext } from './digest';

/** Runs one step; a refusal records nothing, as on the project's Today, and the step is named in the log by its project alone. */
async function step(projectId: string, name: string, fn: () => Promise<boolean>): Promise<boolean> {
  try {
    return await fn();
  } catch {
    log('info', 'today.prepare.refused', { projectId, step: name });
    return false;
  }
}

/** The opening steps for each project named, one at a time; the projects where something was recorded, so the app asks their digests again. */
export async function prepareProjects(ctx: DigestContext, projectIds: readonly string[], language: Locale): Promise<{ recorded: string[] }> {
  const call = await callerFor(ctx);
  const recorded: string[] = [];
  for (const projectId of [...new Set(projectIds)]) {
    const project = await asPerson(ctx, (tx) => heldProject(tx, projectId));
    // A project archived, or one the person holds no role on, prepares nothing.
    if (!project?.role || project.archivedOn) continue;
    const pm = project.role === 'manager';
    const manages = pm || project.role === 'co_manager';
    let changed = false;
    if (pm) {
      changed = (await step(projectId, 'people', async () => (await call.people.refresh({ projectId })).created > 0)) || changed;
      changed = (await step(projectId, 'reviews', async () => (await call.privateReview.prepare({ projectId })).made > 0)) || changed;
    }
    if (manages) {
      changed =
        (await step(projectId, 'contract', async () => {
          const r = await call.dates.prepare({ projectId });
          return r.refreshed > 0 || r.composed > 0 || r.slips > 0 || r.reports > 0;
        })) || changed;
      changed =
        (await step(projectId, 'registers', async () => {
          const r = await call.drafting.prepare({ projectId, language });
          return r.drafted > 0 || r.asked;
        })) || changed;
    }
    if (changed) recorded.push(projectId);
  }
  return { recorded };
}
