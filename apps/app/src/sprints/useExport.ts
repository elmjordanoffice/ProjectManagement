import { useMutation } from '@tanstack/react-query';
import { useLook } from '../kit/look';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { whyNotTaken } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useSaid } from '../plan/said';
import { useSession } from '../state/session';

/** The backlog as an Excel sheet. The server decides what it holds from who asks, through a link signed for them that lasts five minutes. */
export function useExport(): () => void {
  const { m, locale } = useLook();
  const trpc = useTRPC();
  const say = useSaid();
  const { project } = useSession();
  const link = useMutation(trpc.backlogExport.link.mutationOptions({ meta: asksForFile, onSuccess: ({ url }) => openFileLink(url), onError: (error) => say.error(whyNotTaken(m, m.transfer, 'failed', error)) }));
  return () => {
    if (project && !link.isPending) link.mutate({ projectId: project.id, language: locale });
  };
}
