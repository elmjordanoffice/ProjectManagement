/**
 * The stand-up of a running sprint, and of work in flow: how sure each person is of what they hold, in four words, each
 * saved as it is pressed. It counts how many have answered and never says who hasn't. Somebody with an account gives their
 * own word; for one without, whoever runs the stand-up presses what they said, and it reads as told by them.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Confidence } from '@almodeer/domain';
import { Face, Stone } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Act, Acts, Answers, Field, Go, Loading, NotLoaded, NotSaved, Panel, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { ritualsErrorText, useRefreshRituals, type StandupCardView, type StandupSummaryView, type StandupTeamView } from '../rituals/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { LEVEL } from '../tasks/pieces';
import { STONE_OF } from '../task/Voices';
import { initialsOf } from '../ui';
import { Bricks } from './Bricks';
import { useRefreshSprints } from './data';
import { AcceptBox } from './pieces';
import type { Work } from './useWork';

type Said = Confidence | 'stuck';
const WORDS = ['sure', 'likely', 'at_risk', 'stuck'] as const;
/** What a person's line for the day and what holds an item up can hold. */
const LINE = 280;
const WHY = 500;

interface Stuck {
  taskId: string;
  line: string;
}
/** What was said today as a whole: the line for the day, and what is stuck and why. */
interface Today {
  todayLine: string | null;
  stuck: readonly Stuck[];
}
const NOTHING: Today = { todayLine: null, stuck: [] };

interface Who {
  id: string;
  name: string;
  me: boolean;
}

export function StandupView({ page, sprintId }: { page: Work; /** Null in flow, whose stand-up belongs to no sprint. */ sprintId: string | null }) {
  const { w, flow, projectId, phone } = page;
  const trpc = useTRPC();
  const summary = useQuery(trpc.standup.summary.queryOptions({ projectId }, { enabled: !!projectId, retry: false }));
  const mine = useQuery(trpc.standup.mine.queryOptions({ projectId }, { enabled: !!projectId }));
  const records = summary.data?.canRecord ?? false;
  const team = useQuery(trpc.standup.team.queryOptions({ projectId }, { enabled: !!projectId && records }));
  const [writing, setWriting] = useState<StandupTeamView['people'][number] | null>(null);
  if (summary.isError) return <NotLoaded error={summary.error} onRetry={() => void summary.refetch()} />;
  if (!summary.data || mine.isPending || (records && team.isPending)) return <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: phone ? 3 : 4 }]} />;
  const s = summary.data;
  const opens = s.summary.case !== 'not_running' && s.summary.asked > 0;
  const others = (team.data?.people ?? []).filter((p) => p.id !== mine.data?.personId);
  const told = (id: string): Today => s.answers.find((a) => a.personId === id && a.asTold !== null) ?? NOTHING;
  return (
    <View style={{ gap: phone ? 30 : 34, paddingTop: 8, maxWidth: 1080 }}>
      <View aria-live="polite">
        <Words weight="600" heading={2} balance={false}>
          {opens ? w.heard(s.summary) : s.summary.case === 'not_running' ? (flow ? w.standup.notRunningFlow : w.standup.notRunning) : w.standup.nobody}
        </Words>
        {s.summary.stuck > 0 ? (
          <Words as="note" tone="riskInk" weight="600">
            {w.count(w.standup.stuck, s.summary.stuck)}
          </Words>
        ) : null}
      </View>
      {mine.data ? <Mine page={page} view={mine.data} /> : null}
      {others.length ? (
        <Part title={w.standup.others} note={w.standup.othersNote}>
          {others.flatMap((person) => {
            const items = person.items.filter((i) => !i.done);
            const first = person === others[0];
            const write = (
              <Act small landing={`write:${person.id}`} onPress={() => setWriting(person)}>
                {w.first(w.standup.record, person.name)}
              </Act>
            );
            if (!items.length) return [<Rested key={person.id} page={page} name={person.name} first={first} end={write} />];
            return items.map((item, i) => (
              <SayRow
                key={`${person.id}:${item.id}`}
                page={page}
                who={{ id: person.id, name: person.name, me: false }}
                item={item}
                today={told(person.id)}
                sprintId={sprintId}
                first={first && i === 0}
                asks={!person.hasAccount}
                end={i === 0 ? write : null}
              />
            ));
          })}
        </Part>
      ) : null}
      {s.answers.length ? <Given page={page} answers={s.answers} canIssue={records} /> : null}
      <AcceptBox page={page} />
      {writing ? <WritePanel page={page} person={writing} today={told(writing.id)} sprintId={sprintId} onClose={() => setWriting(null)} /> : null}
    </View>
  );
}

