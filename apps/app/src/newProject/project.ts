/** The one request that starts a project: the project, its people with their invitations, and the contract that waited for it. */
import type { AppRouterInputs } from '@almodeer/server/router';
import { createClient } from '../lib/trpc';

/** The project that was started. */
export interface Made {
  id: string;
  name: string;
  /** The person who started it manages it. */
  joined: boolean;
  /** Those whose invitation couldn't be made, by name. */
  notInvited: string[];
  /** It was there already: from another window, or from a press whose answer was lost. */
  already: boolean;
}

/** Starts it in the organisation it was begun in: the person may have opened another by the time it is sent. */
export async function startIn(org: string, input: AppRouterInputs['newProject']['create']): Promise<Made> {
  const { projectId, joined, notInvited, already } = await createClient(org).newProject.create.mutate(input);
  return { id: projectId, name: input.name, joined, notInvited, already };
}
