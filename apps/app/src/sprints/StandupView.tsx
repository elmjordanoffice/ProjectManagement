/**
 * The stand-up of a running sprint, and of work in flow: how sure each person is of what they hold, in four words, each
 * saved as it is pressed. It counts how many have answered and never says who hasn't. Somebody with an account gives their
 * own word; for one without, whoever runs the stand-up presses what they said, and it reads as told by them.
 */
import { useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { Confidence } from '@almodeer/domain';
import { inMarks } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Face, Stone } from '../drawings/marks';
import { useLook } from '../kit/look';
import { usePage } from '../kit/Page';
import { Act, Acts, Answers, Field, Go, Loading, NotLoaded, NotSaved, Panel, Second } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Words, type TextNode } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { lineSent, NOTHING_SAID, rowSent, rowWaits, saidMeanwhile, saysNothing, typing, whyOf, withTyped, type SaidToday, type Typed } from '../rituals/answer';
import { ritualsErrorText, useProjectId, useRefreshRituals, type StandupCardView, type StandupSummaryView, type StandupTeamView } from '../rituals/data';
import { useDay, type Said } from '../rituals/useDay';
import { registerHref } from '../registers/registerHref';
import { useSaid } from '../plan/said';
import { useTaskSheet } from '../plan/TaskSheet';
import { useShut } from '../state/goOn';
import { useSession } from '../state/session';
import { LEVEL } from '../tasks/pieces';
import { STONE_OF } from '../task/Voices';
import { initialsOf } from '../ui';
import { Bricks } from './Bricks';
import { useRefreshSprints } from './data';
import { AcceptBox } from './pieces';
import { useSprintWords, useVoices, type Work } from './useWork';

/** What somebody's answer is given in: a sprint's own page, a flow's, or a panel over Today, which knows no board. */
type Place = Pick<Work, 'w' | 'voices' | 'say' | 'projectId' | 'today' | 'items' | 'columns'>;
const WORDS = ['sure', 'likely', 'at_risk', 'stuck'] as const;
/** What a person's line for the day and what holds an item up can hold. */
const LINE = 280;
const WHY = 500;

/** What was said today as a whole, and whom they told, when somebody wrote it down for them. */
interface Today extends SaidToday {
  asTold?: string | null;
}

interface Who {
  id: string;
  name: string;
  me: boolean;
}

type Person = StandupTeamView['people'][number];

export function StandupView({ page, sprintId }: { page: Work; /** Null in flow, whose stand-up belongs to no sprint. */ sprintId: string | null }) {
  const { w, flow, projectId, phone } = page;
  const trpc = useTRPC();
  const summary = useQuery(trpc.standup.summary.queryOptions({ projectId }, { enabled: !!projectId, retry: false }));
  const mine = useQuery(trpc.standup.mine.queryOptions({ projectId }, { enabled: !!projectId }));
  const records = summary.data?.canRecord ?? false;
  const team = useQuery(trpc.standup.team.queryOptions({ projectId }, { enabled: !!projectId && records }));
  const [writing, setWriting] = useState<Person | null>(null);
  const shut = useShut(writing, setWriting);
  if (summary.isError) return <NotLoaded error={summary.error} onRetry={() => void summary.refetch()} />;
  if (!summary.data || mine.isPending || (records && team.isPending)) return <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: phone ? 3 : 4 }]} />;
  const s = summary.data;
  const opens = s.summary.case !== 'not_running' && s.summary.asked > 0;
  // Whoever still has something here is asked about first; for the others only a line for the day can be written down.
  const rests = (p: Person) => p.items.every((i) => i.done);
  const others = (team.data?.people ?? []).filter((p) => p.id !== mine.data?.personId).sort((a, b) => Number(rests(a)) - Number(rests(b)));
  /** What was said today, by them or for them: the count over the page and a person's row read the same answer. */
  const answerOf = (id: string) => s.answers.find((a) => a.personId === id);
  const told = (id: string): Today => {
    const answer = answerOf(id);
    return answer && answer.asTold !== null ? answer : NOTHING_SAID;
  };
  return (
    <View style={{ gap: phone ? 30 : 34, paddingTop: 8, maxWidth: 1104 }}>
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
      {mine.isError ? <NotLoaded error={mine.error} onRetry={() => void mine.refetch()} /> : mine.data ? <Mine page={page} view={mine.data} /> : null}
      {s.answers.length ? <Given page={page} answers={s.answers} canIssue={records} /> : null}
      {records && team.isError ? (
        <Part title={w.standup.others}>
          <NotLoaded error={team.error} onRetry={() => void team.refetch()} />
        </Part>
      ) : others.length ? (
        <Part title={w.standup.others} note={w.standup.othersNote}>
          {others.map((person, i) => (
            <PersonRow key={person.id} page={page} person={person} answer={answerOf(person.id) ?? null} first={!i} onWrite={() => setWriting(person)} />
          ))}
        </Part>
      ) : null}
      <AcceptBox page={page} />
      {writing ? <WritePanel key={writing.id} page={page} person={writing} today={told(writing.id)} sprintId={sprintId} onClose={shut} /> : null}
    </View>
  );
}

