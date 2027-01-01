import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { ENTRY_STATUSES_3B, type RaidKind } from '@almodeer/domain';
import { deliveredText, formatDate, headlines, interpolate, sourceLabel, type RiskPageWords } from '@almodeer/i18n';
import { DayRuler, Face, RatingPick, RatingSquare, type Grade, type RatingSoFar } from '../../drawings';
import { Brought } from '../../drafts/Brought';
import { useDraft } from '../../drafts/useDraft';
import { Act, Answers, Done, Facts, Quote, Reason, Row, Rows, Second, useLook, useTell, Words } from '../../kit';
import { KNOWLEDGE_HOME } from '../../knowledge/place';
import { own } from '../../knowledge/words';
import { clauseSource } from '../../contract/clauses';
import { calendarOf, lastDay } from '../../commitments/page/useSayWhen';
import { useTRPC } from '../../lib/trpc';
import { PAGE_HREF } from '../../shell/nav';
import { useMessageDates, useNextReport, type Entry, type EntryDetail } from '../data';
import { personWord, statusWord } from '../words';
import { Failed, Part, Written } from './Part';
import type { EntryChanges, LogPage } from './useLog';
import { useKept } from './useKept';
import { ANSWERS, cameOf, DATE_FIELD, lacksWho, ownDate, questionName, questionsOf, reviewAfter, sourcesOf, tasksOf, tiedEntries, told, type AnswerSaid, type EntryDate } from './view';
import { personOf } from './who';

interface Of {
  page: LogPage;
  e: Entry;
  w: RiskPageWords;
}
interface Changing extends Of {
  changes: EntryChanges;
}

