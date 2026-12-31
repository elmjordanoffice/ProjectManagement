/**
 * The reports that the project promised. While the contract gives two rhythms nobody can say on which day the next one is
 * owed, so the tile asks that first, with the contract's own answers; after that each promise has its days, or the way to
 * give it some.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { readTiming } from '@almodeer/domain';
import { clausePlace, interpolate, isolateName, reportsPageWords, slipDay, type Locale } from '@almodeer/i18n';
import { AnswerWays, useAnswering } from '../../contract/Points';
import { Act, Acts, NotSaved, Rows, Second, Tile, useLook, useTell, Words } from '../../kit';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { askQuestion } from '../../matters/questions';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { untilHere } from '../../ui/untilHere';
import { useRefreshReports, type ReportRule } from '../data';
import { ScheduleRowSheet, type SchedulableRow } from '../ScheduleRowSheet';
import { everyWords, type Every } from './words';

/** "Every two weeks", as the plan says it in either language, or its own words where code can't read them. */
export function rhythmWords(locale: Locale, every: Every | null, typed: string | null): string | null {
  const read = every ?? (typed ? (readTiming(typed, /[\u0600-\u06ff]/.test(typed) ? 'ar' : 'en').proposal.every ?? null) : null);
  if (read && (read.unit === 'weeks' || read.unit === 'months')) return everyWords(locale, { n: read.n, unit: read.unit });
  return typed ? isolateName(locale, typed) : null;
}

/** What the project promised to report, asked for with the reports themselves: where it is nothing, the page is laid out without it. */
export function useOwed(reads = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  const of = { projectId: project?.id ?? '' };
  const on = { enabled: reads && !!project };
  const items = useQuery(trpc.communication.items.queryOptions(of, on));
  const kept = useQuery(trpc.reports.rules.queryOptions(of, on));
  const questions = useQuery(trpc.matters.questions.queryOptions(of, on));
  const promised = (items.data?.items ?? []).filter((i) => i.kind === 'report');
  const rhythms = (questions.data?.questions ?? []).filter((q) => q.options?.some((o) => o.id === 'two_weekly'));
  return { items, kept, questions, promised, rhythms, nothing: !!items.data && !!questions.data && !promised.length && !rhythms.length };
}

/** Nothing is owed: one line across the page, with the way to where it would be promised. */
export function NothingOwed() {
  const { locale } = useLook();
  const { owed: w } = reportsPageWords(locale);
  return (
    <Tile tone="client" size="full">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 24, rowGap: 4 }}>
        <Words style={{ flexShrink: 1 }}>{w.none}</Words>
        <Act href="/plan/stakeholders?view=communication">{w.plan}</Act>
      </View>
    </Tile>
  );
}

export function Owed({ size = 'beside', of: { items, kept, questions, promised, rhythms }, today, rules, readOnly }: { size?: 'beside' | 'full'; of: ReturnType<typeof useOwed>; today: string; rules: /** Null where they couldn't be read: then no day is said. */ readonly ReportRule[] | null; readOnly: boolean }) {
  const { locale } = useLook();
  const w = reportsPageWords(locale);
  const asked = rhythms.map((q) => askQuestion(locale, today, q, { missing: [], nameOf: () => null }));
  const answering = useAnswering(asked);
  const [setting, setSetting] = useState<SchedulableRow | null>(null);
  const shut = useShut(setting, setSetting);
  const waits = untilHere([items, kept, questions], 2);
  const point = answering.points[0];

  if (point && !point.settled) {
    const q = point.asked.of;
    const clause = (i: number) => clausePlace(locale, q.quotes[i]?.clause ?? '', q.quotes[i]?.documentTitle ?? undefined) ?? '';
    return (
      <Tile tone="client" size={size} name={point.asked.says.title}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 28, rowGap: 14, marginTop: 2 }}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Words tone="mute">{q.quotes.length > 1 ? [w.rhythm.twoWeekly, w.rhythm.monthly].map((every, i) => interpolate(w.rhythm.line, { clause: clause(i), every })).join(' ') : point.asked.says.why}</Words>
            <Words tone="mute">{w.rhythm.then}</Words>
          </View>
          <View style={{ flexShrink: 1 }}>
            <AnswerWays point={point} of={answering} readOnly={readOnly} small />
          </View>
        </View>
      </Tile>
    );
  }
  return (
    <Tile tone="client" size={size} name={w.owed.name} under={w.owed.under}>
      {waits ?? (
        <Rows label={w.owed.name}>
          {promised.map((item) => {
            const plan = kept.data!.rules.find((r) => r.itemId === item.id) ?? null;
            return <PromisedRow key={item.id} item={item} every={plan?.every ?? null} rule={rules && (rules.find((r) => r.id === plan?.id) ?? null)} dated={rules !== null} today={today} readOnly={readOnly} onSet={() => setSetting(item)} />;
          })}
        </Rows>
      )}
      {setting ? <ScheduleRowSheet key={setting.id} row={setting} onClose={shut} /> : null}
    </Tile>
  );
}

function PromisedRow({ item, every, rule, dated, today, readOnly, onSet }: { item: SchedulableRow; every: Every | null; rule: ReportRule | null; dated: boolean; today: string; readOnly: boolean; onSet: () => void }) {
  const { locale } = useLook();
  const { owed: w, to } = reportsPageWords(locale);
  const client = useTRPCClient();
  const refresh = useRefreshReports();
  const tell = useTell();
  const day = (on: string) => slipDay({ locale, today }, on);
  const again = useMutation({ mutationFn: () => client.reports.confirmAgain.mutate({ id: rule!.id, version: rule!.version }), onSuccess: async () => (await refresh(), tell(w.kept)), meta: { saysWhy: true } });
  const what = isolateName(locale, item.what);
  const whom = item.audiencePartyName ? interpolate(to.party, { party: isolateName(locale, item.audiencePartyName) }) : item.audienceGroup ? isolateName(locale, item.audienceGroup) : null;
  return (
    <View style={{ paddingVertical: 12, gap: 2 }}>
      <Words weight="600" record tight>
        {item.what}
      </Words>
      <Words as="note" tone="mute">
        {[rhythmWords(locale, every, item.frequency), whom].filter(Boolean).join(locale === 'ar' ? '، ' : '. ')}
      </Words>
      {!dated ? null : rule?.skipped ? (
        <>
          <Words as="note" style={{ marginTop: 6 }}>
            {w.again}
          </Words>
          {readOnly ? null : (
            <Acts>
              <Second small waiting={again.isPending} said={interpolate(w.confirmSaid, { what })} onPress={() => again.mutate()}>
                {w.confirm}
              </Second>
              <Act small said={interpolate(w.changeSaid, { what })} onPress={onSet}>
                {w.change}
              </Act>
            </Acts>
          )}
          {again.error ? <NotSaved error={again.error} /> : null}
        </>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
          {rule?.late.length ? (
            <Words as="note" weight="600" tone="lateInk">
              {interpolate(w.late, { date: day(rule.late.at(-1)!) })}
            </Words>
          ) : null}
          <Words as="note" weight="600">
            {rule ? (rule.next ? interpolate(w.next, { date: day(rule.next) }) : w.noNext) : w.noDay}
          </Words>
          {readOnly ? null : (
            <Act small landing={`days:${item.id}`} said={interpolate(rule ? w.changeSaid : w.setSaid, { what })} onPress={onSet}>
              {rule ? w.change : w.set}
            </Act>
          )}
        </View>
      )}
    </View>
  );
}
