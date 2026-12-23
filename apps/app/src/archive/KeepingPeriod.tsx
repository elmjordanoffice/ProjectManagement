/**
 * Organisation → Settings → Keeping archived projects (docs/knowledge-and-archive.md section 10.6): how
 * long an archived project is kept before owners and admins are told, 1 to 30 years, or until it is
 * deleted. Owners and admins set it; everyone else reads it. Nothing is deleted without an owner's request.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { archivePhrase, keepingLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { SettingsCard } from '../settings/parts';
import { useTheme } from '../theme/ThemeProvider';
import { Button, RadioGroup, Text, useToast } from '../ui';

const CHOICES = [null, 1, 3, 5, 7, 10, 15, 20, 30] as const;

export function KeepingPeriod() {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const w = t.m.archive.retention;
  const settings = useQuery(trpc.retention.settings.queryOptions());
  const [chosen, setChosen] = useState<string | null>(null);
  const save = useMutation(
    trpc.retention.setYears.mutationOptions({
      onSuccess: async () => {
        await settings.refetch();
        toast.success(w.saved);
      },
      onError: () => toast.error(t.m.archive.add.errors.failed),
    }),
  );
  if (!settings.data) return null;
  const current = chosen ?? String(settings.data.years ?? 'none');
  const label = (y: number | null) => (y === null ? w.untilDeleted : archivePhrase(t.locale, 'years', y));
  return (
    <SettingsCard title={w.settingsTitle}>
      <View style={{ gap: space[3] }}>
        <Text variant="body" tone="muted">
          {/* A period is spoken of only once one is chosen. */}
          {current === 'none' ? keepingLine(t.locale, null) : w.settingsNote}
        </Text>
        {settings.data.canSet ? (
          <>
            <RadioGroup label={w.period} value={current} options={CHOICES.map((y) => ({ value: String(y ?? 'none'), label: label(y) }))} onChange={setChosen} />
            <View style={{ flexDirection: 'row' }}>
              <Button
                label={t.m.archive.detailsSheet.save}
                onPress={() => save.mutate({ years: current === 'none' ? null : Number(current) })}
                loading={save.isPending}
                disabled={current === String(settings.data.years ?? 'none')}
              />
            </View>
          </>
        ) : (
          <Text variant="body">{`${w.period}: ${label(settings.data.years)}`}</Text>
        )}
      </View>
    </SettingsCard>
  );
}
