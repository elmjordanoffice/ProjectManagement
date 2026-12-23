import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MEETING_WITH, type MeetingWith } from '@almodeer/domain';
import { earlierNotListedText, formatDate } from '@almodeer/i18n';
import { RecordSheet } from '../../benefits/Sheets';
import { briefTitle } from '../../commitments/briefWords';
import { usePeoplePrompts } from '../../commitments/Today';
import { Face } from '../../drawings';
import { Act, Acts, Answers, Done, Field, Go, Heading, Loading, MessagePanel, NotLoaded, NotSaved, Panel, Question, Row, Rows, Second, useLook, Words, type Did } from '../../kit';
import { parseDay } from '../../lib/dates';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { AcceptSheet } from '../../rituals/SprintToday';
import { OwnStandup } from '../../rituals/Standup';
import { lineWords, shownLines, sinceOpen, type SinceLineView } from '../../since/lines';
import { useSession } from '../../state/session';
import { faceOf, sideOf } from '../faces';
import { useDayPage } from './day';
import { promptWords } from './prompts';
import { MovesPanel } from './Replan';

/** Whatever stands open over the day, one at a time. */
export function Panels() {
  const { m } = useLook();
  const { letter, over, pm, shut } = useDayPage();
  return (
    <>
      <MessagePanel
        open={over === 'message'}
        onClose={shut}
        to={letter.to}
        subject={letter.subject}
        body={letter.body}
        language={letter.language}
        mailed={letter.mailed}
        onChange={letter.change}
        onMail={letter.mail}
        onSent={() => {
          letter.sent();
          shut();
        }}
        onCopy={letter.copy}
      />
      <MovesPanel />
      {over === 'people' && pm ? <PeoplePanel /> : null}
      {over === 'since' ? <SincePanel /> : null}
      {over === 'meeting' ? <MeetingPanel /> : null}
      <Panel open={over === 'standup'} onClose={shut} title={m.agile.standup.card} fills>
        <OwnStandup onSaved={shut} />
      </Panel>
      <AcceptSheet open={over === 'accept'} onClose={shut} />
      {over !== null && typeof over === 'object' ? <RecordSheet benefitId={over.value} onClose={shut} /> : null}
    </>
  );
}

/** People the manager may want a word with. No one else can open or read it. */
function PeoplePanel() {
  const { locale, m } = useLook();
  const { day, me, say, shut } = useDayPage();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const prompts = usePeoplePrompts();
  const [answered, setAnswered] = useState<Record<string, Did>>({});
  // One that was answered stays where it was until the panel is left.
  const [seen] = useState(() => new Map<string, (typeof prompts.list)[number]>());
  for (const prompt of prompts.list) seen.set(prompt.id, prompt);
  const answer = useMutation({
    mutationFn: (input: { promptId: string; answer: 'talked' | 'not_now' }) => client.people.answer.mutate(input),
    meta: { saysWhy: true },
    onSuccess: (_, { promptId, answer: said }) => {
      setAnswered((was) => ({ ...was, [promptId]: { words: said === 'talked' ? m.peoplePrompts.talked : m.peoplePrompts.notNow } }));
      return qc.invalidateQueries(trpc.people.pathFilter());
    },
  });
  const work = day.work.data;
  const person = new Map(work?.people.map((p) => [p.id, p]));
  const task = new Map(work?.commitments.map((c) => [c.taskId, c.name]));
  const list = [...seen.values()];
  return (
    <Panel open onClose={shut} title={m.peoplePrompts.title}>
      <Words as="note" tone="mute">
        {m.peoplePrompts.private}
      </Words>
      {prompts.failed ? <NotLoaded error={new Error(prompts.why)} onRetry={prompts.refetch} /> : prompts.loading ? <Loading blocks={[{ kind: 'rows', count: 2 }]} /> : null}
      {!prompts.failed && !prompts.loading && !list.length ? <Words style={{ marginTop: 16 }}>{say.foot.nobody}</Words> : null}
      <View role="list" style={{ gap: 32, marginTop: 24 }}>
        {list.map((p) => {
          const who = person.get(p.personId);
          const words = promptWords(locale, m, p, (id) => task.get(id) ?? '');
          const did = answered[p.id];
          const give = (said: 'talked' | 'not_now') => answer.mutate({ promptId: p.id, answer: said });
          return (
            <View key={p.id} role="listitem" style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Face {...faceOf(who && { name: who.name, side: sideOf(who.partyKind) }, me)} size="medium" />
                <View style={{ flex: 1 }}>
                  <Words as="name" record heading={3}>
                    {who?.name ?? ''}
                  </Words>
                  <Words as="note" tone="mute">
                    {m.peoplePrompts.kinds[p.kind]}
                  </Words>
                </View>
              </View>
              <Words>{words.reason}</Words>
              <Words tone="mute">{words.opening}</Words>
              {did ? (
                <Done {...did} landing={p.id} />
              ) : (
                <Acts>
                  <Second onPress={() => give('talked')} waiting={answer.isPending && answer.variables.promptId === p.id} landing={p.id}>
                    {m.peoplePrompts.talked}
                  </Second>
                  <Act onPress={() => give('not_now')} landing={p.id}>
                    {m.peoplePrompts.notNow}
                  </Act>
                </Acts>
              )}
              {answer.error && answer.variables.promptId === p.id ? <NotSaved error={answer.error} /> : null}
            </View>
          );
        })}
      </View>
    </Panel>
  );
}