/** Somebody whose items here are all done: their line for the day can still be written down. */
function Rested({ page, name, first, end }: { page: Work; name: string; first: boolean; end: ReactNode }) {
  const { w, voices } = page;
  const { c, layout, scale } = useLook();
  const wide = layout === 'desktop' && scale < 1.5;
  return (
    <View role="listitem" aria-label={name} style={[{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 16 }, wide ? { flexDirection: 'row', alignItems: 'center', gap: 28 } : { gap: 12 }]}>
      <View style={[LEVEL, { flexDirection: 'row', alignItems: 'center', gap: 12 }, wide ? { flex: 1, minWidth: 0 } : null]}>
        <Face initials={initialsOf(name)} side={voices.side(name)} size="small" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Words weight="600">{w.own(name)}</Words>
          <Words as="note" tone="mute">
            {w.standup.allDone}
          </Words>
        </View>
      </View>
      <View style={[{ alignItems: 'flex-start' }, wide ? { width: 540 } : null]}>{end}</View>
    </View>
  );
}

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View>
      <Words as="name" heading={2}>
        {title}
      </Words>
      {note ? (
        <Words as="note" tone="mute" style={{ marginTop: 2 }}>
          {note}
        </Words>
      ) : null}
      <View role="list" aria-label={title} style={{ marginTop: 6 }}>
        {children}
      </View>
    </View>
  );
}

/** How a day's answer is saved: the whole of it, with what changed in it. */
function useToday(page: Work, sprintId: string | null) {
  const client = useTRPCClient();
  const refresh = useRefreshRituals();
  const sprints = useRefreshSprints();
  const { m } = useLook();
  const save = useMutation({
    mutationFn: ({ who, today }: { who: Who; today: Today; then?: (r: { teamLead: string | null }) => void }) =>
      client.standup.answer.mutate({ projectId: page.projectId, sprintId, personId: who.me ? null : who.id, todayLine: today.todayLine?.trim() || null, stuck: today.stuck.flatMap((x) => (x.line.trim() ? [{ taskId: x.taskId, line: x.line.trim() }] : [])) }),
    meta: { saysWhy: true },
    onSuccess: async (r, { then }) => {
      await Promise.all([refresh(), sprints()]);
      then?.(r);
    },
  });
  return { save, why: save.error ? ritualsErrorText(m, save.error) : null };
}

/** The reader's own items, and their line for the day. */
function Mine({ page, view }: { page: Work; view: StandupCardView }) {
  const { w, say } = page;
  const sprintId = view.sprint?.id ?? null;
  const me: Who = { id: view.personId, name: page.voices.nameOf(view.personId) ?? '', me: true };
  const today: Today = view.answer ?? NOTHING;
  const [line, setLine] = useState(today.todayLine ?? '');
  const { save, why } = useToday(page, sprintId);
  const open = view.items.filter((i) => !i.done);
  const changed = line.trim() !== (today.todayLine ?? '');
  return (
    <View style={{ gap: 14 }}>
      {open.length ? (
        <Part title={w.standup.yours}>
          {open.map((item, i) => (
            <SayRow key={item.id} page={page} who={me} item={item} today={today} sprintId={sprintId} first={i === 0} asks lead={view.teamLead} />
          ))}
        </Part>
      ) : (
        <View>
          <Words as="name" heading={2}>
            {w.standup.yours}
          </Words>
          <Words tone="mute">{w.standup.yoursDone}</Words>
        </View>
      )}
      <View style={{ maxWidth: 540, gap: 10 }}>
        <Field label={w.standup.today} value={line} onChange={(v) => setLine(v.slice(0, LINE))} onSubmit={() => changed && save.mutate({ who: me, today: { ...today, todayLine: line }, then: () => say.success(w.standup.savedToday) })} />
        {changed || save.isPending ? (
          <Acts>
            <Second waiting={save.isPending} onPress={() => save.mutate({ who: me, today: { ...today, todayLine: line }, then: () => say.success(w.standup.savedToday) })}>
              {w.standup.save}
            </Second>
          </Acts>
        ) : null}
        {why ? <NotSaved why={why} /> : null}
      </View>
    </View>
  );
}

