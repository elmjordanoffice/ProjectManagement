/**
 * "Schedule this row" on the communication plan (docs/reports-and-sponsor.md section 12.9;
 * docs/living-plans.md section 9.1): a report row becomes a report rule, with the report it prepares,
 * the party it is for, its languages, its template, how often and from which date. The rhythm is read
 * from the row's frequency as written, by the contract calendar's closed grammar; the first date is
 * the manager's to type. Almodeer then prepares each report before its date; nothing leaves until the
 * project manager approves it and marks it sent.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { readTiming, REPORT_KINDS, type ReportKind } from '@almodeer/domain';
import { interpolate, pluralise, reportKindName } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { enteredDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, NumberInput, RadioGroup, Segmented, Sheet, Text, useToast } from '../ui';
import { reportsErrorText, useRefreshReports } from './data';

const NONE = 'none';

export interface SchedulableRow {
  id: string;
  what: string;
  audiencePartyId: string | null;
  audienceGroup: string | null;
  frequency: string | null;
  language: 'en' | 'ar' | null;
}

/** The report a row reads as: a written report to the client is a client progress report; a steering committee row a steering committee pack. */
export function reportKindOf(row: Pick<SchedulableRow, 'what' | 'audienceGroup'>, clientParty: boolean): ReportKind {
  const words = `${row.what} ${row.audienceGroup ?? ''}`;
  if (/steering|committee|لجنة/i.test(words)) return 'steering_pack';
  return clientParty ? 'client_progress' : 'monthly';
}

export function ScheduleRowSheet({ row, onClose }: { row: SchedulableRow; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.reports.schedule;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshReports();
  const people = usePeople();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const rules = useQuery(trpc.reports.rules.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const existing = rules.data?.rules.find((r) => r.itemId === row.id) ?? null;
  const parties = (people.data?.parties ?? []).filter((p) => p.kind !== 'internal' && p.kind !== 'sponsor');
  const rhythm = readTiming(row.frequency ?? '', t.locale).proposal.every ?? null;
  const [partyId, setPartyId] = useState<string>(existing?.partyId ?? row.audiencePartyId ?? NONE);
  const party = parties.find((p) => p.id === partyId) ?? null;
  const [kind, setKind] = useState<ReportKind>(existing?.kind ?? reportKindOf(row, party?.kind === 'client'));
  const [language, setLanguage] = useState<'en' | 'ar' | 'both'>((existing?.language as 'en' | 'ar' | 'both' | null) ?? row.language ?? t.locale);
  const [templateId, setTemplateId] = useState<string>(existing?.templateId ?? NONE);
  const [unit, setUnit] = useState<'weeks' | 'months'>(existing?.every?.unit ?? rhythm?.unit ?? 'weeks');
  const [n, setN] = useState<number>(existing?.every?.n ?? rhythm?.n ?? 2);
  const [firstOn, setFirstOn] = useState(existing?.firstOn ?? '');
  const [remind, setRemind] = useState<number>(existing?.remindDays ?? 5);
  const first = enteredDay(firstOn);
  const save = useMutation({
    mutationFn: () =>
      client.reports.schedule.mutate({
        itemId: row.id,
        kind,
        audiencePartyId: party?.id ?? null,
        language,
        templateId: templateId === NONE ? null : templateId,
        every: { n, unit },
        firstOn: first.ok ? first.day : '',
        remindDays: remind,
      }),
    onSuccess: async () => {
      await refresh();
      await rules.refetch();
      onClose();
    },
    onError: (e) => toast.error(reportsErrorText(t, e)),
  });
  const ready = first.ok && n >= 1 && (kind !== 'client_progress' || party?.kind === 'client');
  const everyLabel = (u: 'weeks' | 'months') => pluralise(t.locale, u === 'weeks' ? w.everyWeeks : w.everyMonths, n);
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.title, { what: row.what })}
      description={w.intro}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.save} variant="primary" disabled={!ready} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <View style={{ gap: space[5] }}>
        <RadioGroup label={w.kind} value={kind} options={REPORT_KINDS.map((k) => ({ value: k, label: reportKindName(t.locale, k) }))} onChange={setKind} />
        <RadioGroup label={w.audienceParty} value={partyId} options={[{ value: NONE, label: w.noParty }, ...parties.map((p) => ({ value: p.id, label: p.name }))]} onChange={setPartyId} />
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {w.languages}
          </Text>
          <Segmented label={w.languages} value={language} segments={(['en', 'ar', 'both'] as const).map((l) => ({ value: l, label: t.m.reports.create.languageNames[l] }))} onChange={setLanguage} />
        </View>
        {rules.data && rules.data.templates.length > 0 ? (
          <RadioGroup label={w.template} value={templateId} options={[{ value: NONE, label: w.noTemplate }, ...rules.data.templates.map((x) => ({ value: x.id, label: x.name }))]} onChange={setTemplateId} />
        ) : null}
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {w.every}
          </Text>
          <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <NumberInput label={w.every} value={n} onCommit={setN} min={1} max={12} />
            <Segmented label={w.every} value={unit} segments={(['weeks', 'months'] as const).map((u) => ({ value: u, label: everyLabel(u) }))} onChange={setUnit} />
          </View>
        </View>
        <DateField label={w.firstOn} value={firstOn} onChangeText={setFirstOn} />
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {w.remindDays}
          </Text>
          <NumberInput label={w.remindDays} value={remind} onCommit={setRemind} min={0} max={60} />
        </View>
      </View>
    </Sheet>
  );
}