/** What changed since the reader last cleared this list. A line leaves it once it is opened. */
function SincePanel() {
  const { locale, m } = useLook();
  const { projectId, openTask, say, shut } = useDayPage();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const router = useRouter();
  const { projectRole } = useSession();
  const input = { projectId, space: 'today' as const };
  const list = useQuery(trpc.since.list.queryOptions(input));
  const refresh = () => void qc.invalidateQueries({ queryKey: trpc.since.list.queryKey(input) });
  const openLine = useMutation(trpc.since.open.mutationOptions({ onSettled: refresh }));
  const markAll = useMutation(trpc.since.markAll.mutationOptions({ onSettled: refresh, meta: { saysWhy: true } }));
  const [all, setAll] = useState(false);
  // The first visit stays said while the panel is open, though reading it again finds the visit made.
  const [first, setFirst] = useState(false);
  if (list.data?.firstVisit && !first) setFirst(true);
  const words = m.since;
  const view = list.data;
  const { shown, more } = shownLines(view?.lines ?? [], all);
  const newest = view?.newest ?? null;
  const follow = (line: SinceLineView) => {
    openLine.mutate({ ...input, lineId: line.id, newest: newest ?? line.at });
    const to = sinceOpen(line.opens, projectRole);
    shut();
    if ('task' in to) (openTask(to.task) as { onPress: () => void }).onPress();
    else if ('href' in to) router.push(to.href as never);
  };
  return (
    <Panel
      open
      onClose={shut}
      title={say.foot.since}
      foot={
        newest && shown.length ? (
          <Second onPress={() => markAll.mutate({ ...input, newest })} waiting={markAll.isPending}>
            {words.markAll}
          </Second>
        ) : undefined
      }
    >
      {list.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 4 }]} />
      ) : list.isError && !view ? (
        <NotLoaded error={list.error} onRetry={() => void list.refetch()} />
      ) : shown.length ? (
        <Rows label={say.foot.since}>
          {shown.map((line) => {
            const { text, detail } = lineWords(locale, line);
            return <Row key={line.id} name={<Words weight="500">{text}</Words>} note={detail} open={{ onPress: () => follow(line) }} />;
          })}
        </Rows>
      ) : (
        <Words>{first ? words.firstVisit : words.nothingNew}</Words>
      )}
      {more ? <Act onPress={() => setAll(true)}>{words.showEarlier}</Act> : null}
      {view && shown.length && view.earlier > 0 ? (
        <Words as="note" tone="mute">
          {earlierNotListedText(locale, view.earlier)}
        </Words>
      ) : null}
      {view && shown.length && view.olderCut ? (
        <Words as="note" tone="mute">
          {words.olderNotListed}
        </Words>
      ) : null}
      {markAll.error ? <NotSaved error={markAll.error} /> : null}
    </Panel>
  );
}

