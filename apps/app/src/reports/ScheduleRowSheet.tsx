/**
 * The days of a report that the communication plan promises (docs/reports-and-sponsor.md section 12.9). Its rhythm is read
 * from the plan's own words; the first day is the person's to say. Each report is then prepared before its day, and nothing
 * goes out until the project manager approves it.
 */
import { useId, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { readTiming } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { interpolate, pluralise, reportKindName, reportsPageWords, slipDay } from '@almodeer/i18n';
import { Named } from '../documents/FileFields';
import { Act, Acts, Choices, DayField, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Stepper, Unfolds, useLook, useTell, Words } from '../kit';
import { enteredDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useRefreshReports, type ReportListRow } from './data';
import { LANGUAGES } from './page/NewReport';
import { useReportRefusal } from './page/refusals';
import { everyWords, type Every } from './page/words';
import { templateStill } from './templateStill';

type Kind = ReportListRow['kind'];

/** A report of the communication plan. */
export interface SchedulableRow {
  id: string;
  what: string;
  audiencePartyId: string | null;
  audiencePartyName?: string | null;
  audienceGroup: string | null;
  frequency: string | null;
  language: 'en' | 'ar' | null;
}

const KINDS = ['client_progress', 'weekly_status', 'monthly', 'steering_pack', 'sponsor_summary', 'milestone_closure'] as const satisfies readonly Kind[];
const NONE = 'none';

/** The report that a promise reads as: one for the steering committee is its pack, one for the client the client's report. */
export function reportKindOf(row: Pick<SchedulableRow, 'what' | 'audienceGroup'>, clientParty: boolean): Kind {
  if (/steering|committee|لجنة/i.test(`${row.what} ${row.audienceGroup ?? ''}`)) return 'steering_pack';
  return clientParty ? 'client_progress' : 'monthly';
}

export function ScheduleRowSheet({ row, onClose }: { row: SchedulableRow; onClose: () => void }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale).schedule;
  const trpc = useTRPC();
  const { project } = useSession();
  const rules = useQuery(trpc.reports.rules.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const people = usePeople();
  if (rules.data && people.data) return <Days of={row} onClose={onClose} rules={rules.data} parties={people.data.parties.filter((p) => p.kind !== 'internal' && p.kind !== 'sponsor')} />;
  const failed = rules.error ?? people.error;
  return (
    <Panel open fills onClose={onClose} title={w.title}>
      {failed ? <NotLoaded error={failed} onRetry={() => void Promise.all([rules.refetch(), people.refetch()])} /> : <Loading blocks={[{ kind: 'rows', count: 4 }]} />}
    </Panel>
  );
}

type Rules = AppRouterOutputs['reports']['rules'];

function Days({ of, onClose, rules, parties }: { of: SchedulableRow; onClose: () => void; rules: Rules; parties: readonly { id: string; name: string; kind: string }[] }) {
  const { locale } = useLook();
  const { schedule: w, create } = reportsPageWords(locale);
  const client = useTRPCClient();
  const refresh = useRefreshReports();
  const tell = useTell();
  const why = useReportRefusal();
  const existing = rules.rules.find((r) => r.itemId === of.id) ?? null;
  const read = readTiming(of.frequency ?? '', /[\u0600-\u06ff]/.test(of.frequency ?? '') ? 'ar' : 'en').proposal.every ?? null;
  const rhythm = read?.unit === 'weeks' || read?.unit === 'months' ? { n: read.n, unit: read.unit } : null;
  const [partyId, setPartyId] = useState<string>(existing?.partyId ?? of.audiencePartyId ?? NONE);
  const party = parties.find((p) => p.id === partyId) ?? null;
  const [kind, setKind] = useState<Kind>(existing?.kind ?? reportKindOf(of, party?.kind === 'client'));
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]>((existing?.language as (typeof LANGUAGES)[number] | null) ?? of.language ?? locale);
  const [picked, setPicked] = useState<string | null>(existing?.templateId ?? null);
  const templateId = templateStill(rules.templates, picked);
  const [every, setEvery] = useState<Every>(existing?.every ?? rhythm ?? { n: 2, unit: 'weeks' });
  const [typed, setTyped] = useState(existing?.firstOn ? slipDay({ locale, today: '' }, existing.firstOn) : '');
  const [before, setBefore] = useState<number>(existing?.remindDays ?? 5);
  const [more, setMore] = useState(false);
  const moreId = useId();
  const first = enteredDay(typed);
  const lacksClient = kind === 'client_progress' && party?.kind !== 'client';
  const save = useMutation({
    mutationFn: (firstOn: string) => client.reports.schedule.mutate({ itemId: of.id, kind, audiencePartyId: party?.id ?? null, language, templateId, every, firstOn, remindDays: before }),
    onSuccess: async (_, firstOn) => {
      await refresh();
      tell(interpolate(w.saved, { date: slipDay({ locale, today: rules.today }, firstOn) }));
      onClose();
    },
    // A template retired while this was open is offered no more once the list is read again.
    onError: () => refresh(),
    meta: { saysWhy: true },
  });
  const stop = useMutation({
    mutationFn: () => client.reports.stopSchedule.mutate({ id: existing!.id, version: existing!.version }),
    onSuccess: async () => {
      await refresh();
      tell(w.stopped);
      onClose();
    },
    meta: { saysWhy: true },
  });
  const failed = save.error ?? stop.error;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      sub={
        <Words as="note" tone="mute" record="whole">
          {of.what}
        </Words>
      }
      foot={
        <>
          <Acts>
            <Go waiting={save.isPending} notYet={!first.ok ? w.needs : lacksClient ? w.needsClient : null} onPress={() => first.ok && save.mutate(first.day)}>
              {w.save}
            </Go>
            {existing ? (
              <Act waiting={stop.isPending} onPress={() => stop.mutate()}>
                {w.stop}
              </Act>
            ) : null}
          </Acts>
          {failed ? <NotSaved error={failed} why={why(failed)} /> : null}
        </>
      }
    >
      <View style={{ gap: 28 }}>
        <Named title={w.every}>
          <View style={{ gap: 14 }}>
            <Choices across label={w.every} choices={(['weeks', 'months'] as const).map((unit) => ({ id: unit, words: w.units[unit] }))} chosen={every.unit} onChoose={(unit) => setEvery({ ...every, unit })} />
            <Stepper label={w.every} value={every.n} from={1} to={12} sayOf={(n) => everyWords(locale, { ...every, n })} onChange={(n) => setEvery({ ...every, n })} />
          </View>
        </Named>
        <DayField label={w.first} help={w.firstHelp} value={typed} onChange={setTyped} />
        <Named title={w.before}>
          <Stepper label={w.before} value={before} from={0} to={60} sayOf={(n) => pluralise(locale, w.beforeDays, n)} onChange={setBefore} />
        </Named>
        <Words as="note" tone="mute">
          {w.note}
        </Words>
        <View>
          <Acts>
            <Act opens={{ id: moreId, open: more }} onPress={() => setMore(!more)}>
              {w.more}
            </Act>
          </Acts>
        </View>
        <Unfolds open={more || lacksClient} id={moreId} style={{ gap: 28 }}>
          <PickField label={create.kind} groups={[KINDS.map((id) => ({ id, words: reportKindName(locale, id) }))]} chosen={kind} onChoose={setKind} />
          <PickField label={create.for} groups={[[{ id: NONE, words: w.nobody }], parties.map((p) => ({ id: p.id, words: p.name, record: true }))]} chosen={partyId} onChoose={setPartyId} error={lacksClient ? w.needsClient : null} />
          <Named title={create.language}>
            <Choices across label={create.language} choices={LANGUAGES.map((id) => ({ id, words: create.languages[id] }))} chosen={language} onChoose={setLanguage} />
          </Named>
          {rules.templates.length ? <PickField label={w.template} groups={[[{ id: NONE, words: w.own }], rules.templates.map((x) => ({ id: x.id, words: x.name, record: true }))]} chosen={templateId ?? NONE} onChoose={(id) => setPicked(id === NONE ? null : id)} /> : null}
        </Unfolds>
      </View>
    </Panel>
  );
}