interface SayRowProps {
  page: Work;
  who: Who;
  item: { id: string; name: string; confidence: Confidence | null };
  today: Today;
  sprintId: string | null;
  first: boolean;
  /** The four words are pressed here. Of somebody with an account they are theirs to say. */
  asks: boolean;
  /** Whom the reader's own trouble reaches. */
  lead?: string | null;
  end?: ReactNode;
}

function SayRow({ page, who, item, today, sprintId, first, asks, lead = null, end }: SayRowProps) {
  const { w, items, columns, voices, projectId, say } = page;
  const { c, layout, scale, m } = useLook();
  const client = useTRPCClient();
  const refresh = useRefreshRituals();
  const sprints = useRefreshSprints();
  const { open: openTask } = useTaskSheet();
  const on = items.find((i) => i.id === item.id);
  const column = columns.find((x) => x.id === on?.columnId);
  const kept = today.stuck.find((x) => x.taskId === item.id) ?? null;
  const last = voices.of(item.id, who.id);
  const now = last?.checkedOn === page.today ? last.confidence : null;
  /** What was pressed and isn't on the server's own answer yet, or waits for its words. */
  const [pressed, setPressed] = useState<Said | null>(null);
  const [given, setGiven] = useState<string | null>(null);
  const [help, setHelp] = useState('');
  const { save, why } = useToday(page, sprintId);
  const settle = async () => {
    await Promise.all([refresh(), sprints()]);
  };
  const level = useMutation({
    mutationFn: ({ confidence, note }: { confidence: Confidence; note: string | null }) => client.commitments.checkIn.mutate({ projectId, taskId: item.id, personId: who.id, confidence, note }),
    meta: { saysWhy: true },
    onSuccess: async ({ checkinId }) => {
      setGiven(checkinId);
      await settle();
    },
    onError: () => setPressed(null),
  });
  const back = useMutation({
    mutationFn: async () => {
      if (kept) return client.standup.answer.mutate({ projectId, sprintId, personId: who.me ? null : who.id, todayLine: today.todayLine, stuck: today.stuck.filter((x) => x.taskId !== item.id) });
      return client.commitments.takeBack.mutate({ projectId, checkinId: given! });
    },
    meta: { saysWhy: true },
    onSuccess: async () => {
      setPressed(null);
      setGiven(null);
      setHelp('');
      await settle();
    },
  });
  const chosen: Said | null = pressed ?? (kept ? 'stuck' : now);
  const note = last?.checkedOn === page.today ? last.note : null;
  // Being stuck is said with what holds it up; a risk is saved as it is pressed, and what would help can follow.
  const asksHelp = chosen === 'stuck' ? !kept : (chosen === 'at_risk' || chosen === 'will_miss') && !note && !level.isPending;
  const press = (id: (typeof WORDS)[number]) => {
    back.reset();
    save.reset();
    if (id === 'stuck') return setPressed('stuck');
    setPressed(id);
    // Said to be moving again, it is no longer stuck.
    if (kept) save.mutate({ who, today: { ...today, stuck: today.stuck.filter((x) => x.taskId !== item.id) } });
    level.mutate({ confidence: id, note: null });
  };
  const send = () => {
    const words = help.trim();
    if (!words) return;
    if (chosen === 'stuck')
      return save.mutate({
        who,
        today: { ...today, stuck: [...today.stuck.filter((x) => x.taskId !== item.id), { taskId: item.id, line: words }] },
        then: ({ teamLead }) => {
          setPressed(null);
          setHelp('');
          const to = teamLead ?? lead;
          if (who.me && to) say.success(w.person(w.standup.thanks, to, { lead: w.own(to) }));
        },
      });
    level.mutate({ confidence: chosen as Confidence, note: words }, { onSuccess: () => setHelp('') });
  };
  const wide = layout === 'desktop' && scale < 1.5;
  const told = who.me ? w.standup.yoursToday : w.first(w.standup.told, who.name);
  const line = kept ? kept.line : note;
  const error = level.error ?? back.error;
  return (
    <View role="listitem" aria-label={item.name} style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 16, gap: 12 }}>
      <View style={wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 28 } : { gap: 12 }}>
        <View style={[LEVEL, { flexDirection: 'row', alignItems: 'center', gap: 12 }, wide ? { flex: 1, minWidth: 0, minHeight: 48 } : null]}>
          <Face initials={initialsOf(who.name)} side={who.me ? 'you' : voices.side(who.name)} size="small" />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Words weight="600" record="whole" tight heading={3}>
              {item.name}
            </Words>
            <Words as="note" tone="mute">
              {[who.me ? null : w.own(who.name), column ? w.column(column) : null].filter(Boolean).join(' · ')}
            </Words>
          </View>
          {on && layout !== 'phone' ? <Bricks points={on.estimate} done={false} room={120} /> : null}
        </View>
        <View style={wide ? { width: 540 } : null}>
          {asks ? (
            <View style={{ gap: 4 }}>
              <Answers snug={layout !== 'phone'} label={w.named(w.standup.sure, item.name)} answers={WORDS.map((id) => ({ id, words: w.standup.levels[id] }))} chosen={chosen === 'will_miss' ? 'at_risk' : chosen} onAnswer={press} />
              {!chosen && item.confidence ? (
                <Words as="small" tone="mute">
                  {w.fill(w.standup.lastSaid, { level: item.confidence === 'will_miss' ? w.standup.miss : w.standup.levels[item.confidence] })}
                </Words>
              ) : null}
            </View>
          ) : item.confidence || kept ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
              <Stone state={kept ? 'risk' : STONE_OF[item.confidence!]} />
              <Words as="note">{kept ? w.standup.levels.stuck : item.confidence === 'will_miss' ? w.standup.miss : w.standup.levels[item.confidence!]}</Words>
            </View>
          ) : null}
          {error || why ? (
            <View style={{ marginTop: 8 }}>
              <NotSaved {...(why ? { why } : { why: ritualsErrorText(m, error) })} />
            </View>
          ) : null}
          {asks && asksHelp ? (
            <View style={{ marginTop: 10, gap: 8 }}>
              <Field label={w.standup.help} value={help} onChange={(v) => setHelp(v.slice(0, WHY))} onSubmit={send} />
              <Acts>
                {help.trim() || chosen === 'stuck' ? (
                  <Go waiting={save.isPending || (level.isPending && !!help)} notYet={help.trim() ? null : w.standup.sayWhy} onPress={send}>
                    {w.standup.save}
                  </Go>
                ) : null}
                {chosen === 'at_risk' ? (
                  <Act
                    small
                    onPress={() => {
                      setPressed('will_miss');
                      level.mutate({ confidence: 'will_miss', note: null });
                    }}
                  >
                    {w.standup.miss}
                  </Act>
                ) : null}
                {chosen === 'stuck' ? (
                  <Act small onPress={() => setPressed(null)}>
                    {w.schedule.undo}
                  </Act>
                ) : null}
              </Acts>
            </View>
          ) : null}
          {chosen === 'will_miss' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
              <Words as="note" tone="lateInk" weight="600" style={{ flexShrink: 1 }}>
                {w.standup.missed}
              </Words>
              <Act small onPress={() => openTask(item.id)}>
                {w.item.openTask}
              </Act>
            </View>
          ) : null}
          {chosen && !(chosen === 'stuck' && !kept) && !level.isPending ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
              <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
                {line ? (
                  <Words as="note" tone="ink" record="whole">
                    {`“${line}”`}
                  </Words>
                ) : null}
                {line ? ' · ' : ''}
                {told}
              </Words>
              {given || kept ? (
                <Act small waiting={back.isPending} leaves onPress={() => back.mutate()}>
                  {w.schedule.undo}
                </Act>
              ) : null}
            </View>
          ) : null}
          {end}
        </View>
      </View>
    </View>
  );
}

