/**
 * Reports → "New report" (docs/reports-and-sponsor.md section 12.2): which of the six reports, for
 * whom of the audiences it allows, the client it goes to when it is the client's, the milestone a
 * milestone report is about, and its languages. Code composes it from the project's data at once, as
 * a draft; Deputy words it when it is set up.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { audienceName, reportKindName } from '@almodeer/i18n';
import { REPORT_KINDS, reportAudience, type ReportAudience, type ReportKind } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, RadioGroup, Segmented, Sheet, Skeleton, Text, useToast } from '../ui';
import { reportsErrorText, useRefreshReports } from './data';

export function NewReportSheet({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const t = useTheme();
  const w = t.m.reports.create;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const offer = useQuery(trpc.reports.offer.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const [kind, setKind] = useState<ReportKind>('client_progress');
  const [milestone, setMilestone] = useState<string>('closure');
  const milestoneTaskId = kind === 'milestone_closure' && milestone !== 'closure' ? milestone : null;
  const owed = offer.data?.milestones.find((m) => m.id === milestoneTaskId)?.owed ?? false;
  const allowed = offer.data?.kinds.find((k) => k.kind === kind)?.audiences ?? [];
  const [chosenAudience, setAudience] = useState<ReportAudience | null>(null);
  const audience: ReportAudience = chosenAudience && allowed.includes(chosenAudience) ? chosenAudience : reportAudience(kind, { milestoneOwedToParty: owed });
  const [partyId, setPartyId] = useState<string | null>(null);
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>(t.locale);
  const parties = offer.data?.parties ?? [];
  const party = audience === 'client' ? (parties.find((p) => p.id === partyId) ?? parties[0] ?? null) : null;
  const create = useMutation({
    mutationFn: () => client.reports.create.mutate({ projectId: project!.id, kind, audience, partyId: party?.id ?? null, language, milestoneTaskId }),
    onSuccess: async (r) => {
      await refresh();
      onClose();
      onCreated(r.id);
    },
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  const noClient = audience === 'client' && parties.length === 0;
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.title}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.create} variant="primary" disabled={!offer.data || noClient} loading={create.isPending} block={phone} onPress={() => create.mutate()} />
        </>
      }
    >
      {!offer.data ? (
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="60%" />
          <Skeleton width="80%" />
        </View>
      ) : (
        <View style={{ gap: space[5] }}>
          <RadioGroup label={w.kind} value={kind} options={REPORT_KINDS.map((k) => ({ value: k, label: reportKindName(t.locale, k) }))} onChange={(k) => setKind(k)} />
          {kind === 'milestone_closure' ? (
            <RadioGroup
              label={w.milestone}
              value={milestone}
              options={[{ value: 'closure', label: w.wholeProject }, ...offer.data.milestones.map((m) => ({ value: m.id, label: m.name }))]}
              onChange={setMilestone}
            />
          ) : null}
          {allowed.length > 1 ? (
            <View style={{ gap: space[2] }}>
              <Text variant="footnote" weight="600">
                {w.audience}
              </Text>
              <Segmented label={w.audience} value={audience} segments={allowed.map((a) => ({ value: a, label: audienceName(t.locale, a) }))} onChange={setAudience} />
            </View>
          ) : null}
          {audience === 'client' && parties.length > 1 ? (
            <RadioGroup label={w.party} value={party?.id ?? null} options={parties.map((p) => ({ value: p.id, label: p.name }))} onChange={setPartyId} />
          ) : null}
          {noClient ? (
            <Text variant="footnote" tone="danger">
              {w.noClient}
            </Text>
          ) : null}
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {w.languages}
            </Text>
            <Segmented label={w.languages} value={language} segments={(['en', 'ar', 'both'] as const).map((l) => ({ value: l, label: w.languageNames[l] }))} onChange={setLanguage} />
          </View>
        </View>
      )}
    </Sheet>
  );
}
