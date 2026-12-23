/**
 * The commitments the reader may see, as a spreadsheet (UX-41): the team gets every commitment on
 * the project, a client's or vendor's representative only their own side. The server decides which
 * from who asks, through a link signed for them that lasts five minutes.
 */
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { openFileLink } from '../lib/files';
import { asksForFile } from '../lib/query';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, useBarActions, useToast } from '../ui';
import { DownloadSimpleIcon } from '../ui/icons';

export function ExportCommitments() {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const { project } = useSession();
  const link = useMutation(
    trpc.transfer.commitmentsExportLink.mutationOptions({
      meta: asksForFile,
      onSuccess: ({ url }) => openFileLink(url),
      onError: () => toast.error(t.m.transfer.failed),
    }),
  );
  // One export at a time: a press while the link is being prepared would start another.
  const exportNow = () => {
    if (project && !link.isPending) link.mutate({ projectId: project.id, language: t.locale });
  };
  // On a phone the export is a button in the navigation bar, as iOS places a screen's share action, and it shows the same wait.
  const inBar = useBarActions([{ key: 'export', label: t.m.transfer.exportCommitments, icon: DownloadSimpleIcon, onPress: exportNow, busy: link.isPending }]);
  if (inBar) return null;
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Button
        label={t.m.transfer.exportCommitments}
        variant="secondary"
        size={t.layout === 'phone' ? undefined : 'small'}
        icon={DownloadSimpleIcon}
        loading={link.isPending}
        onPress={exportNow}
      />
    </View>
  );
}
