/**
 * Adding or changing a release (docs/delivery-and-agile.md section 8.1), for the managers: its name
 * ("Release {n}" when left empty), the contract milestone it delivers, and its planned date, the end of
 * the last sprint planned for it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { formatDate, interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, RadioGroup, Sheet, TextField, useToast } from '../ui';
import { sprintsErrorText, useRefreshSprints } from './data';

export interface ReleaseFields {
  id: string;
  number: number;
  name: string | null;
  milestone: { id: string } | null;
  plannedOn: string | null;
  version: number;
}

export function ReleaseSheet({
  open,
  onClose,
  milestones,
  release,
  nextNumber,
}: {
  open: boolean;
  onClose: () => void;
  milestones: readonly { id: string; name: string; due: string | null }[];
  /** The release to change, or null to add one. */
  release: ReleaseFields | null;
  nextNumber: number;
}) {
  const t = useTheme();
  const w = t.m.sprints.release;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const [name, setName] = useState(release?.name ?? '');
  const [milestone, setMilestone] = useState(release?.milestone?.id ?? 'none');
  const [planned, setPlanned] = useState(release?.plannedOn ?? '');
  const day = planned.trim() ? parseDay(planned) : null;
  const valid = planned.trim() === '' || day !== null;
  const save = useMutation({
    mutationFn: () => {
      const fields = { projectId: project!.id, name: name.trim() || null, milestoneId: milestone === 'none' ? null : milestone, plannedOn: day };
      return release ? client.releases.update.mutate({ ...fields, releaseId: release.id, version: release.version }) : client.releases.create.mutate(fields);
    },
    onSuccess: async () => {
      await refresh();
      toast.success(release ? w.saved : w.created);
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const number = release?.number ?? nextNumber;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={release ? w.edit : t.m.agile.backlog.addRelease}
      width={560}
      footer={<Button label={w.save} variant="primary" disabled={!valid} loading={save.isPending} onPress={() => save.mutate()} />}
    >
      <View style={{ gap: space[4] }}>
        <TextField label={w.name} help={interpolate(w.nameHelp, { number: String(number) })} value={name} onChangeText={setName} maxLength={80} />
        <RadioGroup<string>
          label={w.milestone}
          value={milestone}
          onChange={setMilestone}
          options={[{ value: 'none', label: w.noMilestone }, ...milestones.map((m) => ({ value: m.id, label: m.name, hint: m.due ? formatDate(t.locale, m.due, 'long') : undefined }))]}
        />
        <DateField label={w.plannedOn} value={planned} onChangeText={setPlanned} />
      </View>
    </Sheet>
  );
}
