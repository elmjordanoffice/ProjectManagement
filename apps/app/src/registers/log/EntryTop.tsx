import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { calendarDaysBetween, type RaidKind } from '@almodeer/domain';
import { dependencyLetter, headlines, interpolate, isolate, isolateName, questionLetter, type RiskPageWords } from '@almodeer/i18n';
import { Countdown, Wait } from '../../drawings';
import { Act, Acts, Go, LargeThing, Loading, Menu, Target, Tool, useLook, Words, type Person } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { askQuestion, type OpenQuestion } from '../../matters/questions';
import { Clause } from '../../contract/clauses';
import { useLetter } from '../../matters/letter';
import { calendarOf } from '../../commitments/page/useSayWhen';
import { useSession } from '../../state/session';
import { DotsThreeIcon } from '../../ui/icons';
import { comesLater, type ComesLater } from '../../whatIf/comesLater';
import type { Entry } from '../data';
import { ByDeputy, Failed } from './Part';
import type { EntryChanges, LogPage } from './useLog';
import { aheadOf, lacksWho, questionsOf, tasksOf, weWait, type EntryDate } from './view';
import { sideOf } from './who';
import { initialsOf } from '../../ui/initials';

interface Top {
  page: LogPage;
  e: Entry;
  date: EntryDate;
  w: RiskPageWords;
}

/** What an answer that takes as long as last time does, from the rehearsal's own reading of an earlier project. Null while nobody but a manager could see it, or nothing waits. */
export function useComesLater({ page, e, date }: Top): { of: ComesLater | null; lesson: { id: string; project: string } | null; loading: boolean } {
  const trpc = useTRPC();
  const { project } = useSession();
  const waited = date.by ?? (e.open && e.state === 'confirmed' && weWait(e) ? e : null);
  const ties = waited ? tasksOf(waited, page.log.links).length > 0 : false;
  const asks = page.manages && !!project && ties && !!waited?.dueOn && waited.dueOn >= page.log.today;
  const plan = useQuery(trpc.whatIf.get.queryOptions({ projectId: project?.id ?? '', id: null }, { enabled: asks }));
  const room = useQuery(trpc.rehearsal.get.queryOptions({ projectId: project?.id ?? '', rehearsalId: null }, { enabled: asks }));
  if (!asks || !waited) return { of: null, lesson: null, loading: false };
  if (plan.isPending || room.isPending) return { of: null, lesson: null, loading: true };
  const rehearsal = room.data?.rehearsal;
  const way = rehearsal?.ways.find((x) => x.tryChange?.kind === 'dependency' && 'entryId' in x.tryChange && x.tryChange.entryId === waited.id && 'on' in x.tryChange && !!x.tryChange.on && x.tryChange.on > waited.dueOn!);
  const sign = rehearsal?.signs.find((s) => s.key === 'lesson_offered' && way?.signs.includes(s.ref));
  const source = sign?.sources.find((s) => s.kind === 'lesson');
  return {
    of: plan.data ? comesLater(plan.data.plan, waited.id, (way?.tryChange as { on?: string } | null | undefined)?.on ?? null) : null,
    lesson: source?.id ? { id: source.id, project: source.label } : null,
    loading: false,
  };
}

/** What stands over an open entry: what it is, how long is left to its date, what waiting does, and the one thing to do about it. */
export function EntryTop({ page, e, date, w, changes, onGive, onAside, menu }: Top & { changes: EntryChanges; onGive: () => void; onAside: () => void; menu: Parameters<typeof Menu>[0]['groups'] }) {
  const { locale, layout } = useLook();
  const phone = layout === 'phone';
  const kind = e.kind as RaidKind;
  const draft = e.state === 'draft';
  const ahead = aheadOf(e, date, page.log.today);
  const wait = useComesLater({ page, e, date, w });
  const again = wait.of?.again ? w.again({ days: wait.of.again.waited, task: wait.of.task.name, now: wait.of.inTime.work[1], then: wait.of.again.work[1], goLive: wait.of.goLive }) : null;
  const task = tasksOf(e, page.log.links)[0]?.name ?? null;
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: phone ? 36 : 44 }}>
        <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
          {draft ? w.unconfirmed[kind] : w.about(kind, e.label, e.raisedOn)}
        </Words>
        {menu.length ? (
          <View style={{ marginEnd: -10 }}>
            <Menu button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} label={w.more} groups={menu} />
          </View>
        ) : null}
      </View>
      {ahead ? (
        <>
          <Words as="name" record="whole" style={{ maxWidth: 560 }}>
            {e.title}
          </Words>
          <View style={{ marginTop: phone ? 10 : 20 }}>
            <LargeThing says={headlines.risks[ahead.form]({ locale, today: page.log.today }, { n: ahead.n })} />
          </View>
        </>
      ) : (
        <Words as="title" heading={1} landing record="whole" style={{ maxWidth: 720 }}>
          {e.title}
        </Words>
      )}
      <Told date={date} e={e} w={w} task={task} proof={date.by ? questionsOf(date.by, page.log)[0] : undefined} today={page.log.today} again={phone ? null : again} large={!!ahead} />
      <Drawn page={page} e={e} date={date} w={w} wait={wait} near={!!ahead} />
      {draft ? <Confirming e={e} w={w} edits={page.edits} changes={changes} onAside={onAside} /> : <Doing page={page} e={e} date={date} w={w} onGive={onGive} />}
      {phone && again ? <Words style={{ marginTop: 14 }}>{again}</Words> : null}
    </>
  );
}

