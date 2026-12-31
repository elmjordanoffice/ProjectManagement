/**
 * The requests that start a project and follow it. The project and its people are made in one; each invitation and each upload is
 * then its own, so a refused file or invitation never undoes the project and is tried again alone.
 */
import { orgRoleForProjectInvite } from '@almodeer/domain';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { uploadDocument, type PickedFile } from '../lib/files';
import { goes } from '../lib/heard';
import { createClient } from '../lib/trpc';
import type { FileRow } from './form';

type Created = AppRouterOutputs['newProject']['create'];
type Invited = Created['people'][number] & { name: string };

/** The project that was started, and what followed it: who has an invitation, and what is still to be tried again. */
export interface Made {
  id: string;
  name: string;
  /** The person who started it manages it, so its people and its files went with it. */
  joined: boolean;
  invited: string[];
  notInvited: Invited[];
  uploaded: number;
  notUploaded: FileRow<PickedFile>[];
}

/**
 * What is sent to start a project, and what follows it one by one. That takes a while, and the person may be in another
 * organisation by then: all of it goes to the one it began in.
 */
export function projectIn(org: string) {
  const client = createClient(org);
  const invites = (projectId: string, { email, role, partyId }: Invited) =>
    client.invitations.create
      .mutate({ email: email!, orgRole: orgRoleForProjectInvite(role, false), projectId, projectRole: role, partyId: role === 'client_rep' ? partyId : undefined })
      .then(() => true, () => false);
  const uploads = async (projectId: string, { file, kind }: FileRow<PickedFile>, again = false) => (await uploadDocument(projectId, file, kind, '', { read: true, org, again })).ok;
  return {
    /** `onExists`: the project is there, whatever comes of its invitations and files. */
    start: async (input: AppRouterInputs['newProject']['create'], files: readonly FileRow<PickedFile>[], onExists: () => void): Promise<Made> => {
      // One change to the end: what was left out is known only here, so the app doesn't load itself again before it is said.
      const landed = goes();
      try {
        const { projectId, people, joined } = await client.newProject.create.mutate(input);
        onExists();
        const made: Made = { id: projectId, name: input.name, joined, invited: [], notInvited: [], uploaded: 0, notUploaded: [] };
        for (const [i, person] of people.entries()) {
          if (!person.email) continue;
          const one = { ...person, name: input.people[i]!.name };
          if (await invites(projectId, one)) made.invited.push(one.name);
          else made.notInvited.push(one);
        }
        // Only the project's managers add its documents: someone who named another member adds none.
        for (const file of joined ? files : []) {
          if (await uploads(projectId, file)) made.uploaded += 1;
          else made.notUploaded.push(file);
        }
        return made;
      } finally {
        landed();
      }
    },
    invite: async (made: Made, person: Invited): Promise<Made> =>
      (await invites(made.id, person)) ? { ...made, invited: [...made.invited, person.name], notInvited: made.notInvited.filter((p) => p !== person) } : made,
    upload: async (made: Made, file: FileRow<PickedFile>): Promise<Made> =>
      (await uploads(made.id, file, true)) ? { ...made, uploaded: made.uploaded + 1, notUploaded: made.notUploaded.filter((f) => f !== file) } : made,
  };
}
