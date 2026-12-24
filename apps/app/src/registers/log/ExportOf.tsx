import { INTERNAL_ONLY_EXPORTS } from '@almodeer/domain';
import type { AppRouterInputs } from '@almodeer/server/router';
import { useTRPCClient } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { ExportPanel } from '../ExportPanel';
import type { Show } from './view';

type Register = AppRouterInputs['registerPages']['exportLink']['register'];

/** The log's file: the risks on their own, the issues on their own, or everything. */
export const REGISTER_OF = { all: 'raid', risks: 'risks', issues: 'issues', relied: 'raid' } as const satisfies Record<Show, Register>;

const inside = (register: Register) => (INTERNAL_ONLY_EXPORTS as readonly Register[]).includes(register);

/** A register as a file. The project manager may leave out what is kept inside the team, but not of one that never leaves it. */
export function ExportOf({ open, register, name, entryIds, onClose }: { open: boolean; register: Register; name: string; /** Only these entries. */ entryIds?: readonly string[]; onClose: () => void }) {
  const client = useTRPCClient();
  const { project, projectRole } = useSession();
  return (
    <ExportPanel
      open={open}
      onClose={onClose}
      title={name}
      external={projectRole === 'manager' && !inside(register)}
      link={(asked) => client.registerPages.exportLink.mutate({ projectId: project!.id, register, ...asked, ...(entryIds ? { entryIds: [...entryIds] } : null) })}
    />
  );
}
