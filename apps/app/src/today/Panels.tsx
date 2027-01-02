import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MEETING_WITH, type MeetingWith } from '@almodeer/domain';
import { earlierNotListedText, formatDate, madeWords } from '@almodeer/i18n';
import { RecordSheet } from '../benefits/Sheets';
import { briefTitle } from '../commitments/briefWords';
import { usePeoplePrompts } from '../commitments/peoplePrompts';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { Face } from '../drawings';
import { Act, Acts, Answers, Done, Field, Go, Heading, Loading, MessagePanel, NotLoaded, NotSaved, Panel, Question, Row, Rows, Second, useLook, useRest, Words, type Did } from '../kit';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { lineWords, shownLines } from '../since/lines';
import { WaitsPanel } from '../plan/WaitsList';
import { AcceptPanel } from '../sprints/Panels';
import { StandupPanel } from '../sprints/StandupView';
import { useGoOn } from '../state/goOn';
import { faceOf, sideOf } from './faces';
import { useDayPage, type Over } from './day';
import type { Letter } from './letter';
import { DecidePanel } from './manager/Decision';
import { isLate } from './manager/ask';
import { EntryDay } from './manager/Entry';
import { ChainPanel, LateLetters, LatePanel } from './manager/Late';
import { promptWords } from './manager/prompts';
import { WritePanel } from './manager/Questions';
import { MovesPanel } from './manager/Replan';
import { RequestDay } from './manager/Request';
import { ComingPanel, PrivatePanel, SparePanel } from './manager/Rest';
import { AskedPanel } from './manager/Sponsor';
import { useSince } from './useSince';
import { standing } from './visit';

/** A form of its own over the page: the stand-up, finished work to accept, a benefit's value. */
export function Forms({ over, onClose }: { over: Over | null; onClose: () => void }) {
  return (
    <>
      {over === 'standup' ? <StandupPanel onClose={onClose} /> : null}
      {over === 'accept' ? <AcceptPanel onClose={onClose} /> : null}
      {over !== null && typeof over === 'object' && 'value' in over ? <RecordSheet key={over.value} benefitId={over.value} onClose={onClose} /> : null}
    </>
  );
}

/** Whatever stands open over the day, one at a time. */
export function Panels() {
  const { day, letter, open, over, pm, shut, visit } = useDayPage();
  const chain = visit.shown.find((matter) => matter.kind === 'chain');
  const late = visit.shown.find(isLate);
  const { letter: reading, listed = false } = over !== null && typeof over === 'object' && 'letter' in over ? over : { letter: null };
  const writes = over !== null && typeof over === 'object' && 'write' in over ? visit.questions.find((q) => q.key === over.write) : undefined;
  const about = over !== null && typeof over === 'object' ? visit.shown.find((matter) => ('newDay' in over && matter.key === over.newDay) || ('asked' in over && matter.key === over.asked)) : undefined;
  return (
    <>
      <LetterPanel letter={letter} open={over === 'message'} onClose={shut} />
      <MovesPanel />
      {over === 'waits' ? <WaitsPanel plan={day.plan.data} onClose={shut} /> : null}
      {over === 'chain' && chain?.kind === 'chain' ? <ChainPanel matter={chain} /> : null}
      {over === 'late' && late ? <LatePanel matter={late} /> : null}
      {late ? <LateLetters matter={late} reading={reading} onReading={(next) => (next ? open({ letter: next, listed }) : listed ? open('late') : shut())} /> : null}
      {about?.kind === 'entry' ? <EntryDay key={about.key} matter={about} /> : null}
      {about?.kind === 'request' ? <RequestDay key={about.key} matter={about} /> : null}
      {about?.kind === 'sponsor' ? <AskedPanel key={about.key} matter={about} /> : null}
      {writes ? <WritePanel key={writes.key} question={writes} /> : null}
      {over !== null && typeof over === 'object' && 'decide' in over ? <DecidePanel key={over.decide} id={over.decide} /> : null}
      {over === 'coming' ? <ComingPanel /> : null}
      {over === 'spare' ? <SparePanel /> : null}
      {over === 'private' ? <PrivatePanel /> : null}
      {over === 'people' && pm ? <PeoplePanel /> : null}
      {over === 'since' ? <SincePanel /> : null}
      {over === 'meeting' ? <MeetingPanel /> : null}
      <Forms over={over} onClose={shut} />
    </>
  );
}

