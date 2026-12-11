/**
 * What the project manager does with an approved report (docs/reports-and-sponsor.md sections 12.5,
 * 12.7 and 12.8): export it, share it by live link, and mark it sent. Each opens its sheet. The
 * managers see Export and Live link once the latest approval matches the report; only the project
 * manager marks it sent. A report page mounts this with the report's id.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../../lib/trpc';
import { useTheme } from '../../theme/ThemeProvider';
import { Button } from '../../ui';
import { DownloadSimpleIcon, LinkSimpleIcon } from '../../ui/icons';
import { LiveLinkSheet } from './LiveLinkSheet';
import { ReportExportSheet } from './ReportExportSheet';
import { ReportMarkSentSheet } from './ReportMarkSentSheet';

type Open = 'export' | 'link' | 'sent' | null;

export function ReportDeliveryActions({ reportId }: { reportId: string }) {
  const t = useTheme();
  const trpc = useTRPC();
  const state = useQuery(trpc.reportDelivery.links.queryOptions({ id: reportId }));
  const [open, setOpen] = useState<Open>(null);
  const data = state.data;
  if (!data?.approved) return null;
  const markSent = data.canManage && data.status === 'approved';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
      <Button label={t.m.outgoing.download} icon={DownloadSimpleIcon} onPress={() => setOpen('export')} />
      <Button label={t.m.reportDelivery.links.title} icon={LinkSimpleIcon} onPress={() => setOpen('link')} />
      {markSent ? <Button label={t.m.outgoing.markSent} variant="primary" onPress={() => setOpen('sent')} /> : null}
      {open === 'export' ? <ReportExportSheet reportId={reportId} onClose={() => setOpen(null)} /> : null}
      {open === 'link' ? <LiveLinkSheet reportId={reportId} onClose={() => setOpen(null)} /> : null}
      {open === 'sent' ? <ReportMarkSentSheet reportId={reportId} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
