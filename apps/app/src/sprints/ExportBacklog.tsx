/**
 * Plan → Backlog's "Export to Excel" (docs/delivery-and-agile.md section 6.2), for the managers, the
 * team lead and the sponsor, and for a client or vendor representative the items shared with their
 * party. The server decides what the sheet holds from who asks, through a link signed for them that
 * lasts five minutes.
 */
import { useMutation } from '@tanstack/react-query';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, useToast } from '../ui';
import { DownloadSimpleIcon } from '../ui/icons';

export function ExportBacklog() {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const { project } = useSession();
  const link = useMutation(
    trpc.backlogExport.link.mutationOptions({
      meta: asksForFile,
      onSuccess: ({ url }) => openFileLink(url),
      onError: () => toast.error(t.m.transfer.failed),
    }),
  );
  return (
    <Button
      label={t.m.agilePlan.export.action}
      variant="secondary"
      size={t.layout === 'phone' ? undefined : 'small'}
      icon={DownloadSimpleIcon}
      loading={link.isPending}
      onPress={() => project && !link.isPending && link.mutate({ projectId: project.id, language: t.locale })}
    />
  );
}