/** Who the meeting is with and when; then its brief opens. Those prepared before stand under it. */
function MeetingPanel() {
  const { locale, m } = useLook();
  const { day, go, projectId, say, shut, today } = useDayPage();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const router = useRouter();
  const w = say.meeting;
  const [who, setWho] = useState<MeetingWith>('client');
  const [company, setCompany] = useState<string | null>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const briefs = useQuery(trpc.briefs.list.queryOptions({ projectId }));
  const companies = (day.work.data?.parties ?? []).filter((p) => p.kind === who);
  const asked = who === 'client' || who === 'vendor';
  const party = asked ? (companies.find((p) => p.id === company) ?? (companies.length === 1 ? companies[0]! : null)) : null;
  const next = day.calendar?.nextWorkday(today) ?? today;
  const on = typed === null ? next : parseDay(typed);
  const taken = on !== null && (briefs.data ?? []).some((b) => b.meetsOn === on);
  const create = useMutation({
    mutationFn: (meetsOn: string) => client.briefs.create.mutate({ projectId, with: who, partyId: party?.id ?? null, meetsOn, title: title.trim() || null, language: locale }),
    meta: { saysWhy: true },
    onSuccess: async ({ id }) => {
      await qc.invalidateQueries(trpc.briefs.pathFilter());
      shut();
      router.push(`/today/brief/${id}`);
    },
  });
  const ready = on !== null && (!asked || party !== null);
  return (
    <Panel
      open
      onClose={shut}
      title={w.title}
      fills
      foot={
        <>
          <Go onPress={() => on && create.mutate(on)} waiting={create.isPending} notYet={ready ? undefined : on === null ? w.day : w.party}>
            {w.prepare}
          </Go>
          {create.error ? <NotSaved error={create.error} /> : null}
        </>
      }
    >
      <View style={{ gap: 24 }}>
        <Question
          id="with"
          title={w.with}
          size="name"
          state="open"
          answers={
            <Answers
              label={w.with}
              answers={MEETING_WITH.map((id) => ({ id, words: m.brief.with[id] }))}
              chosen={who}
              onAnswer={(id) => {
                setWho(id);
                setCompany(null);
              }}
            />
          }
        />
        {asked && companies.length > 1 ? (
          <Question id="party" title={w.party} size="name" state="open" answers={<Answers label={w.party} answers={companies.map((p) => ({ id: p.id, words: p.name }))} chosen={party?.id ?? null} onAnswer={setCompany} />} />
        ) : asked && day.work.data && !companies.length ? (
          <Words as="note">{m.brief.noParty}</Words>
        ) : null}
        <Field
          label={w.day}
          value={typed ?? formatDate(locale, next, 'long')}
          onChange={setTyped}
          help={on === null ? w.example : [typed === null ? null : formatDate(locale, on, 'full'), taken ? w.has : null].filter(Boolean).join(' · ') || undefined}
        />
        <Field label={w.name} value={title} onChange={setTitle} />
        {briefs.data?.length ? (
          <View>
            <Heading size="name">{w.prepared}</Heading>
            <Rows>
              {briefs.data.map((b) => (
                <Row key={b.id} name={<Words weight="500">{briefTitle(locale, m, b)}</Words>} note={say.date(b.meetsOn)} open={go({ href: `/today/brief/${b.id}` })} caret />
              ))}
            </Rows>
          </View>
        ) : null}
      </View>
    </Panel>
  );
}