/** The line under the large thing: what the date is for, in the record's words, and what rests on it. */
function Told({ e, date, w, task, proof, today, again, large }: { e: Entry; proof: OpenQuestion | undefined; date: EntryDate; w: RiskPageWords; task: string | null; today: string; again: string | null; large: boolean }) {
  const { layout } = useLook();
  const past = !!date.on && date.on < today;
  const day = date.on ? w.day(date.on) : '';
  const said: ReactNode[] = [];
  /** Where the contract asks for what this waits for. */
  const quote = proof?.quotes[0];
  const record = (words: string) => <Words key={words} record>{isolate(words)}</Words>;
  if (e.state === 'draft') return null;
  if (!e.open) return null;
  if (e.asksIfHeld) said.push(w.ahead.held);
  else if (date.on && date.for === 'act' && date.by) said.push(interpolate(w.ahead[past ? 'wasBy' : 'by'], { date: day }), ' ', record(date.by.title), <Clause key="clause" at={quote} />);
  else if (date.on && date.for !== 'act') said.push(interpolate(w.ahead[({ review: past ? 'wasReview' : 'review', check: past ? 'wasCheck' : 'check', need: past ? 'wasNeed' : 'need', give: past ? 'wasGive' : 'give' } as const)[date.for]], { date: day }));
  if (!again && task && (e.kind === 'assumption' || e.kind === 'dependency')) said.push(said.length ? ' ' : '', e.kind === 'assumption' ? w.ahead.rests : w.ahead.waits, ' ', record(task));
  if (again) said.push(' ', again);
  if (!said.length) return null;
  return (
    <Words tone="mute" style={{ marginTop: large ? 6 : layout === 'phone' ? 8 : 10, maxWidth: 640 }}>
      {said}
    </Words>
  );
}

/** What the wait does to the work behind it, or the days to a date that is near. Nothing for a date that has passed or is far. */
function Drawn({ page, e, date, w, wait, near }: Top & { wait: ReturnType<typeof useComesLater>; near: boolean }) {
  const { c, layout } = useLook();
  const { today } = page.log;
  if (!near || !date.on || date.on <= today || e.state === 'draft') return null;
  const at = { marginTop: layout === 'phone' ? 16 : 26 };
  if (wait.loading)
    return (
      <View style={at}>
        <Loading blocks={[{ kind: 'drawing', height: 280 }]} />
      </View>
    );
  const { of, lesson } = wait;
  if (of) {
    const task = page.plan?.tasks.find((t) => t.id === of.task.id);
    const idle = (work: readonly [string, string], from: string) => (work[0] > from ? { over: [from, work[0]] as const, words: w.startsOn(work[0]) } : null);
    return (
      <View style={at}>
        <Wait
          today={today}
          what={of.task.name}
          due={task?.due ?? of.inTime.work[1]}
          rows={[
            { id: 'time', words: w.onTime(of.neededBy), idle: idle(of.inTime.work, of.neededBy), work: { over: of.inTime.work, days: of.inTime.days } },
            ...(of.again
              ? [
                  {
                    id: 'again',
                    words: w.takesAgain(of.again.waited),
                    source: lesson ? (
                      <Target to={{ href: `/knowledge/lessons/${lesson.id}` }} aria-label={interpolate(w.record.lesson, { project: lesson.project })} hitSlop={13} style={{ borderRadius: 6 }}>
                        <Words as="small" tone="mute" record style={{ borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: c.control }}>
                          {lesson.project}
                        </Words>
                      </Target>
                    ) : undefined,
                    wait: { over: [of.neededBy, of.again.comes] as const, words: w.longAlone(of.again.waited) },
                    idle: idle(of.again.work, of.again.comes),
                    work: { over: of.again.work, days: of.again.days },
                  },
                ]
              : []),
          ]}
        />
      </View>
    );
  }
  if (!page.plan || calendarDaysBetween(today, date.on) < 2) return null;
  const { workingWeekdays, holidays } = page.plan.calendar;
  return (
    <View style={at}>
      <Countdown today={today} until={date.on} calendar={calendarOf(workingWeekdays, holidays)} notes={[]} />
    </View>
  );
}

