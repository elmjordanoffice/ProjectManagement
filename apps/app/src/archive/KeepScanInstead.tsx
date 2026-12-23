/**
 * A scanned contract offered as a source is still refused, as Phase 1a refuses it; the refusal now
 * offers "Keep it in the archive instead" (docs/knowledge-and-archive.md section 5.2), which stores it as
 * a scan that is shown and found by its description, never read. The managers only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { MAX_DESCRIPTION } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useManages } from '../living/data';
import { useTRPC } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Button, RadioGroup, Sheet, TextField, useToast } from '../ui';
import { ArchiveIcon } from '../ui/icons';
import { useArchiveRefresh } from './data';

export function KeepScanInstead({ id, version }: { id: string; version: number }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const manages = useManages();
  const refresh = useArchiveRefresh();
  const w = t.m.archive.keep;
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'correspondence' | 'other'>('other');
  const [description, setDescription] = useState('');
  const keep = useMutation(
    trpc.archive.keepRefusedSource.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success(w.keptInstead);
        setOpen(false);
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  if (!manages) return null;
  return (
    <View style={{ marginTop: space[3], flexDirection: 'row' }}>
      <Button label={w.instead} icon={ArchiveIcon} onPress={() => setOpen(true)} />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={w.insteadTitle}
        description={w.insteadNote}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setOpen(false)} />
            <Button label={w.action} variant="primary" disabled={!description.trim()} loading={keep.isPending} onPress={() => keep.mutate({ id, version, kind, description: description.trim() })} />
          </>
        }
      >
        <RadioGroup label={t.m.archive.add.kind} value={kind} options={(['correspondence', 'other'] as const).map((k) => ({ value: k, label: t.m.archive.fileKinds[k] }))} onChange={setKind} />
        <TextField label={t.m.archive.add.description} help={t.m.archive.add.descriptionHint} value={description} onChangeText={setDescription} maxLength={MAX_DESCRIPTION} multiline />
      </Sheet>
    </View>
  );
}