/** Who answers for it and what they do about it, with the first sign to look for. */
export function Does({ page, e, w, onGive }: Of & { /** Left out where the page's own action already asks for it. */ onGive: (() => void) | null }) {
  const { m, locale } = useLook();
  const p = m.registerPages;
  const kind = e.kind as RaidKind;
  const lacks = lacksWho(e);
  const who = kind === 'assumption' ? (e.verifier ?? e.owner) : e.owner;
  const party = page.parties.find((x) => x.id === (e.fields as { onPartyId?: string | null }).onPartyId);
  const does =
    kind === 'risk' ? (told(e, 'response') ?? w.noResponse) : kind === 'issue' ? (told(e, 'action') ?? w.noAction) : kind === 'assumption' ? null : w.waitsOn((e.fields as { direction?: string }).direction === 'they_wait' ? 'they_wait' : 'we_wait', e.onPerson?.name ?? party?.name ?? null);
  const written = kind === 'risk' ? told(e, 'response') : kind === 'issue' ? told(e, 'action') : null;
  const named = who ? personWord({ m, locale }, who) : null;
  const more: [string, string | null][] =
    kind === 'risk'
      ? [
          [w.sign, told(e, 'earlySign')],
          [p.fields.cause, told(e, 'cause')],
          [p.fields.effect, told(e, 'effect')],
        ]
      : kind === 'issue'
        ? [[p.fields.issueImpact, told(e, 'impact')]]
        : kind === 'assumption'
          ? [[p.fields.restsOn, told(e, 'restsOn')]]
          : [[p.fields.needed, told(e, 'needed')]];
  // The heading over who can check it has said so.
  const role = named ? (kind === 'assumption' && e.verifier ? w.people([named]) : w.ownerOf(named)) : w.lacks[lacks ?? (kind === 'assumption' ? 'verifier' : 'owner')];
  return (
    <Part title={kind === 'assumption' && !e.verifier && e.owner ? w.does.watched : w.does[kind]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
        {who ? <Face size="medium" {...personOf(page, who)} /> : <Face size="medium" side="none" />}
        <View style={{ flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' }}>
          {does ? (
            <Words weight="500" record={written ? 'whole' : undefined} tone={written || kind === 'dependency' ? 'ink' : 'mute'}>
              {does}
            </Words>
          ) : null}
          <Words as={does ? 'note' : 'body'} tone={does ? 'mute' : 'ink'} style={does ? { marginTop: 2 } : undefined}>
            {role}
          </Words>
        </View>
      </View>
      {lacks && onGive && page.edits && e.state === 'confirmed' ? (
        <View style={{ marginTop: 8, alignItems: 'flex-start' }}>
          <Act small onPress={onGive} landing={`who:${e.id}`}>
            {lacks === 'verifier' ? w.giveChecker : w.giveOwner}
          </Act>
        </View>
      ) : null}
      {[...more, [w.record.about, e.description] as [string, string | null], [p.form.named, e.named.length ? w.people(e.named.map((n) => personWord({ m, locale }, n))) : null] as [string, string | null]].map(([label, words]) =>
        words ? (
          <Written key={label} label={label}>
            {words}
          </Written>
        ) : null,
      )}
    </Part>
  );
}

const WORD_OF: Record<AnswerSaid, 'stillLikely' | 'happened' | 'closed' | 'resolved' | 'verified' | 'provedWrong' | 'met' | 'dropped'> = {
  still: 'stillLikely', happened: 'happened', closed: 'closed', resolved: 'resolved', confirmed: 'verified', proved_wrong: 'provedWrong', met: 'met', dropped: 'dropped',
};

/** What was said of an entry on this visit; the answer stands in the question's place, with the way back where there is one. */
export type SaidNow = AnswerSaid | 'open';

/** Where it stands today, in one press by its owner or a manager. `asked` where the page's own headline asks it: the answers then stand under that and need no heading. */
export function Stands({ page, e, w, changes, said, onSaid, became = null, asked = false }: Changing & { said: SaidNow | null; onSaid: (said: SaidNow | null) => void; /** The draft that came of its answer, which still waits for the managers. */ became?: { onOpen: () => void } | null; asked?: boolean }) {
  const { m, locale, layout } = useLook();
  const tell = useTell();
  const kind = e.kind as RaidKind;
  const [asking, setAsking] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const risk = kind === 'risk' && e.open;
  // The managers read the plan of the reports; an owner on the team reads only the next one's date.
  const dates = useMessageDates(risk);
  const next = useNextReport(risk && !page.manages);
  const report = (page.manages ? dates.data?.nextReport : next.data?.on) ?? null;
  const { today } = page.log;
  const status = changes.status;
  const mine = status.variables?.of.id === e.id;
  const does = m.registerPages.tap;
  const word = statusWord({ m, locale }, e.kind, e.status);
  const giving = kind === 'dependency' && (e.fields as { direction?: string }).direction === 'they_wait';
  const words = (of: SaidNow) => (of === 'met' && giving ? w.said.given : w.said[of]);
  const say = (of: SaidNow, on: string | null = null) =>
    status.mutate(
      { of: e, status: of === 'still' ? null : of === 'open' ? ENTRY_STATUSES_3B[kind][0]! : of, reviewOn: on },
      {
        onSuccess: () => {
          setAsking(false);
          onSaid(of === 'open' ? null : of);
          tell(words(of));
        },
      },
    );
  const answer = (id: AnswerSaid) => {
    if (status.isPending) return;
    if (id !== 'still') return say(id);
    const on = reviewAfter(e, report, today);
    if (on) return say('still', on);
    setAsking(true);
  };
  const note = useDraft('entryNote', e.id, '');
  const answers = ANSWERS[kind].map((id) => ({ id: id as AnswerSaid, words: does[WORD_OF[id]] }));
  const calendar = page.plan?.calendar;
  let body: ReactNode;
  if (!e.canSetStatus && e.open) return null;
  if (said || !e.open)
    body = (
      <>
        {said ? (
          <Done words={words(said)} landing={`stands:${e.id}`} {...(said === 'still' ? null : { undo: () => say('open') })} />
        ) : (
          <View style={{ alignItems: 'flex-start', gap: 4 }}>
            <Words>{e.closedOn ? w.closedAs(e.status, e.closedOn) : word}</Words>
            {became ? (
              <Act small onPress={became.onOpen}>
                {w.becameIssue}
              </Act>
            ) : null}
            {e.canSetStatus ? (
              <Act small onPress={() => say('open')} landing={`stands:${e.id}`}>
                {does.reopen}
              </Act>
            ) : null}
          </View>
        )}
        {said ? (
          <View style={{ marginTop: 14, gap: 8 }}>
            <Brought of={note} />
            <Reason key={`${e.id}:${said}`} typed={note} label={w.note.label} help={w.note.help} kept={status.isSuccess && mine ? (status.variables?.note ?? null) : null} saving={status.isPending} onSave={(words) => void status.mutateAsync({ of: e, status: said === 'still' ? null : e.status, note: words }).then(note.letGo, () => undefined)} />
          </View>
        ) : null}
      </>
    );
  else
    body = (
      <>
        {answers.length > 1 ? (
          <Answers label={asked ? headlines.risks.held({ locale, today }).lines.join(' ') : w.stands} answers={answers} chosen={asking ? 'still' : null} onAnswer={answer} />
        ) : (
          <View style={{ alignItems: 'flex-start', gap: 12 }}>
            {/* One thing to press is no list of answers, so how it stands is said beside what changes it. */}
            <Words>{word}</Words>
            <Second onPress={() => answer(answers[0]!.id)} waiting={status.isPending} landing={`stands:${e.id}`}>
              {answers[0]!.words}
            </Second>
          </View>
        )}
        {risk && report && !asking ? (
          <Words as="note" tone="mute" style={{ marginTop: 8 }}>
            {interpolate(w.stillMoves, { date: w.day(report) })}
          </Words>
        ) : null}
        {asking ? (
          <View style={{ marginTop: 20 }}>
            <Words weight="600">{w.stillAsks}</Words>
            <View style={{ marginTop: 8 }}>
              <DayRuler today={today} value={day} onChange={setDay} label={w.stillAsks} last={lastDay(today)} calendar={calendar ? calendarOf(calendar.workingWeekdays, calendar.holidays) : EVERY_DAY} notes={[]} />
            </View>
            <View style={{ marginTop: 12, alignItems: 'flex-start' }}>
              <Second onPress={() => day && say('still', day)} waiting={status.isPending}>
                {does.record}
              </Second>
            </View>
          </View>
        ) : null}
      </>
    );
  const all = (
    <>
      {body}
      <Failed error={mine ? status.error : null} w={w} />
    </>
  );
  return asked ? <View style={{ marginTop: layout === 'phone' ? 16 : 22 }}>{all}</View> : <Part title={w.stands}>{all}</Part>;
}

const REHEARSAL = '/plan/rehearsal';
const EVERY_DAY = { isWorkday: () => true };

/** How likely it is and how much it would hurt, rated on the square. Someone who can't change it reads it. */
export function Rated({ page, e, w, changes }: Changing) {
  const { m } = useLook();
  const { likelihood, impact } = e.fields as { likelihood: number | string | null; impact: number | string | null };
  const grade = (of: number | string | null) => (typeof of === 'number' ? (of as Grade) : null);
  const saved: RatingSoFar = { likelihood: grade(likelihood), impact: grade(impact) };
  const kept = useKept<RatingSoFar>(saved, (value) => (value.likelihood && value.impact ? changes.correct.mutateAsync({ of: e, fields: { likelihood: value.likelihood, impact: value.impact } }) : Promise.resolve()));
  const { value, set } = kept;
  // A rating carried over on three levels keeps its words until someone rates it on the square.
  const level = (of: number | string | null) => (typeof of === 'string' ? (m.plans.levels[of as keyof typeof m.plans.levels] ?? of) : m.registerPages.form.none);
  const three = typeof likelihood === 'string' || typeof impact === 'string';
  const both = value.likelihood && value.impact ? { likelihood: value.likelihood, impact: value.impact } : null;
  const edits = page.edits && e.open;
  const unrated = !(saved.likelihood && saved.impact);
  return (
    <Part title={w.rating.title}>
      {unrated ? (
        <Words tone="mute" style={{ marginBottom: edits ? 14 : 0 }}>
          {three ? interpolate(w.rating.three, { likelihood: level(likelihood), impact: level(impact) }) : w.rating.none}
        </Words>
      ) : null}
      {unrated && edits ? <RatingPick value={value} onChange={set} /> : both ? <RatingSquare value={both} {...(edits ? { onChange: set } : null)} /> : null}
      <Failed error={kept.error} w={w} />
    </Part>
  );
}

/** The day it is looked at again, checked by or needed by, pulled along the ruler. */
export function Dated({ page, e, date, w, changes }: Changing & { date: EntryDate }) {
  const { today } = page.log;
  const kind = e.kind as RaidKind;
  const dates = useMessageDates(page.edits && kind === 'risk');
  const kept = useKept<string | null>(ownDate(e), (on) => {
    const field = DATE_FIELD[kind];
    return changes.correct.mutateAsync(field ? { of: e, fields: { [field]: on } } : { of: e, entry: { reviewOn: on } });
  });
  const title = kind === 'assumption' ? w.date.check : kind === 'dependency' ? ((e.fields as { direction?: string }).direction === 'they_wait' ? w.date.give : w.date.need) : w.date.review;
  const past = !!kept.value && kept.value <= today;
  const report = dates.data?.nextReport;
  const calendar = page.plan?.calendar;
  if (!page.edits || !e.open)
    return kept.value ? (
      <Part title={title}>
        <Words as="title">{w.day(kept.value)}</Words>
      </Part>
    ) : null;
  return (
    <Part title={title}>
      <DayRuler
        today={today}
        value={past ? null : kept.value}
        {...(past ? { was: { on: kept.value!, words: kept.value === today ? w.when(today) : w.date.passed } } : null)}
        onChange={kept.set}
        {...(kept.value ? { onClear: () => kept.set(null) } : null)}
        label={title}
        last={lastDay(today)}
        calendar={calendar ? calendarOf(calendar.workingWeekdays, calendar.holidays) : EVERY_DAY}
        notes={[
          ...(date.by?.dueOn && date.by.dueOn > today ? [{ on: date.by.dueOn, words: w.needed }] : []),
          ...(report && report > today && report !== date.by?.dueOn ? [{ on: report, words: w.report }] : []),
        ]}
      />
      <Failed error={kept.error} w={w} />
    </Part>
  );
}

/** What it is tied to: entries, the work it touches, a question the contract leaves open, a way to fail from the rehearsal. */
export function Tied({ page, e, w, onOpen, onTask }: Of & { onOpen: (id: string) => void; onTask: ((id: string) => void) | null }) {
  const { m, locale } = useLook();
  const { log } = page;
  const others = tiedEntries(e, log);
  const tasks = tasksOf(e, log.links);
  const questions = questionsOf(e, log);
  const ways = questions.flatMap((q) => q.ways);
  if (!others.length && !tasks.length && !questions.length) return null;
  const kinds = m.registerPages.kinds;
  return (
    <Part title={w.tied.title}>
      <Rows>
        {others.map((x) => {
          const came = cameOf(e, x, log.links);
          const as = w.tiedAs(kinds[x.kind], { lacks: lacksWho(x), owner: x.open ? ((x.kind === 'assumption' ? x.verifier : null) ?? x.owner)?.name ?? null : null, status: statusWord({ m, locale }, x.kind, x.status) });
          return <Row key={x.id} name={x.title} plain note={came ? <Facts of={[w.tied[came], as]} /> : as} open={{ onPress: () => onOpen(x.id) }} caret />;
        })}
        {tasks.map((t) => {
          const at = page.plan?.tasks.find((x) => x.id === t.id);
          // What it does to the work, while it stands open: said here from the work's own side.
          const touches = e.open ? w.tied.task[e.kind as RaidKind] : null;
          const stands = at?.delivered ? deliveredText(locale, at.delivered, { length: 'medium' }) : w.taskDue(at ?? { due: null }, at?.deadlines[1]?.date ?? null);
          return <Row key={t.id} name={at?.name ?? t.name} plain note={<Facts of={[touches, stands]} />} {...(onTask && at ? { open: { onPress: () => onTask(t.id) }, caret: true } : null)} />;
        })}
        {questions.map((q) => (
          <Row key={q.key} name={questionName(q)} plain note={w.questionFor(page.asked?.for?.person?.name ?? null)} open={{ href: PAGE_HREF.contract }} caret />
        ))}
        {ways.map((way) => (
          <Row key={way.id} name={way.title} plain note={w.tied.way} open={{ href: REHEARSAL }} caret />
        ))}
      </Rows>
    </Part>
  );
}

/** Where it comes from: the contract's own words, a check-in, an earlier project's lesson, and the days of its own history. */
export function Record({ page, e, detail, w }: Of & { detail: EntryDetail | undefined }) {
  const { m, locale } = useLook();
  const trpc = useTRPC();
  const origin = useQuery(trpc.lessons.riskOrigin.queryOptions({ riskId: e.id }, { enabled: page.manages && e.kind === 'risk' }));
  const p = m.registerPages.sheet;
  const quotes = detail?.quotes ?? [];
  const sources = sourcesOf(e, page.log);
  const feminine = e.kind === 'issue' || e.kind === 'dependency';
  const facts = [
    interpolate(feminine ? p.raisedOnFeminine : p.raisedOn, { date: formatDate(locale, e.raisedOn, 'long') }),
    e.lastReviewedOn ? interpolate(w.record.reviewed, { date: formatDate(locale, e.lastReviewedOn, 'long') }) : null,
    e.closedOn && e.open === false ? interpolate(w.record.closed, { date: formatDate(locale, e.closedOn, 'long') }) : null,
    detail?.checkin ? interpolate(w.record.checkin, { name: w.person(detail.checkin.person ?? ''), date: formatDate(locale, detail.checkin.checkedOn, 'long') }) : null,
    page.manages && e.sharing === 'external_safe' ? w.record.external : null,
  ].filter((x): x is string => !!x);
  return (
    <Part title={w.record.title}>
      {quotes.map((q) => {
        const source = clauseSource(locale, { documentId: q.documentId, passageId: q.passageId, documentTitle: q.documentTitle, clause: q.clauseRef, quote: q.quote });
        return (
          <View key={q.citationId} style={{ marginBottom: 12, maxWidth: 640 }}>
            <Quote of={{ before: '', key: q.quote, after: '', language: /[\u0600-\u06ff]/.test(q.quote) ? 'ar' : 'en' }} {...(source ? { source } : null)} />
          </View>
        );
      })}
      {sources.length ? (
        <View style={{ marginBottom: 8 }}>
          {sources.map((r) => (
            <Words key={`${r.kind}${r.id}`} record>
              {sourceLabel(locale, r)}
            </Words>
          ))}
        </View>
      ) : null}
      {origin.data ? (
        <View style={{ marginBottom: 10, alignItems: 'flex-start' }}>
          <Words as="note" tone="mute">
            {interpolate(w.record.lesson, { project: own(locale, origin.data.projectName) })}
          </Words>
          <Act href={`${KNOWLEDGE_HOME}/lessons/${origin.data.lessonId}`}>{own(locale, origin.data.title)}</Act>
        </View>
      ) : null}
      <Facts of={facts} />
      {e.note ? (
        <Words record="whole" style={{ marginTop: 10 }}>
          {e.note}
        </Words>
      ) : null}
    </Part>
  );
}
