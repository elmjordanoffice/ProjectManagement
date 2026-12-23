/**
 * A saved custom report (docs/reports-and-sponsor.md section 12.11, step 6): run again each time it
 * is opened, under the reader's own access, so a team member sees only what they may read. It says
 * the words it was asked in. The project manager and co-manager rename and remove it; nobody else
 * changes it.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ConfirmDialog, ErrorState, MoreActions, PageBack, PageHeader, PageSkeleton, Sheet, Text, TextField, useToast } from '../ui';
import { PencilSimpleIcon, TrashIcon } from '../ui/icons';
import { useOpened, useRefreshSaved } from './data';
import { RefusalCard, ResultView } from './ResultView';

/** Where the custom reports are listed: the Custom view of Report → Reports. */
export const CUSTOM_HREF = '/report/reports?view=custom' as Href;

export default function SavedReportScreen() {
  const t = useTheme();
  const c = t.m.customReports.saved;
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const opened = useOpened(id ?? '');
  const [renaming, setRenaming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshSaved();
  const remove = useMutation({
    mutationFn: () => client.customReports.remove.mutate({ projectId: project!.id, id: id! }),
    onSuccess: async () => {
      setRemoving(false);
      toast.success(c.removed);
      router.replace(CUSTOM_HREF);
      await refresh();
    },
  });
  const back = <PageBack label={c.back} onPress={() => router.push(CUSTOM_HREF)} style={{ marginBottom: space[3] }} />;
  if (opened.isPending) return <PageSkeleton rows={3} />;
  if (!opened.data) {
    return (
      <View>
        {back}
        <ErrorState onRetry={() => void opened.refetch()} detail={opened.error?.message} />
      </View>
    );
  }
  const { report, canManage, run } = opened.data;
  return (
    <View>
      {back}
      <PageHeader
        title={report.name}
        fact={report.request ? interpolate(c.askedAs, { request: report.request }) : undefined}
        factUnder
        action={
          canManage ? (
            <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }}>
              <Button label={c.rename} icon={PencilSimpleIcon} size="small" onPress={() => setRenaming(true)} />
              {/* Removing is destructive: it sits in the "⋯" menu, in red, and asks to be confirmed. */}
              <MoreActions label={c.more} actions={[{ key: 'remove', label: c.remove, icon: TrashIcon, destructive: true, onPress: () => setRemoving(true) }]} />
            </View>
          ) : undefined
        }
      />
      <View style={{ gap: space[4] }}>
        <Text variant="footnote" tone="muted">
          {c.runs}
        </Text>
        {report.query ? <ResultView outcome={run} query={report.query} /> : <RefusalCard refusals={[]} outdated />}
      </View>
      {canManage ? <RenameSheet open={renaming} onClose={() => setRenaming(false)} id={report.id} name={report.name} version={report.version} /> : null}
      <ConfirmDialog
        open={removing}
        title={c.removeTitle}
        body={c.removeBody}
        confirmLabel={c.remove}
        destructive
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setRemoving(false)}
      />
    </View>
  );
}

function RenameSheet({ open, onClose, id, name, version }: { open: boolean; onClose: () => void; id: string; name: string; version: number }) {
  const t = useTheme();
  const c = t.m.customReports.saved;
  const client = useTRPCClient();
  const { project } = useSession();
  const toast = useToast();
  const refresh = useRefreshSaved();
  const [value, setValue] = useState(name);
  useEffect(() => {
    if (open) setValue(name);
  }, [open, name]);
  const rename = useMutation({
    mutationFn: () => client.customReports.rename.mutate({ projectId: project!.id, id, name: value.trim(), version }),
    onSuccess: async () => {
      await refresh();
      toast.success(c.renamed);
      onClose();
    },
    onError: () => toast.error(t.m.plan.errors.generic),
  });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={c.renameTitle}
      footer={<Button label={c.rename} variant="primary" block={t.layout === 'phone'} disabled={!value.trim() || value.trim() === name} loading={rename.isPending} onPress={() => rename.mutate()} />}
    >
      <TextField label={t.m.customReports.save.name} value={value} onChangeText={setValue} maxLength={200} />
    </Sheet>
  );
}