/** Somebody else at the stand-up: what stands today of each item they hold, and the one way to write down what they said. */
function PersonRow({ page, person, answer, first, onWrite }: { page: Work; person: Person; answer: StandupSummaryView['answers'][number] | null; first: boolean; onWrite: () => void }) {
  const { w, voices } = page;
  const { c, layout, scale } = useLook();
  const wide = layout !== 'phone' && scale < 1.5;
  const open = person.items.filter((i) => !i.done);
  return (
    <View role="listitem" aria-label={person.name} style={[{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 16 }, wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 28 } : { gap: 10 }]}>
      <View style={[{ flexDirection: 'row', gap: 12 }, wide ? { flex: 1, minWidth: 0 } : null]}>
        <Face initials={initialsOf(person.name)} side={voices.side(person.name)} size="small" />
        <View style={{ flex: 1, minWidth: 0, gap: 6, paddingTop: 4 }}>
          <Words weight="600">{w.own(person.name)}</Words>
          {open.length ? (
            open.map((item) => <Stands key={item.id} page={page} person={person} item={item} answer={answer} />)
          ) : (
            <Words as="note" tone="mute">
              {w.standup.allDone}
            </Words>
          )}
        </View>
      </View>
      <View style={wide ? null : { alignItems: 'flex-start', paddingStart: 44 }}>
        <Act small landing={`write:${person.id}`} onPress={onWrite}>
          {w.first(w.standup.record, person.name)}
        </Act>
      </View>
    </View>
  );
}