/** A draft waits for a person: nothing counts before that. */
function Confirming({ e, w, edits, changes, onAside }: { e: Entry; w: RiskPageWords; edits: boolean; changes: EntryChanges; onAside: () => void }) {
  const { layout } = useLook();
  const wide = layout === 'phone';
  const failed = changes.confirm.variables?.of.id === e.id ? changes.confirm.error : null;
  return (
    <View style={{ marginTop: wide ? 16 : 20 }}>
      {e.why ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'baseline', marginBottom: wide ? 16 : 20 }}>
          {e.origin === 'deputy' ? <ByDeputy /> : null}
          <Words as="note" tone="mute" style={{ flexShrink: 1, maxWidth: 600 }}>
            {`${w.record.why}: `}
            <Words record="whole">{e.why}</Words>
          </Words>
        </View>
      ) : null}
      {edits ? (
        <Acts>
          <Go wide={wide} waiting={changes.confirm.isPending} onPress={() => changes.confirm.mutate({ of: e })} landing={`confirm:${e.id}`}>
            {w.confirm}
          </Go>
          <Act onPress={onAside}>{w.notThis}</Act>
        </Acts>
      ) : null}
      <Failed error={failed} w={w} />
    </View>
  );
}

/** What an entry waits for from someone, and the question that would settle it. */
export function askedOf({ page, e, date }: Pick<Top, 'page' | 'e' | 'date'>): { waited: Entry | null; question: OpenQuestion | undefined } {
  return { waited: date.by ?? (weWait(e) ? e : null), question: questionsOf(e, page.log)[0] ?? (date.by ? questionsOf(date.by, page.log)[0] : undefined) };
}

/** The one thing to do about an entry: ask whoever we wait on, or say who answers for it. */
function Doing({ page, e, date, w, onGive }: Top & { onGive: () => void }) {
  const { layout } = useLook();
  if (!page.edits || !e.open) return null;
  const { waited, question } = askedOf({ page, e, date });
  const at = { marginTop: layout === 'phone' ? 16 : 22 };
  if (question || waited)
    return (
      <View style={at}>
        <Ask page={page} e={waited ?? e} w={w} question={question} />
      </View>
    );
  const lacks = lacksWho(e);
  return lacks ? (
    <View style={at}>
      <Go wide={layout === 'phone'} onPress={onGive} landing={`give:${e.id}`}>
        {lacks === 'verifier' ? w.giveChecker : w.giveOwner}
      </Go>
    </View>
  ) : null;
}

/** The message that ends the wait: the question the contract leaves open, or what the dependency still waits for. Code writes it from the record; the person reads it, changes it and sends it. */
function Ask({ page, e, w, question }: { page: LogPage; e: Entry; w: RiskPageWords; question: ReturnType<typeof questionsOf>[number] | undefined }) {
  const { locale, layout } = useLook();
  const { today } = page.log;
  const party = page.parties.find((p) => p.id === (e.fields as { onPartyId?: string | null }).onPartyId);
  const client = question || !party || party.kind === 'client';
  const person = e.onPerson?.name ?? (client ? (page.asked?.for?.person?.name ?? null) : null);
  const called = person ?? (client ? (page.asked?.for?.partyName ?? w.message.who) : party!.name);
  const to: Person = { name: called, initials: initialsOf(called), side: client ? 'client' : sideOf(party!.kind) };
  const language = (question ?? page.log.questions[0])?.quotes[0]?.language ?? locale;
  const letter = question
    ? questionLetter(language, today, person, [askQuestion(language, today, question, { missing: [], nameOf: (id) => page.plan?.tasks.find((t) => t.id === id)?.name ?? null }).words])
    : dependencyLetter(language, today, person, { title: e.title, neededBy: e.dueOn, task: tasksOf(e, page.log.links)[0]?.name ?? null });
  const { button, panel } = useLetter(`entry:${question?.key ?? e.id}`, { to, language, ...letter });
  const phone = layout === 'phone';
  return (
    <>
      <View style={phone ? { gap: 10 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 }}>
        {button({ as: 'go', wide: phone, name: person || !client ? w.messageTo(person ?? isolateName(locale, called)) : w.message.client })}
        <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
          {w.message.how}
        </Words>
      </View>
      {panel}
    </>
  );
}
