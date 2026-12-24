import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { Matter, OpenQuestion } from '@almodeer/domain';
import { isolate } from '@almodeer/i18n';
import { Face, TwoWaits } from '../../drawings';
import { Act, Acts, Answers, Choices, Field, MessageButton, NotSaved, Question, Quote, Row, Rows, Second, SourceLink, useLanding, useLook, usePage, useWhole, Words, type Source } from '../../kit';
import { Icon } from '../../ui/Icon';
import { CaretLeftIcon, CheckIcon } from '../../ui/icons';
import { faceOf } from '../faces';
import type { Answered } from '../dayData';
import { useDayPage, useSays } from '../day';
import { spoken } from '../says';
import { askedAs, daysUntil, givenAnswers, neededOf, questionShort, questionText, questionTitle, sourcesOf } from './asking';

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

/** One question to the client, with the fact that makes it matter and its answers as the contract gives them. */
export function Asked({ q, level }: { q: OpenQuestion; /** Its heading's, where nothing stands over the questions but the page's own. */ level?: 2 }) {
  const { locale } = useLook();
  const { acts, day, shared, visit, say, today } = useDayPage();
  const { did, still, chosen, error } = visit.of(q.key);
  const as = askedAs(q);
  const title = questionTitle(locale, say, q);
  const needed = neededOf(say, q);
  const given = givenAnswers(locale, say, q);
  const [first] = sourcesOf(locale, q);
  const settled = did !== null && !still;

  const give = (id: string, answer: Answered) =>
    void visit.act(
      q.key,
      async () => {
        await acts.answer(q, answer);
        return { words: say.questions.recorded, kept: answer.words };
      },
      id,
    );
  const notYet = () =>
    void visit.act(
      q.key,
      async () => {
        await acts.notYet(q, `${questionText(say, q)} ${say.questions.notYet}`);
        return { words: say.questions.notYetRecorded, still: true };
      },
      'not_yet',
    );
  /** The answer that was kept closed the question on the server, so another press changes nothing. */
  const press = (does: (id: string) => void) => (id: string) => {
    if (!settled) does(id);
  };
  const pick = (id: string) => given.find((g) => g.id === id)!;

  let answers: ReactNode;
  if (as === 'dates') {
    const settle = (id: string) => {
      const { words, source, on } = pick(id);
      give(id, { words: source ? `${words} (${source.label})` : words, on: on! });
    };
    answers = <Choices label={title} across chosen={chosen} onChoose={press(settle)} choices={given.map((g) => ({ id: g.id, words: g.words, date: true, note: g.source?.label }))} />;
  } else if (as === 'rhythm') {
    answers = <Answers label={title} answers={given.map(({ id, words }) => ({ id, words }))} chosen={chosen} onAnswer={press((id) => give(id, { words: pick(id).words }))} />;
  } else if (as === 'approval') {
    const two = [
      { id: 'yes', words: say.questions.yes },
      { id: 'not_yet', words: say.questions.notYet },
    ];
    answers = <Answers label={title} answers={two} chosen={chosen} onAnswer={press((id) => (id === 'yes' ? give(id, { words: say.questions.yes, met: true }) : notYet()))} />;
  } else {
    answers = <InWords q={q} file={as === 'file'} onAnswer={(words) => give('words', { words })} />;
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
function InWords({ q, file, onAnswer }: { q: OpenQuestion; file: boolean; onAnswer: (words: string) => void }) {
  const { m } = useLook();
  const { go, visit, say } = useDayPage();
  const [writing, setWriting] = useState(false);
  const [words, setWords] = useState('');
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
      <Field label={say.questions.choose} kind="lines" value={words} onChange={setWords} focused />
      <Acts>
        {words.trim() ? (
          <Second onPress={() => onAnswer(words.trim())} waiting={busy}>
            {say.questions.keep}
          </Second>
        ) : null}
        <Act small onPress={() => setWriting(false)}>
          {m.common.cancel}
        </Act>
      </Acts>
    </View>
  );
}

/** What was last heard from them. It follows the answers given on the page. */
function Heard({ matter, short = false }: { matter: QuestionsMatter; short?: boolean }) {
  const { rtl } = useLook();
  const { day, visit, say, today } = useDayPage();
  const who = matter.for;
  if (!who) return null;
  const now = visit.questions.some((q) => visit.of(q.key).did);
  const on = now ? today : day.call.data?.lastHeardOn;
  // On an Arabic page a name in Latin letters has a line of its own, and never stands inside a sentence.
  const names = [who.person?.name, short ? null : who.partyName].filter((name) => !!name).join(', ');
  return (
    <>
      {rtl && names ? (
        <Words as="note" weight="500" tone="mute" record="longer">
          {names}
        </Words>
      ) : null}
      {on === undefined ? null : (
        <Words as="note" tone="mute">
          {say.heard({ on, party: who.partyName, client: who.side === 'client', short })}
        </Words>
      )}
    </>
  );
}

const faceFor = (matter: QuestionsMatter) => (matter.for ? faceOf({ name: matter.for.person?.name ?? matter.for.partyName, side: matter.for.side }, '') : null);

/** The page to talk from, and the message in its place. */
function Ways({ matter, wide = false }: { matter: QuestionsMatter; wide?: boolean }) {
  const { go, letter, open, say } = useDayPage();
  const read = () => open('message');
  const message = (
    <MessageButton
      name={say.messageTo(matter.for?.person?.name ?? null)}
      step={letter.step}
      as="act"
      onDraft={() => {
        letter.draft();
        read();
      }}
      onRead={read}
      onUndo={letter.back}
    />
  );
  const call = (
    <Second {...go({ href: '/today/brief/call' })} wide={wide}>
      {say.questions.call}
    </Second>
  );
  return wide ? (
    <>
      {call}
      <Acts centred>{message}</Acts>
    </>
  ) : (
    <Acts>
      {call}
      {message}
    </Acts>
  );
}

/** Between one question and the next, both ways. */
const APART = 48;
/** Two questions stand side by side from this width of the page. */
const TWO = 640;

/** The questions to the client: who answers them, what was last heard, and each with its answers, two by two. */
export function QuestionsBand({ matter }: { matter: QuestionsMatter }) {
  const { visit } = useDayPage();
  const { wide, width } = usePage();
  const { scale } = useLook();
  const beside = width / scale >= TWO ? Math.floor((width - APART) / 2) : '100%';
  const says = useSays();
  const face = faceFor(matter);
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 32, rowGap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexShrink: 1 }}>
          {face ? <Face {...face} size="large" /> : null}
          <View style={{ flexShrink: 1 }}>
            <Words as="title" heading={2}>
              {spoken(says(matter))}
            </Words>
            <Heard matter={matter} />
          </View>
        </View>
        <Ways matter={matter} />
      </View>
      <View style={{ marginTop: wide ? 32 : 28, flexDirection: 'row', flexWrap: 'wrap', gap: APART }}>
        {visit.questions.map((q) => (
          <View key={q.key} style={{ width: beside }}>
            <Asked q={q} />
          </View>
        ))}
      </View>
    </>
  );
}

