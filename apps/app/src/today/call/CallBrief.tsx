import type { ReactNode } from 'react';
import { View } from 'react-native';
import { callDayWords, dayWords, headlines, isolate, personName } from '@almodeer/i18n';
import type { CallAnswer, CallBrief as Call } from '@almodeer/domain';
import { BackTo, Band, Brief, Col, Cols, LargeThing, Loading, Locked, MessageButton, NotLoaded, NotShared, Pile, useInFrame, useLook, usePage, Words, type Way } from '../../kit';
import { Quiet } from '../../kit/look';
import { isManagerRole } from '../../commitments/data';
import { useSession, type ProjectSummary } from '../../state/session';
import { lookFamily } from '../../theme/fonts';
import { DayProvider, useDayPage } from '../day';
import { answeredBefore, clausesOf, questionTitle, sourcesOf } from '../manager/asking';
import { Asked } from '../manager/Questions';
import { LetterPanel } from '../Panels';
import { TodaySources } from '../TodaySources';
import { Alone } from './Alone';
import { Owed, useOwed, type OwedThing } from './Owed';
import { callHtml, callText, type CallPaper } from './paper';
import { Tools } from './Tools';
import { useCall } from './useCall';

/** The way back to the day it was opened from. */
export function useToToday(): Way {
  const { m } = useLook();
  return { words: m.nav.spaces.today, href: '/today' };
}

/**
 * The brief for a call with the client (docs/commitments.md section 7): one page to talk from. What to ask, with
 * room for each answer as it comes, and what each side owes the other. It is read where someone else may be looking, so the
 * sidebar is folded, a phone's bar has no forecast, and nothing that stands open is about a colleague or counts anyone's
 * days late. What the client may raise is behind the locked row, and isn't asked for until that is opened.
 */
export function CallBrief() {
  const { locale } = useLook();
  const { project, projectRole } = useSession();
  if (!project || !isManagerRole(projectRole)) return <NotYours name={dayWords(locale, '').questions.call} />;
  return <ForManagers key={project.id} project={project} />;
}

/** The same words to whoever it isn't for, as for a page that isn't there. */
export function NotYours({ name }: { name: string }) {
  const back = useToToday();
  useInFrame({ name, back: { words: back.words, href: back.href! } });
  return <Brief name={name} back={<BackTo {...back} />} top={<NotShared back={back} />} />;
}

function ForManagers({ project }: { project: ProjectSummary }) {
  const { locale } = useLook();
  const { call, day } = useCall(project);
  const back = useToToday();
  const name = dayWords(locale, '').questions.call;
  useInFrame({ name, back: { words: back.words, href: back.href! }, shared: true });
  if (!call || !day.list) {
    const { isError, error, refetch } = day.call;
    return <Brief name={name} waiting back={<BackTo {...back} />} top={isError ? <NotLoaded error={error} onRetry={() => void refetch()} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'drawing', height: 200 }, { kind: 'drawing', height: 140 }]} />} />;
  }
  return (
    <DayProvider day={day} asked={null} shared>
      <TheCall call={call} />
    </DayProvider>
  );
}