/** One of their items as it stands today: that it is stuck, or how sure they are. Where they said one themselves and somebody was told the other, both. */
function Stands({ page, person, item, answer }: { page: Work; person: Person; item: Person['items'][number]; answer: StandupSummaryView['answers'][number] | null }) {
  const { w, voices, today } = page;
  const stuck = answer && whyOf(answer, item.id) !== null;
  const last = voices.of(item.id, person.id);
  const now = last?.checkedOn === today ? last.confidence : null;
  const by = (told: string | null) => (told ? w.person(w.standup.toldTo, told) : w.first(w.standup.themselves, person.name));
  const word = (level: Confidence) => (level === 'will_miss' ? w.standup.miss : w.standup.levels[level]);
  const both = !!stuck && !!now && !answer.asTold !== !last?.recordedBy;
  const said = [
    ...(stuck ? [{ state: 'risk' as const, words: w.standup.levels.stuck, by: both ? by(answer.asTold) : null }] : []),
    ...(now && (both || !stuck) ? [{ state: STONE_OF[now], words: word(now), by: both ? by(last!.recordedBy) : null }] : []),
  ];
  return (
    <View style={{ gap: 2 }}>
      <Words as="note" record="whole">
        {item.name}
      </Words>
      {said.map((one) => (
        <View key={one.words} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Stone state={one.state} />
          <Words as="note" weight="600" style={{ flexShrink: 1 }}>
            {one.words}
            {one.by ? (
              <Words as="note" tone="mute" weight="400">
                {` · ${one.by}`}
              </Words>
            ) : null}
          </Words>
        </View>
      ))}
      {!said.length && item.confidence ? (
        <Words as="note" tone="mute">
          {w.fill(w.standup.lastSaid, { level: word(item.confidence) })}
        </Words>
      ) : null}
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

/** What somebody else wrote in a field meanwhile, under what is being typed there: that is saved over it, or left. */
function Meanwhile({ page, words, by }: { page: Pick<Work, 'w'>; words: string | null; by: string | null }) {
  const { w } = page;
  if (!words) return null;
  return (
    <Words as="note" tone="mute">
      <Words as="note" tone="ink" record="whole">
        {inMarks(words)}
      </Words>
      {` · ${by ? w.person(w.standup.toldTo, by) : w.standup.yoursToday}`}
    </Words>
  );
}

const saved = ({ version, todayLine, stuck }: SaidToday) => ({ version, todayLine, stuck: [...stuck] });

/**
 * How a day's answer is saved: the whole of it, with what was typed in it, over the answer it was read from. Where somebody
 * changed that one meanwhile it is refused, and the page reads theirs (lib/reread.ts).
 */
function useToday(page: Pick<Work, 'projectId'>, sprintId: string | null) {
  const client = useTRPCClient();
  const refresh = useRefreshRituals();
  const sprints = useRefreshSprints();
  const { m } = useLook();
  const save = useMutation({
    mutationFn: ({ who, today, typed }: { who: Who; today: Today; typed: Typed; then?: (r: { teamLead: string | null }) => void }) =>
      client.standup.answer.mutate({ projectId: page.projectId, sprintId, personId: who.me ? null : who.id, ...saved(withTyped(today, typed)) }),
    meta: { saysWhy: true },
    onSuccess: async (r, { then }) => {
      await Promise.all([refresh(), sprints()]);
      then?.(r);
    },
  });
  return { save, why: save.error ? ritualsErrorText(m, save.error) : null };
}

/** Whether they have said today how sure they are of something they hold here. */
const surely = ({ voices, today }: Pick<Place, 'voices' | 'today'>, items: readonly { id: string }[], personId: string) => items.some((i) => voices.of(i.id, personId)?.checkedOn === today);

/** The reader's own items, and their line for the day. */
function Mine({ page, view }: { page: Work; view: StandupCardView }) {
  const { w, say } = page;
  const room = usePage();
  const { scale } = useLook();
  const wide = room.wide && scale < 1.5;
  const sprintId = view.sprint?.id ?? null;
  const me: Who = { id: view.personId, name: page.voices.nameOf(view.personId) ?? '', me: true };
  const today: Today = view.answer ?? NOTHING_SAID;
  /** Until something is typed the field follows the answer. */
  const day = useDay(sprintId, view.personId, view.today);
  const typed = day.written.line;
  const line = typed?.words ?? today.todayLine ?? '';
  const { save, why } = useToday(page, sprintId);
  const open = view.items.filter((i) => !i.done);
  const changed = line.trim() !== (today.todayLine ?? '');
  const sure = surely(page, view.items, me.id);
  /** Whether their answer is in, and whether there is one to save. */
  const isIn = today.version !== null && !saysNothing(today, sure);
  const empty = saysNothing(withTyped(today, { line, stuck: {} }), sure);
  const keep = (words: string) =>
    save.mutate({
      who: me,
      today,
      typed: { line: words, stuck: {} },
      then: () => {
        day.change((now) => lineSent(now, line));
        say.success(w.standup.savedToday);
      },
    });
  return (
    <View style={{ gap: 14 }}>
      <Brought of={day} />
      {open.length ? (
        <Part title={w.standup.yours}>
          {open.map((item, i) => (
            <SayRow key={item.id} page={page} who={me} item={item} today={today} sprintId={sprintId} first={i === 0} lead={view.teamLead} wide={wide} />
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
        <Field label={w.standup.today} value={line} onChange={(v) => day.change((now) => ({ ...now, line: typing(now.line, v.slice(0, LINE), today.todayLine) }))} onSubmit={() => changed && !empty && keep(line)} />
        <Meanwhile page={page} words={saidMeanwhile(today.todayLine, typed?.over ?? null, typed?.words ?? null)} by={null} />
        {changed || !isIn || save.isPending ? (
          <Acts>
            <Second waiting={save.isPending} onPress={() => keep(empty ? w.standup.nothing : line)}>
              {empty ? w.standup.nothing : w.standup.save}
            </Second>
          </Acts>
        ) : null}
        {why ? <NotSaved why={why} /> : null}
      </View>
    </View>
  );
}

interface SayRowProps {
  page: Place;
  who: Who;
  item: { id: string; name: string; confidence: Confidence | null };
  today: Today;
  sprintId: string | null;
  first: boolean;
  /** Whom the reader's own trouble reaches. */
  lead?: string | null;
  /** The words stand beside the item's name, where the page has room for both. */
  wide?: boolean;
  /** In a panel whose one button sends all that is typed in it. */
  together?: boolean;
}

/** One item with the four words, pressed by whoever holds it, or for somebody without an account by whom they told. */
function SayRow({ page, who, item, today, sprintId, first, lead = null, wide = false, together = false }: SayRowProps) {
  const { w, items, columns, voices, projectId, say } = page;
  const { c, layout, m } = useLook();
  const client = useTRPCClient();
  const refresh = useRefreshRituals();
  const sprints = useRefreshSprints();
  const { open: openTask } = useTaskSheet();
  const { me } = useSession();
  const on = items.find((i) => i.id === item.id);
  const column = columns.find((x) => x.id === on?.columnId);
  const kept = whyOf(today, item.id);
  const last = voices.of(item.id, who.id);
  const now = last?.checkedOn === page.today ? last.confidence : null;
  /** What was pressed and isn't on the server's own answer yet. */
  const [pressed, setPressed] = useState<Said | null>(null);
  const [given, setGiven] = useState<string | null>(null);
  /** What waits to be sent: that it is stuck, for its words, and the words themselves. */
  const day = useDay(sprintId, who.id, page.today);
  const row = day.written.rows[item.id];
  const help = row?.words ?? '';
  const keep = (part: { said?: Said | null; words?: string }) => day.change((now) => ({ ...now, rows: { ...now.rows, [item.id]: { said: null, words: '', ...now.rows[item.id], ...part } } }));
  const sent = (words: string) => day.change((now) => rowSent(now, item.id, words));
  const { save, why } = useToday(page, sprintId);
  /** The item said to be moving again. */
  const moving: Typed = { line: null, stuck: { [item.id]: null } };
  const settle = async () => {
    await Promise.all([refresh(), sprints()]);
  };
  const level = useMutation({
    mutationFn: async ({ confidence, note }: { confidence: Confidence; note: string | null }) => {
      const kept = await client.commitments.checkIn.mutate({ projectId, taskId: item.id, personId: who.id, confidence, note });
      if (note) sent(note);
      return kept;
    },
    meta: { saysWhy: true },
    onSuccess: async ({ checkinId }) => {
      setGiven(checkinId);
      await settle();
    },
    onError: () => setPressed(null),
  });
  const back = useMutation({
    mutationFn: async () => {
      if (kept) return client.standup.answer.mutate({ projectId, sprintId, personId: who.me ? null : who.id, ...saved(withTyped(today, moving)) });
      return client.commitments.takeBack.mutate({ projectId, checkinId: given! });
    },
    meta: { saysWhy: true },
    onSuccess: async () => {
      setPressed(null);
      setGiven(null);
      sent(help);
      await settle();
    },
  });
  const stuck = row?.said === 'stuck';
  const chosen: Said | null = stuck ? 'stuck' : (pressed ?? (kept ? 'stuck' : now));
  const note = last?.checkedOn === page.today ? last.note : null;
  // Being stuck is said with what holds it up; a risk is saved as it is pressed, and what would help can follow.
  // Words for being stuck that somebody else's came before stay in their field, under theirs, to be saved over them or left.
  const again = !!kept && stuck;
  const asksHelp = chosen === 'stuck' ? !kept || again : (chosen === 'at_risk' || chosen === 'will_miss') && (!note || rowWaits(row)) && !level.isPending;
  /** What an earlier press failed with is over once another one is made. */
  const over = () => [level, back, save].forEach((one) => one.isError && one.reset());
  const press = (id: (typeof WORDS)[number]) => {
    over();
    if (id === 'stuck') {
      setPressed(null);
      if (!kept) keep({ said: 'stuck' });
      return;
    }
    setPressed(id);
    keep({ said: id });
    // Said to be moving again, it is no longer stuck.
    if (kept) save.mutate({ who, today, typed: moving }, { onError: () => setPressed(null) });
    level.mutate({ confidence: id, note: null });
  };
  const send = () => {
    const words = help.trim();
    if (!words) return;
    over();
    if (chosen === 'stuck')
      return save.mutate({
        who,
        today,
        typed: { line: null, stuck: { [item.id]: words } },
        then: ({ teamLead }) => {
          sent(help);
          const to = teamLead ?? lead;
          if (who.me && to) say.success(w.person(w.standup.thanks, to, { lead: w.own(to) }));
        },
      });
    level.mutate({ confidence: chosen as Confidence, note: words });
  };
  /** Whom they told, where that wasn't the reader. */
  const to = kept ? today.asTold : last?.recordedBy;
  const told = who.me ? w.standup.yoursToday : to && to !== me.user.name ? w.person(w.standup.toldTo, to) : w.first(w.standup.told, who.name);
  const line = kept ?? note;
  const error = level.error ?? back.error;
  /** What stands: the words given with it, whose they are, and the way back. */
  const said = chosen && !(chosen === 'stuck' && !kept) && !level.isPending ? (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, marginTop: 6 }}>
      <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
        {line ? (
          <Words as="note" tone="ink" record="whole">
            {inMarks(line)}
          </Words>
        ) : null}
        {line ? ' · ' : ''}
        {told}
      </Words>
      {(given || kept) && !again ? (
        <Act small waiting={back.isPending} leaves onPress={() => (over(), back.mutate())}>
          {w.schedule.undo}
        </Act>
      ) : null}
    </View>
  ) : null;
  return (
    <View role="listitem" aria-label={item.name} style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 16, gap: 12 }}>
      <View style={wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: 28 } : { gap: 12 }}>
        <View style={[LEVEL, { flexDirection: 'row', alignItems: 'center', gap: 12 }, wide ? { flex: 1, minWidth: 0, minHeight: 48 } : null]}>
          {together ? null : <Face initials={initialsOf(who.name)} side="you" size="small" />}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Words weight="600" record="whole" tight heading={3}>
              {item.name}
            </Words>
            {column ? (
              <Words as="note" tone="mute">
                {w.column(column)}
              </Words>
            ) : null}
          </View>
          {on && layout !== 'phone' ? <Bricks points={on.estimate} done={false} room={120} /> : null}
        </View>
        <View style={wide ? { width: 540 } : null}>
          <View style={{ gap: 4 }}>
            <Answers snug={layout !== 'phone'} label={w.named(w.standup.sure, item.name)} answers={WORDS.map((id) => ({ id, words: w.standup.levels[id] }))} chosen={chosen === 'will_miss' ? 'at_risk' : chosen} onAnswer={press} />
            {!chosen && item.confidence ? (
              <Words as="small" tone="mute">
                {w.fill(w.standup.lastSaid, { level: item.confidence === 'will_miss' ? w.standup.miss : w.standup.levels[item.confidence] })}
              </Words>
            ) : null}
          </View>
          {error || why ? (
            <View style={{ marginTop: 8 }}>
              <NotSaved {...(why ? { why } : { why: ritualsErrorText(m, error) })} />
            </View>
          ) : null}
          {again ? said : null}
          {asksHelp ? (
            <View style={{ marginTop: 10, gap: 8 }}>
              <Field label={w.standup.help} value={help} onChange={(v) => keep({ said: chosen, words: v.slice(0, WHY) })} {...(together ? null : { onSubmit: send })} />
              <Acts>
                {!together && (help.trim() || chosen === 'stuck') ? (
                  <Go waiting={save.isPending || (level.isPending && !!help)} notYet={help.trim() ? null : w.standup.sayWhy} onPress={send}>
                    {w.standup.save}
                  </Go>
                ) : null}
                {chosen === 'at_risk' ? (
                  <Act
                    small
                    onPress={() => {
                      over();
                      setPressed('will_miss');
                      keep({ said: 'will_miss' });
                      level.mutate({ confidence: 'will_miss', note: null });
                    }}
                  >
                    {w.standup.miss}
                  </Act>
                ) : null}
                {chosen === 'stuck' ? (
                  <Act
                    small
                    onPress={() => {
                      setPressed(null);
                      keep({ said: null });
                      if (again) save.reset();
                    }}
                  >
                    {w.standup.notStuck}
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
          {again ? null : said}
        </View>
      </View>
    </View>
  );
}

/**
 * The reader's own stand-up, over Today. How sure they are is saved as it is pressed, as on the sprint's page; what they
 * type goes with the one button. A day with nothing to add has an answer of its own to press.
 */
export function StandupPanel({ onClose }: { onClose: () => void }) {
  const { m } = useLook();
  const trpc = useTRPC();
  const projectId = useProjectId();
  const mine = useQuery(trpc.standup.mine.queryOptions({ projectId }, { enabled: !!projectId }));
  if (mine.data) return <OwnPanel view={mine.data} projectId={projectId} onClose={onClose} />;
  return (
    <Panel open onClose={onClose} title={m.agile.standup.card}>
      {mine.isError ? <NotLoaded error={mine.error} onRetry={() => void mine.refetch()} /> : mine.isPending ? <Loading blocks={[{ kind: 'rows', count: 3 }]} /> : <Words tone="mute">{m.rituals.standup.notAsked}</Words>}
    </Panel>
  );
}

/** All of one person's answer goes with one button: how sure they are with its words, what is stuck, and the line for the day. */
function useWhole({ page, sprintId, who, today, day, items, then }: { page: Place; sprintId: string | null; who: Who; today: Today; day: ReturnType<typeof useDay>; items: readonly { id: string; done: boolean }[]; then: (r: { teamLead: string | null }) => void }) {
  const { m } = useLook();
  const client = useTRPCClient();
  const refresh = useRefreshRituals();
  const sprints = useRefreshSprints();
  const { projectId } = page;
  const { line, rows, stuck: typed } = day.written;
  const unsent = items.filter((i) => !i.done).flatMap(({ id }) => (rowWaits(rows[id]) ? [{ taskId: id, said: rows[id]!.said!, words: rows[id]!.words.trim() }] : []));
  const stuck = unsent.filter(({ said }) => said === 'stuck');
  /** What a try that was refused further on has kept already: it goes once, however often the button is pressed. */
  const kept = useRef(new Map<string, string>());
  const held = Object.fromEntries([...Object.entries(typed).map(([id, { words }]) => [id, words]), ...stuck.map(({ taskId, words }) => [taskId, words])]) as Record<string, string>;
  const whole = withTyped(today, { line: line?.words ?? null, stuck: held });
  const save = useMutation({
    /** `nothing` is that there is nothing for the day, said as their line. */
    mutationFn: async (nothing: string | null) => {
      for (const { taskId, said, words } of unsent) {
        if (said === 'stuck' || kept.current.get(taskId) === `${said} ${words}`) continue;
        await client.commitments.checkIn.mutate({ projectId, taskId, personId: who.id, confidence: said, note: words });
        kept.current.set(taskId, `${said} ${words}`);
      }
      const answer = await client.standup.answer.mutate({ projectId, sprintId, personId: who.me ? null : who.id, ...saved({ ...whole, todayLine: nothing ?? whole.todayLine }) });
      // What was typed stands until the page has the answer.
      await Promise.all([refresh(), sprints()]);
      day.letGo();
      return answer;
    },
    meta: { saysWhy: true },
    onSuccess: then,
  });
  return { save, stuck, empty: !unsent.length && saysNothing(whole, surely(page, items, who.id)), why: save.error ? ritualsErrorText(m, save.error) : null };
}

/** The answer of a day with nothing to add: one press, which saves it. */
function NothingToday({ page: { w }, save }: { page: Pick<Place, 'w'>; save: ReturnType<typeof useWhole>['save'] }) {
  return (
    <Acts>
      <Act waiting={save.isPending} onPress={() => save.mutate(w.standup.nothing)}>
        {w.standup.nothing}
      </Act>
    </Acts>
  );
}

function OwnPanel({ view, projectId, onClose }: { view: StandupCardView; projectId: string; onClose: () => void }) {
  const { m } = useLook();
  const w = useSprintWords(view.today);
  const say = useSaid();
  const page: Place = { w, voices: useVoices(view.today), say, projectId, today: view.today, items: [], columns: [] };
  const { sprint, personId, teamLead: lead } = view;
  const sprintId = sprint?.id ?? null;
  const today: SaidToday = view.answer ?? NOTHING_SAID;
  /** A field nobody typed in follows the answer. */
  const day = useDay(sprintId, personId, view.today);
  const { line } = day.written;
  const open = view.items.filter((i) => !i.done);
  const who: Who = { id: personId, name: page.voices.nameOf(personId) ?? '', me: true };
  const { save, stuck, empty, why } = useWhole({
    page,
    sprintId,
    who,
    today,
    day,
    items: view.items,
    then: ({ teamLead }) => {
      onClose();
      const to = teamLead ?? lead;
      // Saying that something is stuck is help, thanked in words.
      say.success(stuck.length && to ? w.person(w.standup.thanks, to, { lead: w.own(to) }) : m.rituals.standup.saved);
    },
  });
  return (
    <Panel
      open
      onClose={onClose}
      title={m.agile.standup.card}
      sub={
        <Words as="note" tone="mute">
          {/* In continuous flow the stand-up belongs to no sprint: it asks everyone with an item in progress. */}
          {sprint ? `${w.sprint(sprint)} · ${sprint.daysToGo > 1 ? w.count(w.toGo, sprint.daysToGo) : w.lastDay}` : m.flow.standup.asked}
        </Words>
      }
      fills
      foot={
        <>
          {why ? <NotSaved why={why} /> : null}
          <Go wide waiting={save.isPending} notYet={stuck.some(({ words }) => !words) ? w.standup.sayWhy : empty ? w.standup.sayFirst : null} onPress={() => save.mutate(null)}>
            {w.standup.save}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Brought of={day} />
        {open.length ? (
          <View role="list" aria-label={w.standup.yours}>
            {open.map((item, i) => (
              <SayRow key={item.id} page={page} who={who} item={item} today={today} sprintId={sprintId} first={i === 0} lead={lead} together />
            ))}
          </View>
        ) : (
          <Words tone="mute">{m.agile.standup.itemsDone}</Words>
        )}
        <View style={{ gap: 6 }}>
          <Field label={w.standup.today} value={line?.words ?? today.todayLine ?? ''} onChange={(v) => day.change((now) => ({ ...now, line: typing(now.line, v.slice(0, LINE), today.todayLine) }))} />
          <Meanwhile page={page} words={saidMeanwhile(today.todayLine, line?.over ?? null, line?.words ?? null)} by={null} />
          {empty ? <NothingToday page={page} save={save} /> : null}
        </View>
      </View>
    </Panel>
  );
}

/** What somebody told whoever runs the stand-up. How sure somebody with an account is stays theirs to say: for them, what is stuck and the line for the day. */
function WritePanel({ page, person, today, sprintId, onClose }: { page: Work; person: Person; today: Today; sprintId: string | null; onClose: () => void }) {
  const { w, say } = page;
  /** A field nobody typed in follows the answer. */
  const day = useDay(sprintId, person.id, page.today);
  const { line, stuck: typed } = day.written;
  const open = person.items.filter((i) => !i.done);
  const who: Who = { id: person.id, name: person.name, me: false };
  const { save, stuck, empty, why } = useWhole({
    page,
    sprintId,
    who,
    today,
    day,
    items: person.items,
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
        <>
          {why ? <NotSaved why={why} /> : null}
          <Go wide waiting={save.isPending} notYet={stuck.some(({ words }) => !words) ? w.standup.sayWhy : empty ? w.standup.sayFirst : null} onPress={() => save.mutate(null)}>
            {w.first(w.standup.recordSave, person.name)}
          </Go>
        </>
      }
    >
      <View style={{ gap: 18 }}>
        <Brought of={day} />
        {open.length && !person.hasAccount ? (
          <View role="list" aria-label={w.own(person.name)}>
            {open.map((item, i) => (
              <SayRow key={item.id} page={page} who={who} item={item} today={today} sprintId={sprintId} first={i === 0} together />
            ))}
          </View>
        ) : null}
        <View style={{ gap: 6 }}>
          <Field
            label={w.first(w.standup.theirDay, person.name)}
            value={line?.words ?? today.todayLine ?? ''}
            onChange={(v) => day.change((now) => ({ ...now, line: typing(now.line, v.slice(0, LINE), today.todayLine) }))}
            focused={person.hasAccount || !open.length}
          />
          <Meanwhile page={page} words={saidMeanwhile(today.todayLine, line?.over ?? null, line?.words ?? null)} by={today.asTold ?? null} />
          {empty ? <NothingToday page={page} save={save} /> : null}
        </View>
        {open.length && person.hasAccount ? (
          <>
            <View style={{ gap: 14 }}>
              <Words as="name" heading={3}>
                {w.standup.stuckOn}
              </Words>
              {open.map((item) => (
                <View key={item.id} style={{ gap: 6 }}>
                  <Field label={item.name} help={w.standup.help} value={typed[item.id]?.words ?? whyOf(today, item.id) ?? ''} onChange={(v) => day.change((now) => ({ ...now, stuck: { ...now.stuck, [item.id]: typing(now.stuck[item.id], v.slice(0, WHY), whyOf(today, item.id)) } }))} />
                  <Meanwhile page={page} words={saidMeanwhile(whyOf(today, item.id), typed[item.id]?.over ?? null, typed[item.id]?.words ?? null)} by={today.asTold ?? null} />
                </View>
              ))}
            </View>
            <Words as="note" tone="mute">
              {w.standup.theirs}
            </Words>
          </>
        ) : null}
      </View>
    </Panel>
  );
}

/** What was answered today, what is stuck first. Only those who answered are here. */
function Given({ page, answers, canIssue }: { page: Work; answers: StandupSummaryView['answers']; canIssue: boolean }) {
  const { w, voices } = page;
  const { c } = useLook();
  const [issue, setIssue] = useState<{ answerId: string; taskId: string; name: string } | null>(null);
  const shut = useShut(issue, setIssue);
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
                {x.entry ? (
                  <Made page={page} entry={x.entry} landing={`issue:${a.id}:${x.taskId}`} />
                ) : canIssue ? (
                  <Act small landing={`issue:${a.id}:${x.taskId}`} onPress={() => setIssue({ answerId: a.id, taskId: x.taskId, name: x.item })}>
                    {w.standup.issue}
                  </Act>
                ) : null}
              </View>
            ))}
            {a.items
              // What is stuck is said over it already, and never as something else as well.
              .filter((item) => !item.done && item.confidence && !a.stuck.some((x) => x.taskId === item.id))
              .map((item) => (
                <Words key={item.id} as="note" tone="mute">
                  {`${w.own(item.name)}: ${item.confidence === 'will_miss' ? w.standup.miss : w.standup.levels[item.confidence!]}`}
                </Words>
              ))}
            {a.todayLine ? <Words as="note">{w.isNothing(a.todayLine) ? w.standup.nothing : w.fill(w.standup.line, { line: w.own(a.todayLine) })}</Words> : null}
          </View>
        </View>
      ))}
      {issue ? <IssuePanel key={`${issue.answerId} ${issue.taskId}`} page={page} at={issue} onClose={shut} /> : null}
    </Part>
  );
}

/** The issue it became, to open; or that it became one, for the team lead while it is a draft, which the managers alone read. */
function Made({ page, entry, landing }: { page: Work; entry: { id: string | null; title: string | null }; landing: string }) {
  const { w } = page;
  const node = usePlace<TextNode>(entry.id ? undefined : landing);
  if (!entry.id || !entry.title)
    return (
      <Words as="note" tone="mute" landing ref={node}>
        {w.standup.issueThere}
      </Words>
    );
  return (
    <Act small landing={landing} href={registerHref('issues', entry.id)}>
      {w.fill(w.standup.issueIs, { name: w.own(entry.title) })}
    </Act>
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
    // Somebody else may have made it one meanwhile: the page then shows theirs, as the refusal says.
    onError: () => refresh(),
  });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.standup.issue}
      fills
      foot={
        <>
          {make.error ? <NotSaved why={ritualsErrorText(m, make.error)} /> : null}
          <Go wide waiting={make.isPending} notYet={title.trim() ? null : w.standup.nameIt} onPress={() => make.mutate()}>
            {w.standup.issue}
          </Go>
        </>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={w.standup.issueTitle} kind="lines" value={title} onChange={(v) => setTitle(v.slice(0, 300))} focused />
      </View>
    </Panel>
  );
}
