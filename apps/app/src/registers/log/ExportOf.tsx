import { useTRPCClient } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { ExportPanel } from '../ExportPanel';
import type { Show } from './view';

/** The log's file: the risks on their own, the issues on their own, or everything. */
const REGISTER = { all: 'raid', risks: 'risks', issues: 'issues', relied: 'raid' } as const satisfies Record<Show, string>;

export function ExportOf({ open, show, name, entryIds, onClose }: { open: boolean; show: Show; name: string; /** Only these entries. */ entryIds?: readonly string[]; onClose: () => void }) {
  const client = useTRPCClient();
  const { project, projectRole } = useSession();
  return (
    <ExportPanel
      open={open}
      onClose={onClose}
      title={name}
      external={projectRole === 'manager'}
      link={(asked) => client.registerPages.exportLink.mutate({ projectId: project!.id, register: REGISTER[show], ...asked, ...(entryIds ? { entryIds: [...entryIds] } : null) })}
    />
  );
}