function TheCall({ call }: { call: Call }) {
  const { layout, locale } = useLook();
  const { letter, open, over, say, shut, today, visit } = useDayPage();
  const w = callDayWords(locale, today);
  const back = useToToday();
  const owed = useOwed(call);
  const phone = layout === 'phone';
  const before = answeredBefore(call.answered, visit.questions);
  const asked = visit.questions.length + before.length;
  const toAnswer = visit.questions.filter((q) => !visit.settled(q.key)).length;
  const words = { locale, today };
  const says = toAnswer ? headlines.call.open(words, { n: toAnswer }) : asked ? headlines.call.done(words) : headlines.call.none(words);
  const name = say.questions.call;
  const person = call.for?.person?.name ?? null;
  const paper = usePaper(call, owed, before);
  const tools = <Tools title={name} text={() => callText(locale, paper)} html={() => callHtml(locale, paper, lookFamily)} />;
  return (
    <TodaySources questions={visit.questions} today={today}>
      <Brief
        name={name}
        back={<BackTo {...back} />}
        end={
          !phone ? (
            tools
          ) : asked ? (
            <Words as="note" tone="mute">
              {toAnswer ? w.toAnswerOf(toAnswer) : w.allAnswered}
            </Words>
          ) : undefined
        }
        top={
          <>
            <LargeThing says={says} />
            <WithWhom call={call} />
            {asked && !toAnswer ? (
              <View style={{ marginTop: phone ? 16 : 20, flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', alignItems: phone ? 'stretch' : 'center', columnGap: 24, rowGap: 10 }}>
                <MessageButton
                  name={say.messageTo(person)}
                  step={letter.step}
                  as="go"
                  wide={phone}
                  onDraft={() => {
                    letter.draft();
                    open('message');
                  }}
                  onRead={() => open('message')}
                  onUndo={letter.back}
                />
                {letter.step === 'none' ? (
                  <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
                    {w.writeBackOf(asked)}
                  </Words>
                ) : null}
              </View>
            ) : null}
          </>
        }
      >
        <Band close>
          <Talk call={call} owed={owed} before={before} asked={asked} />
          <Private call={call} tools={phone ? tools : null} first={!asked && !owed.we.length && !owed.they.length} />
        </Band>
        <LetterPanel letter={letter} open={over === 'message'} onClose={shut} />
      </Brief>
    </TodaySources>
  );
}

/** Whom the call is with, and what was last heard from them. It follows the answers given on the page. */
function WithWhom({ call }: { call: Call }) {
  const { layout, locale, rtl } = useLook();
  const { say, today, visit } = useDayPage();
  const who = call.for;
  if (!who) return null;
  const heardNow = visit.questions.some((q) => visit.of(q.key).did);
  const heard = say.heard({ on: heardNow ? today : call.lastHeardOn, party: who.partyName, client: who.side === 'client', short: true });
  const names = [who.person?.name, who.partyName].filter((name) => !!name);
  // On an Arabic page a name in Latin letters has a line of its own, and never stands inside a sentence. So it has on a phone, where the line would break anywhere.
  return (
    <View style={{ marginTop: 8 }}>
      {rtl || layout === 'phone' ? (
        <>
          <Words weight={rtl ? '500' : undefined} tone="mute" record="longer">
            {rtl ? names.join(', ') : `${names.join(', ')}.`}
          </Words>
          <Words tone="mute">{heard}</Words>
        </>
      ) : (
        <Words tone="mute">{`${names.map((name) => personName(locale, name!)).join(', ')}. ${heard}`}</Words>
      )}
    </View>
  );
}

/** The questions, numbered as they are asked, beside what each side owes. Without a question, what is owed is the page. */
function Talk({ call, owed, before, asked }: { call: Call; owed: ReturnType<typeof useOwed>; before: readonly CallAnswer[]; asked: number }) {
  const { layout, locale } = useLook();
  const { today, visit } = useDayPage();
  const { wide } = usePage();
  const phone = layout === 'phone';
  const w = callDayWords(locale, today);
  const party = call.for?.partyName ?? '';
  // One column of days down both lists: as wide as its widest needs, two of them or one in another year.
  const two = [...owed.we, ...owed.they].some(({ on, or }) => or !== null || on.slice(0, 4) !== today.slice(0, 4));
  const we = owed.we.length ? <Owed title={w.weOweOf(party)} of={owed.we} two={two} /> : null;
  const they = owed.they.length ? <Owed title={w.theyOweOf(party)} of={owed.they} two={two} /> : null;
  const both = we || they;
  if (!asked) {
    return both ? (
      <View style={{ marginTop: phone ? 28 : 40 }}>
        <Cols>
          {we ? <Col of={they ? 6 : 8} narrow={12}>{we}</Col> : null}
          {they ? (
            <Col of={we ? 6 : 8} narrow={12}>
              <View style={{ paddingStart: wide && we ? 40 : 0 }}>{they}</View>
            </Col>
          ) : null}
        </Cols>
      </View>
    ) : null;
  }
  return (
    <View style={{ marginTop: phone ? 24 : 32 }}>
      <Cols apart={phone ? 44 : 56}>
        <Col of={both ? 7 : 8}>
          <View role="list" aria-label={w.questions}>
            {visit.questions.map((q, i) => (
              <Numbered key={q.key} n={i + 1} last={i + 1 === asked}>
                <Asked q={q} level={2} />
              </Numbered>
            ))}
            {before.map((a, i) => (
              <Numbered key={a.questionId} n={visit.questions.length + i + 1} last={visit.questions.length + i + 1 === asked}>
                <Answered of={a} />
              </Numbered>
            ))}
          </View>
        </Col>
        {both ? (
          <Col of={5}>
            <View style={{ paddingStart: wide ? 40 : 0 }}>
              <Pile>
                {we}
                {they}
              </Pile>
            </View>
          </Col>
        ) : null}
      </Cols>
    </View>
  );
}

/** A question in its place in the order they are asked, its number in a column of its own. */
function Numbered({ n, last, children }: { n: number; last: boolean; children: ReactNode }) {
  const { c, layout, scale } = useLook();
  const phone = layout === 'phone';
  const over = phone && scale >= 1.6;
  const room = phone ? 24 : 28;
  return (
    <View role="listitem" style={{ flexDirection: over ? 'column' : 'row', paddingTop: n === 1 ? 0 : room, paddingBottom: room, borderBottomWidth: last ? 0 : 1, borderColor: c.hair }}>
      <Words as="name" tone="mute" figures style={{ width: (phone ? 24 : 32) * scale }}>
        {String(n)}
      </Words>
      <View style={over ? null : { flex: 1, minWidth: 0 }}>{children}</View>
    </View>
  );
}

/** One that was answered earlier today: what was said stays in ink, and there is nothing left to press. */
function Answered({ of }: { of: CallAnswer }) {
  const { locale } = useLook();
  const { today } = useDayPage();
  const from = clausesOf(locale, of.clauses);
  return (
    <View role="group" aria-label={of.text}>
      <Quiet on>
        <Words as="name" heading={2} record="whole">
          {of.text}
        </Words>
        {from.length ? <Words as="note">{from.join(' · ')}</Words> : null}
      </Quiet>
      <Words weight="600" record="whole" style={{ marginTop: 12 }}>
        {of.answer}
      </Words>
      <Words as="note" tone="mute" style={{ marginTop: 4 }}>
        {callDayWords(locale, today).recorded}
      </Words>
    </View>
  );
}

/** What the client may raise, for the manager's eyes alone: closed each time the page opens, and read only when it is opened. */
function Private({ call, tools, first }: { call: Call; tools: ReactNode; /** Nothing stands over it. */ first: boolean }) {
  const { c, layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View style={{ marginTop: phone ? 20 : 28 }}>
      <View style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair }}>
        <Locked>
          <Alone call={call} />
        </Locked>
      </View>
      {tools ? <View style={{ marginTop: 8 }}>{tools}</View> : null}
    </View>
  );
}

/** What leaves the page follows the page: the questions with any answer, and both lists whole. */
function usePaper(call: Call, owed: ReturnType<typeof useOwed>, before: readonly CallAnswer[]): CallPaper {
  const { locale } = useLook();
  const { say, today, visit } = useDayPage();
  const w = callDayWords(locale, today);
  const party = call.for?.partyName ?? '';
  const row = ({ o, on, or, words, source }: OwedThing) => ({ day: w.dayOf(on, or), name: o.name, note: source ? `${words} (${source})` : words });
  return {
    title: say.questions.call,
    day: say.day(today),
    who: [call.for?.person?.name, call.for?.partyName].filter(Boolean).join(', '),
    questions: [
      ...visit.questions.map((q) => ({ title: questionTitle(locale, say, q), from: sourcesOf(locale, q).map((s) => s.label), answer: visit.settled(q.key) ? visit.of(q.key).kept : null })),
      ...before.map((a) => ({ title: isolate(a.text), from: clausesOf(locale, a.clauses), answer: a.answer })),
    ],
    lists: [
      { title: w.weOweOf(party), rows: owed.we.map(row) },
      { title: w.theyOweOf(party), rows: owed.they.map(row) },
    ].filter((list) => list.rows.length > 0),
  };
}