/** What is stuck and the line for the day, for somebody who told whoever runs the stand-up. */
function WritePanel({ page, person, today, sprintId, onClose }: { page: Work; person: StandupTeamView['people'][number]; today: Today; sprintId: string | null; onClose: () => void }) {
  const { w, say } = page;
  const [line, setLine] = useState(today.todayLine ?? '');
  const [stuck, setStuck] = useState<Record<string, string>>(() => Object.fromEntries(today.stuck.map((x) => [x.taskId, x.line])));
  const { save, why } = useToday(page, sprintId);
  const open = person.items.filter((i) => !i.done);
  const send = () =>
    save.mutate({
      who: { id: person.id, name: person.name, me: false },
      today: { todayLine: line, stuck: Object.entries(stuck).map(([taskId, text]) => ({ taskId, line: text })) },
      then: () => {
        say.success(w.person(w.standup.recorded, person.name));
        onClose();
      },
    });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.first(w.standup.record, person.name)}
      sub={
        <Words as="note" tone="mute">
          {w.standup.othersNote}
        </Words>
      }
      fills
      foot={
        <Go wide waiting={save.isPending} onPress={send}>
          {w.first(w.standup.recordSave, person.name)}
        </Go>
      }
    >
      <View style={{ gap: 18 }}>
        <Field label={w.standup.today} value={line} onChange={(v) => setLine(v.slice(0, LINE))} focused />
        {open.length ? (
          <View style={{ gap: 14 }}>
            <Words as="name" heading={3}>
              {w.standup.stuckOn}
            </Words>
            {open.map((item) => (
              <Field key={item.id} label={item.name} help={w.standup.help} value={stuck[item.id] ?? ''} onChange={(v) => setStuck({ ...stuck, [item.id]: v.slice(0, WHY) })} />
            ))}
          </View>
        ) : null}
        {person.hasAccount && open.length ? (
          <Words as="note" tone="mute">
            {w.standup.theirs}
          </Words>
        ) : null}
        {why ? <NotSaved why={why} /> : null}
      </View>
    </Panel>
  );
}

