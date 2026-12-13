/**
 * A client report's flagged parts of work in sprints (docs/delivery-and-agile.md section 17.5): the
 * sprint's burndown and the releases' likely dates are left out of a report for the client unless the
 * project manager adds them. Each part added is flagged at once, as a milestone's expected date is in
 * step 3c, and goes to the client only once it is included on purpose as the report is approved.
 */
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { useTheme } from '../theme/ThemeProvider';
import { Status, Switch, Text, useToast } from '../ui';
import { reportsErrorText, useRefreshReports, type ManagedReport } from './data';

type Part = ManagedReport['parts']['added'][number];

export function ClientParts({ page }: { page: ManagedReport }) {
  const t = useTheme();
  const w = t.m.agilePlan.parts;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const set = useMutation({
    mutationFn: (m: { part: Part; on: boolean }) => client.reports.setParts.mutate({ id: page.id, version: page.version, add: m.on ? [m.part] : [], remove: m.on ? [] : [m.part] }),
    onSuccess: async (_r, m) => {
      await refresh();
      const name = m.part === 'burndown' ? w.burndown : w.forecast;
      toast.success(interpolate(m.on ? w.addedToast : w.removedToast, { part: name }));
    },
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  const parts = [...new Set<Part>([...page.parts.offered, ...page.parts.added])];
  if (parts.length === 0) return null;
  return (
    <View style={{ gap: space[2] }} role="group" aria-label={interpolate(w.title, { party: page.party ?? '' })} testID="client-parts">
      <Text variant="footnote" weight="600">
        {interpolate(w.title, { party: page.party ?? '' })}
      </Text>
      <Text variant="caption" tone="muted">
        {w.help}
      </Text>
      {parts.map((part) => {
        const on = page.parts.added.includes(part);
        return (
          <View key={part} style={{ gap: space[1] }}>
            <Switch label={part === 'burndown' ? w.burndown : w.forecast} value={on} onChange={(next) => !set.isPending && set.mutate({ part, on: next })} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2], paddingHorizontal: space[3] }}>
              {on ? <Status tone="amber" label={w.added} /> : <Status tone="grey" label={w.left} />}
              <Text variant="caption" tone="muted" style={{ flexShrink: 1 }}>
                {part === 'burndown' ? w.burndownWhy : w.forecastWhy}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
