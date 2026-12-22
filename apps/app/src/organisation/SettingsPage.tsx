/**
 * Organisation → Settings «الإعدادات» (docs/delivery-and-agile.md sections 4.1 and 4.7), for owners and
 * admins: the organisation's name and who may create projects, every member (the default) or only
 * the members listed on Members, saved as one change against the version read; and its logo, which
 * step 3c put in the Organisation settings sheet.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { SettingsCard } from '../settings/parts';
import { OrganisationLogo, WithOrganisationFiles } from '../settings/OrganisationSettings';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, PageSkeleton, RadioGroup, Text, TextField, useToast } from '../ui';
import { OrganisationPage } from './OrganisationArea';
import { KeepingPeriod } from '../archive/KeepingPeriod';

type Creation = 'members' | 'listed';

function GeneralForm({ saved }: { saved: { name: string; projectCreation: Creation; version: number } }) {
  const t = useTheme();
  const w = t.m.projects.organisation.settingsForm;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const client = useTRPCClient();
  const toast = useToast();
  const [name, setName] = useState(saved.name);
  const [creation, setCreation] = useState<Creation>(saved.projectCreation);
  const changed = name.trim() !== saved.name || creation !== saved.projectCreation;
  // The organisation's name shows across the app, and who may create projects decides where "New project" is offered.
  const refresh = () => Promise.all([qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.newProject.pathFilter()), qc.invalidateQueries(trpc.me.pathFilter())]);
  const save = useMutation({
    mutationFn: () => client.organisation.updateGeneral.mutate({ name: name.trim(), projectCreation: creation, version: saved.version }),
    onSuccess: async () => {
      await refresh();
      toast.success(w.saved);
    },
    onError: async (e) => {
      await refresh();
      toast.error(errorCode(e) === 'changedElsewhere' ? w.changedElsewhere : saveErrorText(t, e));
    },
  });
  return (
    <SettingsCard title={w.title} testID="organisation-settings-form">
      <TextField label={w.name} value={name} onChangeText={setName} maxLength={120} error={name.trim() ? null : t.m.projects.newProject.nameNeeded} />
      <View style={{ gap: space[2] }}>
        <RadioGroup<Creation>
          label={w.whoCreates}
          value={creation}
          onChange={setCreation}
          options={[
            { value: 'members', label: w.members },
            { value: 'listed', label: w.listed },
          ]}
        />
        <Text variant="footnote" tone="muted">
          {w.whoHelp}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={w.save} variant="primary" disabled={!changed || !name.trim()} loading={save.isPending} onPress={() => save.mutate()} />
      </View>
    </SettingsCard>
  );
}

export function SettingsPage() {
  const trpc = useTRPC();
  const general = useQuery(trpc.organisation.general.queryOptions());
  return (
    <OrganisationPage page="settings">
      {general.isPending ? (
        <PageSkeleton rows={2} />
      ) : !general.data ? (
        <ErrorState onRetry={() => void general.refetch()} detail={general.error?.message} />
      ) : (
        <GeneralForm key={general.data.version} saved={general.data} />
      )}
      <WithOrganisationFiles>{(files) => <OrganisationLogo logo={files.logo} organisation={files.organisation} />}</WithOrganisationFiles>
      <KeepingPeriod />
    </OrganisationPage>
  );
}
