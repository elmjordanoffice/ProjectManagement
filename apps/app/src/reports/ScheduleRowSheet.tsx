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
import { Brought } from '../drafts/Brought';
import { Act, Acts, Choices, DayField, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Stepper, Unfolds, useLook, useTell, Words } from '../kit';
import { enteredDay } from '../lib/dates';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { useWrittenOver } from '../registers/Stands';
import { usePeople } from '../screens/hooks';
import { useGoOn } from '../state/goOn';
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

/** What is set in the panel. The first day stays as it was typed; what is sent is the day it says. */
interface DaysSet {
  partyId: string;
  kind: Kind;
  language: (typeof LANGUAGES)[number];
  templateId: string | null;
  every: Every;
  firstOn: string;
  before: number;
}

function Days({ of, onClose, rules, parties }: { of: SchedulableRow; onClose: () => void; rules: Rules; parties: readonly { id: string; name: string; kind: string }[] }) {
  const { locale } = useLook();
  const { schedule: w, create } = reportsPageWords(locale);
  const client = useTRPCClient();
  const refresh = useRefreshReports();
  const atPress = useGoOn();
  const tell = useTell();
  const why = useReportRefusal();
  const existing = rules.rules.find((r) => r.itemId === of.id) ?? null;
  // Once somebody stops them the days still stand here as they were, and the panel says that they were stopped.
  const [known, setKnown] = useState(existing);
  if (existing && existing !== known) setKnown(existing);
  const stopped = !existing && known !== null;
  const read = readTiming(of.frequency ?? '', /[\u0600-\u06ff]/.test(of.frequency ?? '') ? 'ar' : 'en').proposal.every ?? null;
  const rhythm = read?.unit === 'weeks' || read?.unit === 'months' ? { n: read.n, unit: read.unit } : null;
  const partyOf = (id: string) => parties.find((p) => p.id === id) ?? null;
  const nameOf = (id: string | null) => rules.templates.find((x) => x.id === id)?.name ?? w.own;
  const stands: DaysSet = {
    partyId: (known ? known.partyId : of.audiencePartyId) ?? NONE,
    kind: known?.kind ?? reportKindOf(of, partyOf(known?.partyId ?? of.audiencePartyId ?? NONE)?.kind === 'client'),
    language: (known?.language as DaysSet['language'] | null | undefined) ?? of.language ?? locale,
    templateId: templateStill(rules.templates, known?.templateId ?? null),
    every: known?.every ?? rhythm ?? { n: 2, unit: 'weeks' },
    firstOn: known?.firstOn ?? '',
    before: known?.remindDays ?? 5,
  };
  const form = useWrittenOver<DaysSet>('reportDays', of.id, known?.version ?? 0, stands, {
    partyId: { label: create.for, said: partyOf(stands.partyId)?.name ?? w.nobody },
    kind: { label: create.kind, said: reportKindName(locale, stands.kind) },
    language: { label: create.language, said: create.languages[stands.language] },
    templateId: { label: w.template, said: nameOf(stands.templateId) },
    every: { label: w.every, said: everyWords(locale, stands.every) },
    firstOn: { label: w.first, said: stands.firstOn ? slipDay({ locale, today: '' }, stands.firstOn) : null },
    before: { label: w.before, said: pluralise(locale, w.beforeDays, stands.before) },
  });
  const { partyId, kind, language, every, before } = form.draft;
  const party = partyOf(partyId);
  const templateId = templateStill(rules.templates, form.draft.templateId);
  const [more, setMore] = useState(false);
  const moreId = useId();
  const first = enteredDay(form.draft.firstOn);
  const inMore = (['kind', 'partyId', 'language', 'templateId'] as const).some((key) => form.clashes.includes(key));
  const lacksClient = kind === 'client_progress' && party?.kind !== 'client';
  const save = useMutation({
    mutationFn: (firstOn: string) => client.reports.schedule.mutate({ itemId: of.id, version: existing ? form.version : null, kind, audiencePartyId: party?.id ?? null, language, templateId, every, firstOn, remindDays: before }),
    onMutate: atPress,
    onSuccess: async (_, firstOn, goOn) => {
      form.done();
      await refresh();
      const said = interpolate(w.saved, { date: slipDay({ locale, today: rules.today }, firstOn) });
      goOn(() => {
        tell(said);
        onClose();
      }, said);
    },
    // Read again: a template retired while this was open is offered no more, and what a colleague set is told.
    onError: (error) => {
      form.failed(error);
      return refresh();
    },
    meta: { saysWhy: true },
  });
  const stop = useMutation({
    mutationFn: () => client.reports.stopSchedule.mutate({ id: existing!.id, version: existing!.version }),
    onMutate: atPress,
    onSuccess: async (_, _none, goOn) => {
      form.done();
      await refresh();
      goOn(() => {
        tell(w.stopped);
        onClose();
      }, w.stopped);
    },
    meta: { saysWhy: true },
  });
  const failed = save.error ?? stop.error;
  const changed = stopped && errorCode(failed) === 'changedElsewhere';
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={w.title}
      about={of.what}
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
          {failed ? <NotSaved error={failed} why={changed ? w.gone : (form.why ?? why(failed))} /> : null}
        </>
      }
    >
      <View style={{ gap: 28 }}>
        {stopped && !changed ? (
          <View role="status">
            <Words as="note" weight="600">
              {w.gone}
            </Words>
          </View>
        ) : null}
        <Brought of={form} changed={form.clashes.length > 0} />
        <Named title={w.every}>
          <View style={{ gap: 14 }}>
            <Choices across label={w.every} choices={(['weeks', 'months'] as const).map((unit) => ({ id: unit, words: w.units[unit] }))} chosen={every.unit} onChoose={(unit) => form.set({ every: { ...every, unit } })} />
            <Stepper label={w.every} value={every.n} from={1} to={12} sayOf={(n) => everyWords(locale, { ...every, n })} onChange={(n) => form.set({ every: { ...every, n } })} />
            {form.under('every')}
          </View>
        </Named>
        <View>
          <DayField label={w.first} help={form.help('firstOn') ?? w.firstHelp} value={form.draft.firstOn} onChange={(firstOn) => form.set({ firstOn })} />
          {form.under('firstOn', true)}
        </View>
        <Named title={w.before}>
          <Stepper label={w.before} value={before} from={0} to={60} sayOf={(n) => pluralise(locale, w.beforeDays, n)} onChange={(days) => form.set({ before: days })} />
          {form.under('before')}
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
        <Unfolds open={more || lacksClient || inMore} id={moreId} style={{ gap: 28 }}>
          <View>
            <PickField label={create.kind} groups={[KINDS.map((id) => ({ id, words: reportKindName(locale, id) }))]} chosen={kind} onChoose={(to) => form.set({ kind: to })} />
            {form.under('kind')}
          </View>
          <View>
            <PickField label={create.for} groups={[[{ id: NONE, words: w.nobody }], parties.map((p) => ({ id: p.id, words: p.name, record: true }))]} chosen={partyId} onChoose={(to) => form.set({ partyId: to })} error={lacksClient ? w.needsClient : null} />
            {form.under('partyId')}
          </View>
          <Named title={create.language}>
            <Choices across label={create.language} choices={LANGUAGES.map((id) => ({ id, words: create.languages[id] }))} chosen={language} onChoose={(to) => form.set({ language: to })} />
            {form.under('language')}
          </Named>
          {rules.templates.length ? (
            <View>
              <PickField label={w.template} groups={[[{ id: NONE, words: w.own }], rules.templates.map((x) => ({ id: x.id, words: x.name, record: true }))]} chosen={templateId ?? NONE} onChoose={(id) => form.set({ templateId: id === NONE ? null : id })} />
              {form.under('templateId')}
            </View>
          ) : null}
        </Unfolds>
      </View>
    </Panel>
  );
}
