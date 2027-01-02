/** Preparing a report: which one, for whom and in which language. Code writes it from the plan at once, as a draft; Deputy words it where it is set up. */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { reportAudience } from '@almodeer/domain';
import { audienceName, interpolate, madeWords, reportKindName, reportsPageWords, slipDay, type ReportKindWord } from '@almodeer/i18n';
import { Named } from '../../documents/FileFields';
import { Acts, Choices, Go, Loading, NotLoaded, NotSaved, Panel, PickField, useLook, Words } from '../../kit';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { useRefreshReports, type ReportListRow, type ReportRule } from '../data';
import { reportPage } from './hrefs';
import { useReportRefusal } from './refusals';

/** The client's first: it is the one that the contract asks for. */
const KINDS = ['client_progress', 'weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'milestone_closure'] as const satisfies readonly ReportKindWord[];
export const LANGUAGES = ['en', 'ar', 'both'] as const;
const WHOLE = 'closure';

/** A day that a rule owes a report on. */
export interface OwedDay {
  rule: ReportRule;
  on: string;
}

/** `owed` is the day it was opened for: what is asked starts with the report that is owed on it, and what is made is that day's. */
export function NewReport({ today, owed, onClose }: { today: string; owed?: OwedDay | undefined; onClose: () => void }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale).create;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const router = useRouter();
  const atPress = useGoOn();
  const refresh = useRefreshReports();
  const why = useReportRefusal();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const offer = useQuery(trpc.reports.offer.queryOptions({ projectId }, { enabled: !!project }));
  const [kind, setKind] = useState<ReportListRow['kind']>(owed?.rule.kind ?? 'client_progress');
  const [about, setAbout] = useState<string>(WHOLE);
  const [chosenAudience, setAudience] = useState<ReportListRow['audience'] | null>(null);
  const [partyId, setPartyId] = useState<string | null>(null);
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]>(locale);
  const milestoneTaskId = kind === 'milestone_closure' && about !== WHOLE ? about : null;
  const toParty = offer.data?.milestones.find((m) => m.id === milestoneTaskId)?.owed ?? false;
  const allowed = offer.data?.kinds.find((k) => k.kind === kind)?.audiences ?? [];
  const audience = chosenAudience && allowed.includes(chosenAudience) ? chosenAudience : reportAudience(kind, { milestoneOwedToParty: toParty });
  const parties = offer.data?.parties ?? [];
  const party = audience === 'client' ? (parties.find((p) => p.id === partyId) ?? parties[0] ?? null) : null;
  const nobody = audience === 'client' && !party;
  const create = useMutation({
    mutationFn: () => client.reports.create.mutate({ projectId, kind, audience, partyId: party?.id ?? null, language, milestoneTaskId, ...(owed?.rule.kind === kind ? { owed: { ruleId: owed.rule.id, on: owed.on } } : null) }),
    onMutate: atPress,
    onSuccess: async (made, _given, goOn) => {
      await refresh();
      goOn(() => {
        onClose();
        router.push(reportPage(made.id));
      }, madeWords(locale).report);
    },
    meta: { saysWhy: true },
  });
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      foot={
        offer.data ? (
          <>
            <Acts>
              <Go waiting={create.isPending} notYet={nobody ? w.noClient : null} onPress={() => create.mutate()}>
                {w.go}
              </Go>
            </Acts>
            {create.error ? <NotSaved error={create.error} why={why(create.error)} /> : null}
          </>
        ) : undefined
      }
    >
      {!offer.data ? (
        offer.error ? <NotLoaded error={offer.error} onRetry={() => void offer.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 5 }]} />
      ) : (
        <View style={{ gap: 28 }}>
          <Named title={w.kind}>
            <Choices whole label={w.kind} choices={KINDS.map((id) => ({ id, words: reportKindName(locale, id), note: w.notes[id] }))} chosen={kind} onChoose={setKind} />
          </Named>
          {kind === 'milestone_closure' ? (
            <PickField label={w.milestone} groups={[[{ id: WHOLE, words: w.whole }], offer.data.milestones.map((m) => ({ id: m.id, words: m.name, record: true }))]} chosen={about} onChoose={setAbout} />
          ) : null}
          {allowed.length > 1 ? (
            <Named title={w.for}>
              <Choices across label={w.for} choices={allowed.map((id) => ({ id, words: audienceName(locale, id) }))} chosen={audience} onChoose={setAudience} />
            </Named>
          ) : null}
          {audience === 'client' && parties.length > 1 ? <PickField label={w.party} groups={[parties.map((p) => ({ id: p.id, words: p.name, record: true }))]} chosen={party?.id ?? null} onChoose={setPartyId} /> : null}
          <Named title={w.language}>
            <Choices across label={w.language} choices={LANGUAGES.map((id) => ({ id, words: w.languages[id] }))} chosen={language} onChoose={setLanguage} />
          </Named>
          <Words as="note" tone="mute">
            {nobody ? w.noClient : interpolate(w.note, { date: slipDay({ locale, today }, today) })}
          </Words>
        </View>
      )}
    </Panel>
  );
}