/** What was answered today, what is stuck first. Only those who answered are here. */
function Given({ page, answers, canIssue }: { page: Work; answers: StandupSummaryView['answers']; canIssue: boolean }) {
  const { w, voices } = page;
  const { c } = useLook();
  const [issue, setIssue] = useState<{ answerId: string; taskId: string; name: string } | null>(null);
  return (
    <Part title={w.standup.answers}>
      {answers.map((a, i) => (
        <View key={a.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: 14, flexDirection: 'row', gap: 12 }}>
          <Face initials={initialsOf(a.name)} side={voices.side(a.name)} size="small" />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
              <Words weight="600">{w.own(a.name)}</Words>
              <Words as="note" tone="mute">
                {[w.time(a.at), a.asTold ? w.person(w.standup.toldTo, a.asTold) : null].filter(Boolean).join(' · ')}
              </Words>
            </View>
            {a.stuck.map((x) => (
              <View key={x.taskId} style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Stone state="risk" />
                  <Words as="note" weight="600" style={{ flexShrink: 1 }}>
                    {`${w.standup.levels.stuck}: ${w.own(x.item)}`}
                  </Words>
                </View>
                <Words as="note" record="whole" weight="400">
                  {x.line}
                </Words>
                {canIssue ? (
                  <Act small landing={`issue:${x.taskId}`} onPress={() => setIssue({ answerId: a.id, taskId: x.taskId, name: x.item })}>
                    {w.standup.issue}
                  </Act>
                ) : null}
              </View>
            ))}
            {a.items
              .filter((item) => !item.done && item.confidence)
              .map((item) => (
                <Words key={item.id} as="note" tone="mute">
                  {`${w.own(item.name)}: ${item.confidence === 'will_miss' ? w.standup.miss : w.standup.levels[item.confidence!]}`}
                </Words>
              ))}
            {a.todayLine ? <Words as="note">{w.fill(w.standup.line, { line: w.own(a.todayLine) })}</Words> : null}
          </View>
        </View>
      ))}
      {issue ? <IssuePanel page={page} at={issue} onClose={() => setIssue(null)} /> : null}
    </Part>
  );
}

/** What is stuck becomes an issue with a title of the reader's own. The person's words stay in the stand-up. */
function IssuePanel({ page, at, onClose }: { page: Work; at: { answerId: string; taskId: string; name: string }; onClose: () => void }) {
  const { w, say, projectId } = page;
  const { m } = useLook();
  const client = useTRPCClient();
  const refresh = useRefreshRituals();
  const [title, setTitle] = useState(w.fill(w.standup.issueName, { name: at.name }));
  const make = useMutation({
    mutationFn: () => client.standup.stuckToIssue.mutate({ projectId, answerId: at.answerId, taskId: at.taskId, title: title.trim() }),
    meta: { saysWhy: true },
    onSuccess: async ({ confirmed }) => {
      await refresh();
      say.success(confirmed ? w.standup.issueMade : w.standup.issueDraft);
      onClose();
    },
  });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.standup.issue}
      fills
      foot={
        <Go wide waiting={make.isPending} notYet={title.trim() ? null : w.standup.issueTitle} onPress={() => make.mutate()}>
          {w.standup.issue}
        </Go>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={w.standup.issueTitle} kind="lines" value={title} onChange={(v) => setTitle(v.slice(0, 300))} focused />
        {make.error ? <NotSaved why={ritualsErrorText(m, make.error)} /> : null}
      </View>
    </Panel>
  );
}
