import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { currencyDigits, ENTRY_STATUSES_3B, emptyFields, isIsoDate, RAID_KINDS, type RaidKind, type Sharing } from '@almodeer/domain';
import { formatDate, interpolate, slipSum, type RiskPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { calendarOf, lastDay } from '../../commitments/page/useSayWhen';
import { DayRuler, RatingPick, type Grade, type RatingSoFar } from '../../drawings';
import { Act, Answers, DayField, Field, Filter, Go, NotSaved, Panel, PickField, useLook, useTell, Words } from '../../kit';
import { own } from '../../knowledge/words';
import { parseDay } from '../../lib/dates';
import { httpStatus, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { useDraft } from '../../task/drafts';
import { useRefreshRegisters, type Entry } from '../data';
import { statusWord } from '../words';
import { ownersOf, peopleOf, workOf } from './pick';
import type { EntryChanges, LogPage } from './useLog';
import { WhoPick } from './WhoPick';

/** What is written about an entry of each kind, in the order it is asked. */
const TEXTS = { risk: ['response', 'earlySign', 'cause', 'effect'], issue: ['action', 'impact'], assumption: ['restsOn'], dependency: ['needed'] } as const satisfies Record<RaidKind, readonly string[]>;
type TextId = (typeof TEXTS)[RaidKind][number];
/** The field of a kind that holds the day it bites on; a risk and an issue are looked at again on theirs. */
const DAY = { risk: null, issue: null, assumption: 'confirmBy', dependency: 'neededBy' } as const;
/** How a kind is tied to the work it is about. */
export const RELATION = { risk: 'threatens', issue: 'affects', assumption: 'depends_on', dependency: 'depends_on' } as const satisfies Record<RaidKind, string>;

const EVERY_DAY = { isWorkday: () => true };
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** What a panel starts from: a new entry of a kind, perhaps about a task, or one to correct. */
export type EntryAsked = { kind: RaidKind; entry?: undefined; taskId?: string | null } | { entry: Entry; kind?: undefined; taskId?: undefined };

/**
 * Adding an entry, and correcting one. One line is enough to add it; how bad it is, who watches it and what it threatens
 * come after, and the rest is folded. What was typed stays when a save fails.
 */
export function EntryPanel({ asked, onClose, onAdded, ...rest }: { asked: EntryAsked | null; page: LogPage; w: RiskPageWords; changes: EntryChanges; onClose: () => void; onAdded: (added: { id: string; version: number; kind: RaidKind; number: number | null }) => void }) {
  return asked ? <Asking key={asked.entry?.id ?? 'new'} asked={asked} onClose={onClose} onAdded={onAdded} {...rest} /> : null;
}

function Asking({ asked, page, w, changes, onClose, onAdded }: { asked: EntryAsked; page: LogPage; w: RiskPageWords; changes: EntryChanges; onClose: () => void; onAdded: Parameters<typeof EntryPanel>[0]['onAdded'] }) {
  const { m, locale } = useLook();
  const p = w.panel;
  const tell = useTell();
  const client = useTRPCClient();
  const refresh = useRefreshRegisters();
  const { project } = useSession();
  const { today } = page.log;
  const entry = asked.entry ?? null;
  const [kind, setKind] = useState<RaidKind>(entry ? (entry.kind as RaidKind) : asked.kind!);
  const start = (entry?.fields ?? {}) as Record<string, unknown>;
  const [draft, setDraft] = useDraft('entry:new');
  const [title, setTitle] = useState(entry?.title ?? draft);
  const [about, setAbout] = useState(entry?.description ?? '');
  const [texts, setTexts] = useState<Partial<Record<TextId, string>>>(() => Object.fromEntries(Object.values(TEXTS).flat().map((k) => [k, text(start[k])])));
  const grade = (v: unknown) => (typeof v === 'number' ? (v as Grade) : null);
  const [rating, setRating] = useState<RatingSoFar>({ likelihood: grade(start.likelihood), impact: grade(start.impact) });
  const [owner, setOwner] = useState<string | null>(entry?.owner?.id ?? null);
  const [checker, setChecker] = useState<string | null>(entry?.verifier?.id ?? null);
  const [direction, setDirection] = useState<'we_wait' | 'they_wait'>(start.direction === 'they_wait' ? 'they_wait' : 'we_wait');
  const [party, setParty] = useState<string | null>(text(start.onPartyId) || null);
  const [day, setDay] = useState<string | null>(entry ? (DAY[kind] ? text(start[DAY[kind]!]) || null : entry.reviewOn) : null);
  const [sharing, setSharing] = useState<Sharing>(entry?.sharing ?? 'internal');
  const [status, setStatus] = useState(entry?.status ?? '');
  const [closedOn, setClosedOn] = useState(entry?.closedOn ? formatDate(locale, entry.closedOn, 'long') : '');
  const ties = entry ? page.log.links.filter((l) => l.from.id === entry.id && l.to.type === 'plan_task') : [];
  const [task, setTask] = useState<string | null>(ties[0]?.to.id ?? asked.taskId ?? null);
  const [more, setMore] = useState(!!entry);
  const [tried, setTried] = useState(false);

  const closing = !!entry && status !== ENTRY_STATUSES_3B[kind][0];
  const closedDay = closedOn.trim() ? parseDay(closedOn) : null;
  const badClosed = closing && !!closedOn.trim() && !closedDay;

  const fields = (): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...emptyFields(kind), ...start };
    for (const k of TEXTS[kind]) out[k] = texts[k]?.trim() || null;
    const on = DAY[kind];
    if (on) out[on] = day && isIsoDate(day) ? day : null;
    // A rating kept on three levels stays until both sides are rated on five.
    if (kind === 'risk' && (rating.likelihood || rating.impact || !entry)) Object.assign(out, { likelihood: rating.likelihood, impact: rating.impact });
    if (kind === 'dependency') Object.assign(out, { direction, onPartyId: party });
    if (kind === 'assumption') out.whoCanConfirm = checker;
    return out;
  };
  const input = () => ({ title: title.trim(), description: about.trim() || null, ownerPersonId: owner, reviewOn: DAY[kind] ? (entry?.reviewOn ?? null) : day, sharing });

  /** What it is tied to in the Schedule, one of them; an entry tied to several keeps them all. */
  const tie = async (id: string) => {
    if (ties.length > 1 || (ties[0]?.to.id ?? null) === task || !project) return;
    if (ties[0]) await client.registers.unlink.mutate({ linkId: ties[0].id });
    if (task) await client.registers.link.mutate({ projectId: project.id, from: { type: 'register_entry', id }, to: { type: 'plan_task', id: task }, relation: RELATION[kind] });
  };
  const save = useMutation({
    meta: { saysWhy: true },
    mutationFn: async () => {
      if (entry) {
        await changes.correct.mutateAsync({ of: entry, entry: input(), fields: fields(), status, closedOn: closing ? (closedDay ?? entry.closedOn ?? today) : null });
        await tie(entry.id);
        await refresh();
        return null;
      }
      const row = await client.registers.create.mutate({ projectId: project!.id, kind, entry: { ...input(), namedPersonIds: [] }, fields: fields(), tags: [] });
      // The entry is kept whether or not what it is tied to is: a second press would add it twice.
      await tie(row.id).catch(() => undefined);
      await refresh();
      return row;
    },
    onSuccess: (row) => {
      if (row) {
        setDraft('');
        onAdded({ ...row, kind });
      } else tell(p.saved);
      onClose();
    },
  });
  const type = (words: string) => {
    setTitle(words);
    if (!entry) setDraft(words);
  };
  const press = () => {
    setTried(true);
    if (title.trim() && !badClosed && project && !save.isPending) save.mutate();
  };

  const calendar = page.plan?.calendar;
  const ruler = (
    <View>
      <Label>{p.by[kind]}</Label>
      <DayRuler
        today={today}
        value={day && day > today ? day : null}
        onChange={setDay}
        {...(day ? { onClear: () => setDay(null) } : null)}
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
    </View>
  );
  const people = kind === 'assumption' ? peopleOf(page.parties) : ownersOf(page.parties);
  const lines = (label: string, id: TextId) => <Field key={id} kind="lines" label={label} value={texts[id] ?? ''} onChange={(v) => setTexts((x) => ({ ...x, [id]: v }))} />;
  const LABELS: Record<TextId, string> = { response: p.response, earlySign: p.sign, cause: p.cause, effect: p.effect, impact: p.issueImpact, action: p.action, restsOn: p.restsOn, needed: p.needed };
  const refused = httpStatus(save.error) === 409 ? p.changed : httpStatus(save.error) === 400 ? m.contractErrors.invalid : undefined;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={entry ? p.correct[kind] : p.title[kind]}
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
          {entry ? null : <Filter label={p.kind} kinds={RAID_KINDS.map((id) => ({ id, words: m.registerPages.kinds[id] }))} chosen={kind} onChoose={setKind} />}
          <Field key={kind} kind="lines" label={p.first[kind]} value={title} onChange={type} focused={!entry} error={tried && !title.trim() ? p.firstMissing : null} />
          {kind === 'risk' && !entry ? <Learned title={title} w={w} /> : null}
        </View>
        {kind === 'risk' ? (
          <View>
            <Label help={p.badHelp}>{p.bad}</Label>
            <RatingPick value={rating} onChange={setRating} />
          </View>
        ) : null}
        {kind === 'dependency' ? (
          <View style={{ gap: 16 }}>
            <Answers
              label={p.waits.label}
              answers={[
                { id: 'we_wait', words: p.waits.we_wait },
                { id: 'they_wait', words: p.waits.they_wait },
              ]}
              chosen={direction}
              onAnswer={(id) => setDirection(id as typeof direction)}
            />
            <PickField label={p.party} groups={[page.parties.filter((x) => x.kind !== 'internal').map((x) => ({ id: x.id, words: x.name, record: true })), ...(party ? [[{ id: '', words: p.nobody }]] : [])]} chosen={party} onChoose={(id) => setParty(id || null)} none={p.nobody} />
          </View>
        ) : null}
        <View>
          <Label>{p.who[kind]}</Label>
          <WhoPick label={p.who[kind]} people={people} chosen={kind === 'assumption' ? checker : owner} onChoose={kind === 'assumption' ? setChecker : setOwner} others={p.others} />
        </View>
        {page.plan && ties.length < 2 ? (
          <PickField label={p.threatens[kind]} groups={[...(task ? [[{ id: '', words: p.nothing }]] : []), ...workOf(page.plan, task)]} chosen={task} onChoose={(id) => setTask(id || null)} none={p.nothing} />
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
              <Field kind="lines" label={p.description} value={about} onChange={setAbout} />
              {DAY[kind] ? null : ruler}
              {kind === 'assumption' ? (
                <View>
                  <Label>{w.whoOwns}</Label>
                  <WhoPick label={w.whoOwns} people={ownersOf(page.parties)} chosen={owner} onChoose={setOwner} others={p.others} />
                </View>
              ) : null}
              <View>
                <Label>{p.share.label}</Label>
                <Answers
                  label={p.share.label}
                  answers={[
                    { id: 'internal', words: p.share.internal },
                    { id: 'external_safe', words: p.share.external_safe },
                  ]}
                  chosen={sharing}
                  onAnswer={(id) => setSharing(id as Sharing)}
                />
              </View>
              {entry && entry.state === 'confirmed' ? (
                <>
                  <PickField label={p.status} groups={[(ENTRY_STATUSES_3B[kind] as readonly string[]).map((s) => ({ id: s, words: statusWord({ m, locale }, kind, s) }))]} chosen={status} onChoose={setStatus} />
                  {closing ? <DayField label={p.closedOn} value={closedOn} onChange={setClosedOn} error={tried && badClosed ? m.dates.rule.errors.anchorDate : null} /> : null}
                </>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Panel>
  );
}

function Label({ children, help }: { children: string; help?: string }) {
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

