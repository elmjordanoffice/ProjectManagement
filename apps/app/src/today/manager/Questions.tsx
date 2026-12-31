import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import type { TileSize } from '@almodeer/tokens';
import type { Matter, OpenQuestion } from '@almodeer/domain';
import { isolate, slipDue } from '@almodeer/i18n';
import { Brought } from '../../drafts/Brought';
import { useForm } from '../../drafts/useDraft';
import { TwoWaits } from '../../drawings';
import { NO_WORDS } from '../../matters/questions';
import { Act, Acts, AnswerPills, Answers, CardStack, Choices, Field, LeadFoot, LeadLine, MessageButton, NotSaved, Panel, Question, Quote, Second, SourceLink, Third, Tile, useLook, Words, type Source, type StackCard } from '../../kit';
import { faceOf } from '../faces';
import type { Answered } from '../dayData';
import { useDayPage, useSays } from '../day';
import { HandEnds, scope } from '../hand/Parts';
import { leaving } from '../leave';
import { spoken } from '../says';
import { askedAs, daysUntil, givenAnswers, neededOf, questionTitle, questionText, sourcesOf, type GivenAnswer } from './asking';

export type QuestionsMatter = Extract<Matter, { kind: 'questions' }>;

/** Adding a document, with its form open. */
const ADD_DOCUMENT = '/plan/documents?add=1';

/** The rhythms the contract gives, each with the clause that asks for it. */
function Rhythms({ of }: { of: readonly Source[] }) {
  const { say } = useDayPage();
  const [two, month] = of;
  return (
    <>
      {say.questions.rhythmTwo} <SourceLink source={two!} />
      {month ? (
        <>
          {' '}
          {say.questions.rhythmMonth} <SourceLink source={month} />
        </>
      ) : null}
    </>
  );
}

/** Gives a question the answer that was pressed: one the contract holds, a yes, "Not yet", or the way to answer it in words or with a file. */
function useAnswers(): (q: OpenQuestion, id: string) => void {
  const { locale } = useLook();
  const router = useRouter();
  const { acts, open, say, visit } = useDayPage();
  const give = useGive();
  return (q, id) => {
    if (id === 'write') return open({ write: q.key });
    if (id === 'add') return router.push(ADD_DOCUMENT);
    if (id === 'yes') return give(q, id, { words: say.questions.yes, met: true });
    if (id === 'not_yet') {
      return void visit.act(
        q.key,
        async () => {
          await acts.notYet(q, `${questionText(say, q)} ${say.questions.notYet}`);
          return { words: say.questions.notYetRecorded, still: true };
        },
        id,
      );
    }
    const { words, source, on } = givenAnswers(locale, say, q).find((g) => g.id === id)!;
    give(q, id, on ? { words: source ? `${words} (${source.label})` : words, on } : { words });
  };
}

function useGive(): (q: OpenQuestion, id: string, answer: Answered, sent?: () => void) => void {
  const { acts, say, visit } = useDayPage();
  return (q, id, answer, sent) =>
    void visit.act(
      q.key,
      async () => {
        await acts.answer(q, answer);
        sent?.();
        return { words: say.questions.recorded, kept: answer.words };
      },
      id,
    );
}

