/**
 * Creating a project from the New project sheet (docs/delivery-and-agile.md section 4.2): whether the
 * person may, what the sheet offers, and the requests that follow the creation. The project and its
 * people are made in one request; each invitation and each upload is then its own request with its
 * own message, so a refused file or invitation never undoes the project.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { orgRoleForProjectInvite } from '@almodeer/domain';
import { interpolate, pluralise } from '@almodeer/i18n';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { uploadDocument, type PickedFile } from '../lib/files';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import type { useTheme } from '../theme/ThemeProvider';

export type NewProjectSetup = AppRouterOutputs['newProject']['setup'];
type Created = AppRouterOutputs['newProject']['create'];

/** Whether the person may create a project here, for the places that offer "New project" (section 4.1). */
export function useCreateAccess() {
  const trpc = useTRPC();
  return useQuery(trpc.newProject.access.queryOptions(undefined, { staleTime: 60_000 }));
}

/** What the sheet offers: the templates, our side's name, the members an owner or admin may name, whether Deputy is on. */
export function useNewProjectSetup(enabled: boolean) {
  const trpc = useTRPC();
  return useQuery(trpc.newProject.setup.queryOptions(undefined, { enabled }));
}

export interface AfterCreate {
  created: Created;
  /** The toasts to show, in order: the project is ready, then what each follow-up request said. */
  messages: { tone: 'success' | 'error'; text: string }[];
  /** Where the project opens: Plan → Documents with the reading under way, or Plan → Schedule. */
  href: '/plan/documents' | '/plan/schedule' | '/organisation/projects';
}

/**
 * Creates the project, then its people's invitations and the contract's upload, each on its own;
 * the projects are read again so the new one can be opened.
 */
export function useCreateProject() {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  return async (
    input: AppRouterInputs['newProject']['create'],
    files: { file: PickedFile; kind: 'contract' | 'annex' }[],
    ctx: { t: ReturnType<typeof useTheme>; deputy: boolean },
  ): Promise<AfterCreate> => {
    const t = ctx.t;
    const w = t.m.projects.newProject;
    const created = await client.newProject.create.mutate(input);
    const messages: AfterCreate['messages'] = [];
    let invited = 0;
    for (const person of created.people) {
      if (!person.email) continue;
      try {
        await client.invitations.create.mutate({
          email: person.email,
          orgRole: orgRoleForProjectInvite(person.role, false),
          projectId: created.projectId,
          projectRole: person.role,
          partyId: person.role === 'client_rep' ? person.partyId : undefined,
        });
        invited += 1;
      } catch {
        messages.push({ tone: 'error', text: interpolate(w.invitationFailed, { email: person.email }) });
      }
    }
    // Only the project's managers add its documents: someone who named another member the project manager adds none.
    let uploaded = 0;
    if (created.joined) {
      for (const f of files) {
        const result = await uploadDocument(created.projectId, f.file, f.kind, '', { read: true });
        if (result.ok) uploaded += 1;
        else messages.push({ tone: 'error', text: interpolate(w.uploadFailed, { file: f.file.name }) });
      }
    }
    await Promise.all([qc.invalidateQueries(trpc.projects.list.queryFilter()), qc.invalidateQueries(trpc.organisation.pathFilter())]);
    await qc.refetchQueries(trpc.projects.list.queryFilter());
    // The contract is read once parsed, with Deputy on; with Deputy off it waits for the project manager.
    const ready = { tone: 'success' as const, text: interpolate(uploaded > 0 && ctx.deputy ? w.readyReading : w.ready, { name: input.name }) };
    const invitations = invited > 0 ? [{ tone: 'success' as const, text: pluralise(t.locale, w.invitationsMade, invited) }] : [];
    return {
      created,
      messages: [ready, ...invitations, ...messages],
      href: !created.joined ? '/organisation/projects' : uploaded > 0 ? '/plan/documents' : '/plan/schedule',
    };
  };
}