/** A letter as it was drafted, every word open to change, and the ways it goes. */
export function LetterPanel({ letter, open, onClose }: { letter: Letter; open: boolean; onClose: () => void }) {
  return (
    <MessagePanel
      open={open}
      onClose={onClose}
      to={letter.to}
      subject={letter.subject}
      body={letter.body}
      language={letter.language}
      mailed={letter.mailed}
      onChange={letter.change}
      onMail={letter.mail}
      onSent={() => {
        letter.sent();
        onClose();
      }}
    />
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
  // One that was answered here stays where it was until the panel is left. One the list no longer holds for another reason goes.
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
  const list = standing(seen, prompts.list, (one) => one.id, (id) => answered[id] !== undefined);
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
  const { m } = useLook();
  const page = useDayPage();
  const { say, shut } = page;
  const since = useSince(page);
  const { markAll, list } = since;
  return (
    <Panel
      open
      onClose={shut}
      title={say.foot.since}
      foot={
        markAll.offered && list.data?.lines.length ? (
          <Second onPress={markAll.run} waiting={markAll.waiting}>
            {m.since.markAll}
          </Second>
        ) : undefined
      }
    >
      <SinceLines of={since} label={say.foot.since} />
    </Panel>
  );
}

/** The lines of one project, and what is left out of them. */
export function SinceLines({ of: { list, first, follow, markAll }, label }: { of: ReturnType<typeof useSince>; label: string }) {
  const { locale, m } = useLook();
  const [all, setAll] = useState(false);
  const rest = useRest();
  const words = m.since;
  const view = list.data;
  const lines = view?.lines ?? [];
  const { shown, more } = shownLines(lines, all);
  return (
    <>
      {list.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 4 }]} />
      ) : list.isError && !view ? (
        <NotLoaded error={list.error} onRetry={() => void list.refetch()} />
      ) : view && shown.length ? (
        <Rows label={label}>
          {shown.map((line) => {
            const { text, detail } = lineWords(locale, line, view.timeZone);
            return <Row key={line.id} landing={`since:${line.id}`} name={<Words weight="500">{text}</Words>} note={detail} open={{ onPress: () => follow(line) }} />;
          })}
        </Rows>
      ) : (
        <Words>{first ? words.firstVisit : words.nothingNew}</Words>
      )}
      {more ? <Act onPress={() => rest(`since:${lines[shown.length]!.id}`, () => setAll(true))}>{words.showEarlier}</Act> : null}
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
    </>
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
  const atPress = useGoOn();
  const w = say.meeting;
  const form = useForm('meeting', null, { who: 'client' as MeetingWith, company: null as string | null, typed: null as string | null, title: '' });
  const { who, company, typed, title } = form.written;
  const briefs = useQuery(trpc.briefs.list.queryOptions({ projectId }));
  const companies = (day.work.data?.parties ?? []).filter((p) => p.kind === who);
  const asked = who === 'client' || who === 'vendor';
  const party = asked ? (companies.find((p) => p.id === company) ?? (companies.length === 1 ? companies[0]! : null)) : null;
  const next = day.calendar?.nextWorkday(today) ?? today;
  const on = typed === null ? next : parseDay(typed);
  const taken = on !== null && (briefs.data ?? []).some((b) => b.meetsOn === on);
  const create = useMutation({
    mutationFn: (meetsOn: string) => client.briefs.create.mutate({ projectId, with: who, partyId: party?.id ?? null, meetsOn, title: title.trim() || null, language: locale }).then((made) => (form.done(), made)),
    meta: { saysWhy: true },
    onMutate: atPress,
    onSuccess: async ({ id }, _day, goOn) => {
      await qc.invalidateQueries(trpc.briefs.pathFilter());
      goOn(() => {
        shut();
        router.push(`/today/brief/${id}`);
      }, madeWords(locale).brief);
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
        <Brought of={form} />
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
              onAnswer={(id) => form.set({ who: id, company: null })}
            />
          }
        />
        {asked && companies.length > 1 ? (
          <Question id="party" title={w.party} size="name" state="open" answers={<Answers label={w.party} answers={companies.map((p) => ({ id: p.id, words: p.name }))} chosen={party?.id ?? null} onAnswer={(id) => form.set({ company: id })} />} />
        ) : asked && day.work.data && !companies.length ? (
          <Words as="note">{m.brief.noParty}</Words>
        ) : null}
        <Field
          label={w.day}
          value={typed ?? formatDate(locale, next, 'long')}
          onChange={(day) => form.set({ typed: day })}
          help={on === null ? w.example : [typed === null ? null : formatDate(locale, on, 'full'), taken ? w.has : null].filter(Boolean).join(' · ') || undefined}
        />
        <Field label={w.name} value={title} onChange={(name) => form.set({ title: name })} />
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