/** One question to the client, with the fact that makes it matter and its answers as the contract gives them. */
export function Asked({ q, level, writing = false, inHand = false }: { q: OpenQuestion; /** Its heading's, where nothing stands over the questions but the page's own. */ level?: 2; /** Its field is open already. */ writing?: boolean; /** In the dark tile, where its answers look as they do on the card it grew from. */ inHand?: boolean }) {
  const { locale } = useLook();
  const { day, shared, visit, say, today } = useDayPage();
  const answer = useAnswers();
  const { did, still, chosen, error } = visit.of(q.key);
  const as = askedAs(q);
  const title = questionTitle(locale, say, q);
  const needed = neededOf(say, q);
  const given = givenAnswers(locale, say, q);
  const [first] = sourcesOf(locale, q);
  const settled = did !== null && !still;

  /** The answer that was kept closed the question on the server, so another press changes nothing. */
  const press = (does: (id: string) => void) => (id: string) => {
    if (!settled) does(id);
  };
  const answered = press((id) => answer(q, id));
  const either = (two: { id: string; words: string }[]) => (inHand ? <AnswerPills close answers={two} chosen={chosen} onAnswer={answered} /> : <Answers label={title} answers={two} chosen={chosen} onAnswer={answered} />);
  let answers: ReactNode;
  if (as === 'dates') {
    answers = <Choices label={title} across chosen={chosen} onChoose={answered} choices={given.map((g) => ({ id: g.id, words: g.words, date: true, note: g.source?.label }))} />;
  } else if (as === 'rhythm') {
    answers = either(given.map(({ id, words }) => ({ id, words })));
  } else if (as === 'approval') {
    answers = either([
      { id: 'yes', words: say.questions.yes },
      { id: 'not_yet', words: say.questions.notYet },
    ]);
  } else {
    answers = <InWords q={q} file={as === 'file'} begun={writing} />;
  }

  const days = needed ? daysUntil(today, needed.on) : 0;
  const about = q.dated ? day.nameOf(q.dated.taskId) : null;
  // How long it has been waited for isn't said beside whoever is waited for.
  const quietly = shared && days < 0;
  const quote = as === 'file' || as === 'words' ? q.quotes[0] : undefined;
  const proof = quote ? (
    <View style={{ marginTop: 6 }}>
      <Quote of={{ before: '', key: quote.quote, after: '', language: quote.language }} source={first} />
    </View>
  ) : needed && !settled && quietly ? (
    <Words as="note" tone="mute" style={{ marginTop: 2 }}>
      {say.fill(say.source.needed, { date: say.date(needed.on) })} <SourceLink source={needed.source} />
    </Words>
  ) : needed && !settled ? (
    <View style={{ marginTop: 12 }}>
      <TwoWaits items={[{ id: 'left', days: Math.abs(days), ...say.left(days, needed.on), past: days < 0, source: <SourceLink source={needed.source} /> }]} />
    </View>
  ) : about ? (
    <Words as="note" tone="mute" record="longer" style={{ marginTop: 2 }}>
      {about}
    </Words>
  ) : null;
  const rhythms = given.flatMap((g) => (g.source ? [g.source] : []));
  return (
    <View style={{ gap: 8 }}>
      <Question
        id={q.key}
        title={title}
        level={level}
        source={as === 'approval' ? (first ?? null) : null}
        proof={proof}
        answers={answers}
        note={as === 'rhythm' && rhythms.length ? <Rhythms of={rhythms} /> : as === 'dates' && q.question ? isolate(q.question.why) : null}
        state={did ? (still ? 'waiting' : 'answered') : 'open'}
        recorded={did && still && needed && !quietly ? `${did.words}. ${say.needed(days)}` : did?.words}
      />
      {error ? <NotSaved error={error} /> : null}
    </View>
  );
}

