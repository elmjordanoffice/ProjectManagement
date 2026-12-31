import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { currencyDigits, entryLabel, ENTRY_STATUSES_3B, RAID_KINDS, type RaidKind, type Sharing } from '@almodeer/domain';
import { formatDate, interpolate, isolate, slipSum, type RiskPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { calendarOf, lastDay } from '../../commitments/page/useSayWhen';
import { DayRuler, RatingPick, useRatingWords } from '../../drawings';
import { Act, Answers, DayField, Field, Filter, Go, NotSaved, Panel, PickField, useLanding, useLook, useTell, Words } from '../../kit';
import { Brought } from '../../drafts/Brought';
import { own } from '../../knowledge/words';
import { parseDay } from '../../lib/dates';
import { httpStatus, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { useReadEntriesAgain, type Entry } from '../data';
import { registerHref } from '../registerHref';
import { useStands } from '../Stands';
import { useCorrection } from '../useCorrection';
import { statusWord } from '../words';
import { asNew, asSent, DAY, draftOf, TEXTS, type EntryDraft, type TextId } from './draft';
import { ownersOf, peopleOf, workOf } from './pick';
import type { EntryChanges, LogPage } from './useLog';
import { WhoPick } from './WhoPick';

/** How a kind is tied to the work it is about. */
export const RELATION = { risk: 'threatens', issue: 'affects', assumption: 'depends_on', dependency: 'depends_on' } as const satisfies Record<RaidKind, string>;

const EVERY_DAY = { isWorkday: () => true };

/** An entry that was added, and the task it couldn't be tied to. */
interface Untied {
  row: { id: string; version: number; number: number | null; kind: RaidKind };
  to: { id: string; name: string };
}

/** What a panel starts from: a new entry of a kind, perhaps about a task, or one to correct. */
export type EntryAsked = { kind: RaidKind; entry?: undefined; taskId?: string | null } | { entry: Entry; kind?: undefined; taskId?: undefined };

/**
 * Adding an entry, and correcting one. One line is enough to add it; how bad it is, who watches it and what it threatens
 * come after, and the rest is folded. What was typed stays when a save fails, and when the panel is closed.
 */
export function EntryPanel({ asked, onClose, onAdded, ...rest }: { asked: EntryAsked | null; page: LogPage; w: RiskPageWords; changes: EntryChanges; onClose: () => void; onAdded: (added: { id: string; version: number; kind: RaidKind; number: number | null }) => void }) {
  return asked ? <Asking key={asked.entry?.id ?? 'new'} asked={asked} onClose={onClose} onAdded={onAdded} {...rest} /> : null;
}

function Asking({ asked, page, w, changes, onClose, onAdded }: { asked: EntryAsked; page: LogPage; w: RiskPageWords; changes: EntryChanges; onClose: () => void; onAdded: Parameters<typeof EntryPanel>[0]['onAdded'] }) {
  const { m, layout, locale } = useLook();
  const p = w.panel;
  const tell = useTell();
  const client = useTRPCClient();
  const refresh = useReadEntriesAgain();
  const { project } = useSession();
  const { today } = page.log;
  const of = asked.entry ?? null;
  // As it stands now: somebody else may change it while the panel is open.
  const entry = of && ([...page.log.entries, ...page.log.drafts].find((e) => e.id === of.id) ?? of);
  const ties = entry ? page.log.links.filter((l) => l.from.id === entry.id && l.to.type === 'plan_task') : [];
  // A new one that was begun is back where it was: for its kind, and for the task it was to be about.
  const correction = useCorrection<EntryDraft>(
    'entry',
    entry ? entry.id : `new ${asked.kind!} ${asked.taskId ?? ''}`.trim(),
    entry?.version ?? 0,
    draftOf(entry ? (entry.kind as RaidKind) : asked.kind!, entry, ties[0]?.to.id ?? asked.taskId ?? null, (at) => formatDate(locale, at, 'long')),
  );
  const { draft, set } = correction;
  const { kind, rating, day, status, task } = draft;
  const [more, setMore] = useState(!!entry || !!correction.back);
  const [tried, setTried] = useState(false);
  const [untied, setUntied] = useState<Untied | null>(null);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => void (open.current = false);
  }, []);
  const land = useLanding();
  const say = useSaid();
  const router = useRouter();
  const atPress = useGoOn();

  const closing = !!entry && status !== ENTRY_STATUSES_3B[kind][0];
  const closedDay = draft.closedOn.trim() ? parseDay(draft.closedOn) : null;
  const badClosed = closing && !!draft.closedOn.trim() && !closedDay;

  /** What it is tied to in the Schedule, one of them; an entry tied to several keeps them all. */
  const tie = async (id: string) => {
    if (ties.length > 1 || (ties[0]?.to.id ?? null) === task || !project) return;
    const was = ties[0]?.id;
    if (task) await client.registers.link.mutate({ projectId: project.id, from: { type: 'register_entry', id }, to: { type: 'plan_task', id: task }, relation: RELATION[kind], instead: was });
    else if (was) await client.registers.unlink.mutate({ linkId: was });
  };
  const addedSaid = (row: Untied['row']) => interpolate(p.added[row.kind], { label: entryLabel(row.kind, row.number) ?? '' });
  const wayTo = (id: string) => () => router.push(registerHref('risks', id) as Href);
  const untiedSaid = (to: Untied['to']) => interpolate(p.untied, { task: isolate(to.name) });
  const tieLate = async ({ row, to }: Untied) => {
    await client.registers.link.mutate({ projectId: project!.id, from: { type: 'register_entry', id: row.id }, to: { type: 'plan_task', id: to.id }, relation: RELATION[row.kind] });
    await refresh();
  };
  const again = useMutation({
    meta: { saysWhy: true },
    mutationFn: tieLate,
    onMutate: atPress,
    onSuccess: (_, { row }, goOn) =>
      goOn(
        () => {
          onAdded(row);
          onClose();
        },
        addedSaid(row),
        'success',
        wayTo(row.id),
      ),
  });
  const save = useMutation({
    meta: { saysWhy: true },
    mutationFn: async () => {
      if (entry) {
        const { changed, version } = correction;
        const sent = asSent(kind, changed);
        const state = 'status' in changed || (closing && 'closedOn' in changed) ? { status, closedOn: closing ? (closedDay ?? entry.closedOn ?? today) : null } : null;
        if (state || Object.keys({ ...sent.entry, ...sent.fields }).length) await changes.correct.mutateAsync({ of: { id: entry.id, version }, ...sent, ...state });
        await tie(entry.id).finally(refresh);
        return null;
      }
      const row = await client.registers.create.mutate({ projectId: project!.id, kind, ...asNew(kind, draft), tags: [] });
      // The entry is kept whether or not what it is tied to is: a second press would add it twice, so only the tie is left to try.
      const tied = await tie(row.id).then(() => true, () => false);
      await refresh();
      return { ...row, kind, untied: tied || !task ? null : { id: task, name: page.plan?.tasks.find((t) => t.id === task)?.name ?? '' } };
    },
    onMutate: atPress,
    onSuccess: (added, _given, goOn) => {
      if (added?.untied) {
        const { untied: to, ...row } = added;
        if (open.current) {
          setUntied({ row, to });
          land('tie');
        } else say.error(`${addedSaid(row)}. ${untiedSaid(to)}`, { label: m.common.retry, run: () => void tieLate({ row, to }).then(() => say.success(p.saved), () => say.error(untiedSaid(to))) });
        return;
      }
      goOn(
        () => {
          if (added) onAdded(added);
          else tell(p.saved);
          onClose();
        },
        added ? addedSaid(added) : p.saved,
        'success',
        added ? wayTo(added.id) : undefined,
      );
    },
    onError: (why) => {
      if (!entry || httpStatus(why) !== 409) return;
      correction.refused();
      // What stands now may be under a field that is folded away.
      setMore(true);
    },
  });
  const press = () => {
    setTried(true);
    if (draft.title.trim() && !badClosed && project && !save.isPending) void save.mutateAsync().then(correction.done, () => undefined);
  };

  const nameOf = (id: string | null) => page.parties.flatMap((x) => x.people).find((x) => x.id === id)?.name ?? p.nobody;
  const LABELS: Record<TextId, string> = { response: p.response, earlySign: p.sign, cause: p.cause, effect: p.effect, impact: p.issueImpact, action: p.action, restsOn: p.restsOn, needed: p.needed };
  const now = correction.stands;
  const party = page.parties.find((x) => x.id === now.party)?.name;
  const work = page.plan?.tasks.find((t) => t.id === now.task)?.name;
  const rated = useRatingWords();
  const stands = useStands<EntryDraft>(correction, {
    ...(Object.fromEntries((Object.keys(LABELS) as TextId[]).map((id) => [id, { label: LABELS[id], said: now[id].trim() }])) as Record<TextId, { label: string; said: string | null }>),
    kind: { label: p.kind, said: m.registerPages.kinds[now.kind] },
    title: { label: p.first[kind], said: now.title },
    about: { label: p.description, said: now.about.trim() },
    rating: { label: p.bad, said: now.rating.likelihood && now.rating.impact ? rated.said({ likelihood: now.rating.likelihood, impact: now.rating.impact }) : null },
    owner: { label: kind === 'assumption' ? w.whoOwns : p.who[kind], said: nameOf(now.owner) },
    checker: { label: p.who.assumption, said: nameOf(now.checker) },
    direction: { label: p.waits.label, said: p.waits[now.direction] },
    party: { label: p.party, said: party ?? p.nobody },
    day: { label: p.by[kind], said: now.day && w.day(now.day) },
    sharing: { label: p.share.label, said: p.share[now.sharing] },
    status: { label: p.status, said: statusWord({ m, locale }, kind, now.status) },
    closedOn: { label: p.closedOn, said: now.closedOn || null },
    task: { label: p.threatens[kind], said: work ?? p.nothing },
  });

  const calendar = page.plan?.calendar;
  const ruler = (
    <View>
      <Label>{p.by[kind]}</Label>
      <DayRuler
        today={today}
        value={day && day > today ? day : null}
        onChange={(on) => set({ day: on })}
        {...(day ? { onClear: () => set({ day: null }) } : null)}
        label={p.by[kind]}
        last={lastDay(today)}
        calendar={calendar ? calendarOf(calendar.workingWeekdays, calendar.holidays) : EVERY_DAY}
        notes={[]}
      />
      {day && day <= today ? (
        <Words as="note" tone="mute">
          {w.day(day)}
        </Words>
      ) : null}
      {stands.under('day')}
    </View>
  );
  const lines = (label: string, id: TextId | 'about') => (
    <View key={id}>
      <Field kind="lines" label={label} value={draft[id]} onChange={(v) => set({ [id]: v })} help={stands.help(id)} />
      {stands.under(id, true)}
    </View>
  );
  const who = (id: 'owner' | 'checker', label: string) => (
    <View>
      <Label>{label}</Label>
      <WhoPick label={label} people={id === 'checker' ? peopleOf(page.parties) : ownersOf(page.parties)} chosen={draft[id]} onChoose={(person) => set({ [id]: person })} others={p.others} />
      {stands.under(id)}
    </View>
  );
  if (untied) {
    const goOn = () => {
      onAdded(untied.row);
      onClose();
    };
    return (
      <Panel
        open
        fills
        onClose={goOn}
        title={p.title[untied.row.kind]}
        about={entryLabel(untied.row.kind, untied.row.number) ?? undefined}
        foot={
          <View style={{ gap: 10 }}>
            {again.error ? <NotSaved error={again.error} /> : null}
            <Go wide landing="tie" onPress={() => again.mutate(untied)} waiting={again.isPending}>
              {m.common.retry}
            </Go>
          </View>
        }
      >
        <View style={{ gap: 6, alignItems: 'flex-start' }}>
          <View role="alert" style={{ gap: 6 }}>
            <Words weight="600">{addedSaid(untied.row)}</Words>
            <Words record="whole">{untiedSaid(untied.to)}</Words>
          </View>
          <Act onPress={goOn}>{p.goOn}</Act>
        </View>
      </Panel>
    );
  }
  const refused = httpStatus(save.error) === 409 ? stands.why : httpStatus(save.error) === 400 ? m.contractErrors.invalid : undefined;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={entry ? p.correct[kind] : p.title[kind]}
      about={entry?.title}
      foot={
        <View style={{ gap: 10 }}>
          {save.error ? <NotSaved error={save.error} why={refused} /> : null}
          <Go wide onPress={press} waiting={save.isPending}>
            {entry ? p.save : p.add[kind]}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 28, paddingBottom: 12 }}>
        <View style={{ gap: 14 }}>
          <Brought of={correction} changed={correction.clashes.length > 0} />
          {entry ? null : <Filter label={p.kind} kinds={RAID_KINDS.map((id) => ({ id, words: m.registerPages.kinds[id] }))} chosen={kind} onChoose={(id) => set({ kind: id })} />}
          <View>
            <Field key={kind} kind="lines" label={p.first[kind]} value={draft.title} onChange={(title) => set({ title })} focused={!entry} error={tried && !draft.title.trim() ? p.firstMissing : null} help={stands.help('title')} />
            {stands.under('title', true)}
          </View>
          {kind === 'risk' && !entry ? <Learned title={draft.title} w={w} /> : null}
        </View>
        {kind === 'risk' ? (
          <View>
            <Label help={layout === 'phone' ? null : p.badHelp}>{p.bad}</Label>
            <RatingPick value={rating} onChange={(to) => set({ rating: to })} />
            {stands.under('rating')}
          </View>
        ) : null}
        {kind === 'dependency' ? (
          <View style={{ gap: 16 }}>
            <View>
              <Answers
                label={p.waits.label}
                answers={[
                  { id: 'we_wait', words: p.waits.we_wait },
                  { id: 'they_wait', words: p.waits.they_wait },
                ]}
                chosen={draft.direction}
                onAnswer={(id) => set({ direction: id as EntryDraft['direction'] })}
              />
              {stands.under('direction')}
            </View>
            <View>
              <PickField label={p.party} groups={[page.parties.filter((x) => x.kind !== 'internal').map((x) => ({ id: x.id, words: x.name, record: true })), ...(draft.party ? [[{ id: '', words: p.nobody }]] : [])]} chosen={draft.party} onChoose={(id) => set({ party: id || null })} none={p.nobody} help={stands.help('party')} />
              {stands.under('party', true)}
            </View>
          </View>
        ) : null}
        {who(kind === 'assumption' ? 'checker' : 'owner', p.who[kind])}
        {page.plan && ties.length < 2 ? (
          <View>
            <PickField label={p.threatens[kind]} groups={[...(task ? [[{ id: '', words: p.nothing }]] : []), ...workOf(page.plan, task)]} chosen={task} onChoose={(id) => set({ task: id || null })} none={p.nothing} help={stands.help('task')} />
            {stands.under('task', true)}
          </View>
        ) : null}
        {DAY[kind] ? ruler : null}
        <View style={{ gap: 20 }}>
          <View style={{ alignItems: 'flex-start' }}>
            <Act onPress={() => setMore(!more)} opens={{ id: 'entry-more', open: more }}>
              {more ? p.less : p.more}
            </Act>
          </View>
          {more ? (
            <View id="entry-more" style={{ gap: 20 }}>
              {TEXTS[kind].map((id) => lines(LABELS[id], id))}
              {lines(p.description, 'about')}
              {DAY[kind] ? null : ruler}
              {kind === 'assumption' ? who('owner', w.whoOwns) : null}
              <View>
                <Label>{p.share.label}</Label>
                <Answers
                  label={p.share.label}
                  answers={[
                    { id: 'internal', words: p.share.internal },
                    { id: 'external_safe', words: p.share.external_safe },
                  ]}
                  chosen={draft.sharing}
                  onAnswer={(id) => set({ sharing: id as Sharing })}
                />
                {stands.under('sharing')}
              </View>
              {entry && entry.state === 'confirmed' ? (
                <>
                  <View>
                    <PickField label={p.status} groups={[(ENTRY_STATUSES_3B[kind] as readonly string[]).map((s) => ({ id: s, words: statusWord({ m, locale }, kind, s) }))]} chosen={status} onChoose={(to) => set({ status: to })} help={stands.help('status')} />
                    {stands.under('status', true)}
                  </View>
                  {closing ? (
                    <View>
                      <DayField label={p.closedOn} value={draft.closedOn} onChange={(v) => set({ closedOn: v })} error={tried && badClosed ? m.dates.rule.errors.anchorDate : null} help={stands.help('closedOn')} />
                      {stands.under('closedOn', true)}
                    </View>
                  ) : null}
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}

function Label({ children, help }: { children: string; help?: string | null }) {
  return (
    <View aria-hidden={!help} style={{ marginBottom: 8 }}>
      <Words as="note" weight="600">
        {children}
      </Words>
      {help ? (
        <Words as="note" tone="mute">
          {help}
        </Words>
      ) : null}
    </View>
  );
}

/** What earlier projects learned that fits what is being written, by the rules lessons are offered by, and what it cost them where that is on record. */
function Learned({ title, w }: { title: string; w: RiskPageWords }) {
  const { c, locale } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const words = title.trim();
  const found = useQuery(trpc.lessons.forRisk.queryOptions({ projectId: project?.id ?? '', title: words }, { enabled: !!project && words.length >= 3, placeholderData: (previous) => previous }));
  const lessons = words.length >= 3 ? (found.data ?? []) : [];
  if (!lessons.length) return null;
  return (
    <View role="list" style={{ gap: 8 }}>
      {lessons.map((l) => {
        const cost = l.costOrSaving;
        const sum = cost ? slipSum(locale, cost.amountMinor.toString(), currencyDigits(cost.currency), cost.currency) : null;
        return (
          <View key={l.lessonId} role="listitem" style={{ padding: 14, borderRadius: corners.choice, backgroundColor: c.quiet, alignItems: 'flex-start' }}>
            <Words weight="600">{w.lessonSaid(cost && sum ? { kind: cost.kind, sum } : null)}</Words>
            <Words as="note" tone="mute">
              {interpolate(w.panel.lesson.from, { project: own(locale, l.projectName) })}
            </Words>
            <Act small href={`/knowledge/lessons/${l.lessonId}`}>
              {own(locale, l.title)}
            </Act>
          </View>
        );
      })}
    </View>
  );
}