/** The same on a phone's card: a row a question, and the one that was pressed in their place. */
export function QuestionsCard({ matter }: { matter: QuestionsMatter }) {
  const { locale, c, scale } = useLook();
  const { visit, say, today } = useDayPage();
  const land = useLanding();
  const [asked, setAsked] = useState<string | null>(null);
  const one = visit.questions.find((q) => q.key === asked);
  // Its answers are never out of sight.
  useWhole(!!one);
  const face = faceFor(matter);
  if (one) {
    return (
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon icon={CaretLeftIcon} size={14} weight="bold" color={c.ink} directional />
          <Act
            small
            onPress={() => {
              setAsked(null);
              land(`question:${one.key}`);
            }}
          >
            {say.questions.back}
          </Act>
        </View>
        <Asked q={one} />
      </View>
    );
  }
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {face ? <Face {...face} size="small" /> : null}
        <View style={{ flex: 1 }}>
          <Heard matter={matter} short />
        </View>
      </View>
      <View style={{ marginTop: 8 }}>
        <Rows>
          {visit.questions.map((q) => {
            const { did, still } = visit.of(q.key);
            const done = did !== null && !still;
            return (
              <Row
                key={q.key}
                landing={`question:${q.key}`}
                name={
                  <Words weight="600" tone={done ? 'mute' : 'ink'}>
                    {questionTitle(locale, say, q)}
                  </Words>
                }
                note={did ? did.words : questionShort(locale, say, q, today)}
                open={{ onPress: () => setAsked(q.key) }}
                caret={!done}
                end={done ? <Icon icon={CheckIcon} weight="bold" size={16 * scale} color={c.mute} /> : undefined}
              />
            );
          })}
        </Rows>
      </View>
    </>
  );
}

export function QuestionsFoot({ matter }: { matter: QuestionsMatter }) {
  return <Ways matter={matter} wide />;
}