/** An answer in the person's own words, or the file itself where that is what was asked for. */
function InWords({ q, file, begun }: { q: OpenQuestion; file: boolean; begun: boolean }) {
  const { m } = useLook();
  const { go, shut, visit, say } = useDayPage();
  const give = useGive();
  const [writing, setWriting] = useState(begun);
  const form = useForm('clientAnswer', q.key, NO_WORDS);
  const { words } = form.written;
  const { did, busy, kept } = visit.of(q.key);
  if (did) return <Words weight="500">{kept ?? words}</Words>;
  if (!writing) {
    return (
      <Acts>
        {file ? <Second {...go({ href: ADD_DOCUMENT })}>{say.questions.addFile}</Second> : null}
        {file ? <Act onPress={() => setWriting(true)}>{say.questions.write}</Act> : <Second onPress={() => setWriting(true)}>{say.questions.write}</Second>}
      </Acts>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <Brought of={form} />
      <Field label={say.questions.choose} kind="lines" value={words} onChange={(next) => form.set({ words: next })} focused />
      <Acts>
        {words.trim() ? (
          <Second onPress={() => give(q, 'words', { words: words.trim() }, form.letGo)} waiting={busy}>
            {say.questions.keep}
          </Second>
        ) : null}
        <Act small onPress={() => (begun ? shut() : setWriting(false))}>
          {m.common.cancel}
        </Act>
      </Acts>
    </View>
  );
}

/** Those that still wait for an answer, the next to ask first: what was answered "Not yet" waits behind what nobody has asked about. */
export function useWaiting(): OpenQuestion[] {
  const { visit } = useDayPage();
  return visit.questions.filter((q) => !visit.settled(q.key)).sort((a, b) => Number(visit.of(a.key).still) - Number(visit.of(b.key).still));
}

/** When the client was last heard from: today, once an answer was kept. */
function useHeard(): string | null | undefined {
  const { day, today, visit } = useDayPage();
  return visit.questions.some((q) => visit.of(q.key).did) ? today : day.call.data?.lastHeardOn;
}

/** The questions that are left, as a message to whoever answers them. */
function Letter({ to, as }: { to: string | null; as: 'act' | 'second' }) {
  const { letter, open, say } = useDayPage();
  return (
    <MessageButton
      name={say.messageTo(to)}
      step={letter.step}
      as={as}
      onDraft={() => {
        letter.draft();
        open('message');
      }}
      onRead={() => open('message')}
      onUndo={letter.back}
    />
  );
}

/** The same as the thing in hand: how many there are, the one that is asked now, and the answers the contract gives. */
export function QuestionsLead({ matter }: { matter: QuestionsMatter }) {
  const { layout } = useLook();
  const { acts, hand, me, say, visit } = useDayPage();
  const waiting = useWaiting();
  const heard = useHeard();
  const [question] = waiting;
  const phone = layout === 'phone';
  const { busy, error } = visit.of(matter.key);
  const who = matter.for;
  const leave = leaving(matter, { acts, say });
  if (!question) return null;
  return (
    <Tile tone="lead" size="lead">
      <LeadLine {...hand.questionsFor(waiting.length, who?.person?.name ?? null)} />
      <View {...scope(question.key)} style={{ marginTop: phone ? 14 : 22, maxWidth: 520, minHeight: phone ? ASKED : 0 }}>
        <Asked key={question.key} q={question} inHand />
      </View>
      {error ? <NotSaved error={error} /> : null}
      <LeadFoot behind={who && heard !== undefined ? { people: [faceOf({ name: who.person?.name ?? who.partyName, side: who.side }, me)], more: 0, words: say.lastHeard(heard) } : undefined}>
        <Letter to={who?.person?.name ?? null} as="second" />
        {leave ? <Third onPress={() => (busy ? undefined : void visit.act(matter.key, leave.does))}>{leave.words}</Third> : null}
      </LeadFoot>
      <HandEnds />
    </Tile>
  );
}

/** A question has this height on a phone, whatever it asks, so that the next one moves nothing under it. */
const ASKED = 218;

/** The questions to the client: who answers them, what was last heard, and one at a time with the answers the contract gives. */
export function QuestionsTile({ matter, size }: { matter: QuestionsMatter; size: TileSize }) {
  const { go, leaves, me, visit, say } = useDayPage();
  const answer = useAnswers();
  const says = useSays();
  const card = useCards();
  const [last, setLast] = useState<string | null>(null);
  const waiting = useWaiting();
  // One that is on its way to the server gives its place to the next, unless it is the last.
  const others = waiting.filter((q) => !visit.of(q.key).busy);
  const cards = others.length ? others : waiting;
  const { did, kept } = last ? visit.of(last) : { did: null, kept: null };
  const failed = visit.questions.map((q) => visit.of(q.key).error).find(Boolean);
  const heard = useHeard();
  const who = matter.for;
  return (
    <Tile
      tone="client"
      size={size}
      who={who ? faceOf({ name: who.person?.name ?? who.partyName, side: who.side }, me) : undefined}
      name={spoken(says(matter))}
      under={heard !== undefined ? say.lastHeard(heard) : undefined}
      open={{ words: say.questions.call, ...go({ href: '/today/brief/call' }) }}
    >
      <CardStack
        cards={cards.map(card)}
        none={say.tiles.questionsDone}
        did={did && !leaves ? { ...did, words: kept ? say.recordedAs(kept) : did.words } : null}
        onAnswer={(key, id) => {
          setLast(key);
          answer(visit.questions.find((q) => q.key === key)!, id);
        }}
      />
      {failed ? <NotSaved error={failed} /> : null}
      <View style={{ marginTop: 10 }}>
        <Letter to={who?.person?.name ?? null} as="act" />
      </View>
    </Tile>
  );
}

/** A question as a card: what it asks, what it rests on, and at most three answers. */
function useCards(): (q: OpenQuestion) => StackCard {
  const { locale } = useLook();
  const { day, say, shared, today, visit } = useDayPage();
  return (q) => {
    const as = askedAs(q);
    const given = givenAnswers(locale, say, q);
    const needed = neededOf(say, q);
    const { did, still, busy, chosen } = visit.of(q.key);
    const card = { id: q.key, words: questionTitle(locale, say, q), chosen: busy ? chosen : null };
    if (as === 'dates') {
      const [one, two] = given;
      const about = q.dated ? day.nameOf(q.dated.taskId) : null;
      return { ...card, beside: slipDue({ locale, today }, { on: one!.on!, or: two!.on }), note: <Given about={about} answers={given} />, answers: given.map(({ id, words }) => ({ id, words })) };
    }
    if (as === 'rhythm') {
      const rhythms = given.flatMap((g) => (g.source ? [g.source] : []));
      return { ...card, note: rhythms.length ? <Rhythms of={rhythms} /> : undefined, answers: given.map(({ id, words }) => ({ id, words })) };
    }
    const yes = { id: 'yes', words: say.questions.yes };
    if (as === 'approval') {
      const days = needed ? daysUntil(today, needed.on) : 0;
      // How long it has been waited for isn't said beside whoever is waited for.
      const by = !needed ? null : days === 0 ? say.questions.neededToday : shared && days < 0 ? say.fill(say.source.needed, { date: say.date(needed.on) }) : say.neededBy(days, needed.on);
      return {
        ...card,
        beside: needed && !(shared && days < 0) ? say.needed(days) : undefined,
        note: (
          <>
            {did && still ? `${did.words}. ` : ''}
            {by}
            {by && needed ? ' ' : ''}
            {needed ? <SourceLink source={needed.source} /> : null}
          </>
        ),
        answers: still ? [yes] : [yes, { id: 'not_yet', words: say.questions.notYet }],
      };
    }
    const [from] = sourcesOf(locale, q);
    const write = { id: 'write', words: say.questions.write };
    return { ...card, note: from ? <SourceLink source={from} /> : undefined, answers: as === 'file' ? [{ id: 'add', words: say.questions.addFile }, write] : [write] };
  };
}

/** The two dates the contract gives, each with the clause that has it, and what they are the dates of. */
function Given({ about, answers }: { about: string | null; answers: readonly GivenAnswer[] }) {
  const { say } = useDayPage();
  return (
    <>
      {about ? `${isolate(about)}\n` : ''}
      {answers.map(({ id, words, source }, i) => (
        <Fragment key={id}>
          {i ? say.comma : ''}
          {words}
          {source ? ' ' : ''}
          {source ? <SourceLink source={source} /> : null}
        </Fragment>
      ))}
    </>
  );
}

/** The answer in words, in a panel: the contract's own words over it, and the field open. */
export function WritePanel({ question }: { question: OpenQuestion }) {
  const { visit, shut, say } = useDayPage();
  const settled = visit.settled(question.key);
  useEffect(() => {
    if (settled) shut();
  }, [settled, shut]);
  return (
    <Panel open onClose={shut} title={say.questions.write}>
      <Asked q={question} writing />
    </Panel>
  );
}
