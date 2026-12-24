import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { headlines } from '@almodeer/i18n';
import type { Matter } from '@almodeer/domain';
import { Band, Brief, Col, Cols, Deck, LargeThing, Pile, Strip, useInFrame, useLook, usePage, type DeckProps } from '../../kit';
import { usePrepareReviews } from '../../foresight/data';
import { usePrepareOnOpen } from '../../living/data';
import { usePrepareRegisters } from '../../registers/data';
import { useReadableContract } from '../../screens/hooks';
import { TodaySources } from '../TodaySources';
import { AsideActs, AsideBody } from '../AsideParts';
import { isAside } from '../aside';
import { dateJustMet } from '../chain';
import { useDay } from '../dayData';
import { DayProvider, useDayPage, useSays, type Over } from '../day';
import { AskForDate, LateWork } from './Late';
import { LeadActs, LeadDrawing, LeadPart } from './Lead';
import { leadOf, leads, type Lead } from './leading';
import { Decided, TurnedOut } from './LookBack';
import { Panels } from '../Panels';
import { NoDay, Part } from '../Parts';
import { spoken } from '../says';
import { QuestionsBand, QuestionsCard, QuestionsFoot } from './Questions';
import { ReplanActs, ReplanDrawing } from './Replan';
import { useRetrospective } from '../Retrospective';
import { ComingUp, Foot, NextUp, Spare, useGoesOn } from './Rest';

/**
 * Today for the people who run a project (docs/ui/house-style.md section 7): the one thing that matters most, drawn, with
 * the one thing to do about it; what only the client can answer; then what can wait for its turn. What was done stays in
 * its place until the page is left.
 */
export function ManagerToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  // Opening Today keeps the registers and the contract's documents current for the managers, and makes ready the project manager's own reviews.
  usePrepareRegisters();
  usePrepareOnOpen();
  usePrepareReviews();
  const day = useDay(projectId);
  const { people, accept, brief, moves } = useLocalSearchParams<{ people?: string; accept?: string; brief?: string; moves?: string }>();
  const asked: Over | null = people === 'open' ? 'people' : accept === 'open' ? 'accept' : brief === 'new' ? 'meeting' : moves === 'open' ? 'moves' : null;
  if (!day.list) return <NoDay name={m.nav.spaces.today} read={day.read} />;
  return (
    <DayProvider key={projectId} day={day} asked={asked}>
      <TheDay />
      <Panels />
    </DayProvider>
  );
}

function useLead(): Lead {
  const { day, from, today, visit } = useDayPage();
  const contract = useReadableContract();
  const met = from && day.plan.data ? dateJustMet(from, day.plan.data.links) : null;
  // From the matters the visit began with, so the page doesn't change under the hand that settled one of them.
  return leadOf({ matters: visit.shown, today, met, hasContract: contract !== undefined ? contract !== null : null });
}

function TheDay() {
  const { layout, m } = useLook();
  const { me, say, today, visit } = useDayPage();
  const lead = useLead();
  const says = useSays();
  // Good news is said before what is left to do, and facts alone are a project's first day: both have a page of their own on a phone too.
  const deck = layout === 'phone' && visit.shown.length > 0 && lead.kind !== 'met' && !(lead.kind === 'facts' && visit.shown.length === 1);
  useInFrame({ name: m.nav.spaces.today, quiet: deck });
  const strip = visit.open.length ? <Strip matters={visit.open.map((one) => ({ id: one.key, state: one.state, says: says(one) }))} /> : null;
  return (
    <TodaySources questions={visit.questions} today={today}>
      <Brief
        name={say.greet(new Date().getHours(), me)}
        beside={say.day(today)}
        home
        starts={deck ? 'quiet' : 'paper'}
        end={deck ? undefined : (strip ?? (layout === 'phone' ? <View /> : undefined))}
        top={deck ? <TheDeck /> : <LeadPart lead={lead} />}
      >
        {deck ? <UnderDeck /> : <UnderLead lead={lead} />}
      </Brief>
    </TodaySources>
  );
}

/** What a matter rests on: its drawing, its record or its questions. */
function Proof({ matter, card = false }: { matter: Matter; /** Under its own large words. */ card?: boolean }) {
  if (matter.kind === 'chain' || matter.kind === 'late') return <LateWork matter={matter} />;
  if (matter.kind === 'questions') return <QuestionsCard matter={matter} />;
  if (matter.kind === 'replan') return <ReplanDrawing />;
  if (matter.kind === 'look_back') return <Decided matter={matter} />;
  if (matter.kind === 'facts') return <LeadDrawing lead={{ kind: 'facts', key: matter.key, count: matter.count }} matter={matter} />;
  return isAside(matter) ? <AsideBody matter={matter} lead={card} /> : null;
}

/** What can be done about it. The page's first matter has its one orange button. */
function Does({ matter, first }: { matter: Matter; first: boolean }) {
  if (matter.kind === 'chain' || matter.kind === 'late') return <AskForDate matter={matter} />;
  if (matter.kind === 'questions') return <QuestionsFoot matter={matter} />;
  if (matter.kind === 'replan') return <ReplanActs matter={matter} />;
  if (matter.kind === 'look_back') return <TurnedOut matter={matter} />;
  if (matter.kind === 'facts') return <LeadActs lead={{ kind: 'facts', key: matter.key, count: matter.count }} matter={matter} />;
  return isAside(matter) ? <AsideActs matter={matter} lead={first} /> : null;
}

/** On a phone, a card a matter: one in the hand and the next beside it. A settled one leaves what was done under the deck. */
function TheDeck() {
  const { locale } = useLook();
  const { say, today, visit } = useDayPage();
  const says = useSays();
  const cards: DeckProps['cards'][number][] = [];
  const settled: NonNullable<DeckProps['settled']>[number][] = [];
  let asked: Extract<Matter, { kind: 'questions' }> | null = null;
  for (const matter of visit.shown) {
    const { did } = visit.of(matter.key);
    if (did) settled.push({ id: matter.key, ...did });
    else if (matter.kind === 'questions' && !visit.isOpen(matter.key)) {
      settled.push({ id: matter.key, words: say.allRecorded(visit.questions.length) });
      asked = matter;
    } else cards.push({ id: matter.key, state: matter.state, says: says(matter), proof: <Proof matter={matter} card />, foot: <Does matter={matter} first={!cards.length} /> });
  }
  return (
    <View style={{ paddingBottom: 12 }}>
      {cards.length ? null : (
        <View style={{ paddingTop: 16, paddingBottom: 20 }}>
          <LargeThing says={headlines.today.more({ locale, today })} />
        </View>
      )}
      <Deck cards={cards} settled={settled} />
      {asked ? <QuestionsFoot matter={asked} /> : null}
    </View>
  );
}

function UnderDeck() {
  const { say } = useDayPage();
  const retrospective = useRetrospective();
  return (
    <Band>
      <Pile>
        <ComingUp />
        {retrospective}
        <Spare heading={say.parts.spare} />
      </Pile>
      <Foot rule />
    </Band>
  );
}

function UnderLead({ lead }: { lead: Lead }) {
  const { day, say, visit } = useDayPage();
  const says = useSays();
  const { wide } = usePage();
  const phone = useLook().layout === 'phone';
  const retrospective = useRetrospective();
  const parts = visit.shown.filter((matter) => !leads(lead, matter));
  const coming = (day.list!.comingUp ?? []).length > 0;
  const quietDay = lead.kind === 'met' || lead.kind === 'open' || lead.kind === 'clear';
  const goesOn = useGoesOn(lead) && quietDay;
  const spare = (day.list!.later ?? []).length > 0;
  const after = goesOn || spare;
  // A day with nothing late has the time for what has no date, so that follows what is under way.
  const next = (halves: boolean) => [
    goesOn ? <NextUp key="next" lead={lead} /> : null,
    spare ? <Spare key="spare" heading={lead.kind === 'facts' || lead.kind === 'contract' ? say.parts.after : say.parts.spare} beside={halves} /> : null,
  ];
  if (!parts.length && !retrospective && !['chain', 'late', 'aside'].includes(lead.kind)) {
    return (
      <>
        {after || coming ? (
          <Band ground="quiet">
            <Cols apart={36}>
              {after ? (
                <Col of={6}>
                  <Pile>{next(false)}</Pile>
                </Col>
              ) : null}
              {coming ? (
                <Col of={6}>
                  <ComingUp />
                </Col>
              ) : null}
            </Cols>
          </Band>
        ) : null}
        <Band close>
          <View style={{ marginTop: after || coming ? 12 : 0 }}>
            <Foot rule={!after && !coming} />
          </View>
        </Band>
      </>
    );
  }
  const questions = parts.find((matter) => matter.kind === 'questions');
  const part = (matter: Matter) => (
    <Part key={matter.key} heading={spoken(says(matter))} drawn={matter.kind === 'replan'}>
      <Proof matter={matter} />
      <View style={{ marginTop: matter.kind !== 'look_back' ? 16 : phone ? 14 : 0 }}>
        <Does matter={matter} first={false} />
      </View>
    </Part>
  );
  const looks = parts.filter((matter) => matter.kind === 'look_back').map(part);
  const others = parts.filter((matter) => matter.kind !== 'questions' && matter.kind !== 'look_back').map(part);
  const ahead = coming ? <ComingUp key="ahead" /> : null;
  // What needs a person has the wider side: a decision to look back on stands beside work, or in its place.
  const first = [...(others.length ? others : looks), retrospective, ...next(true)].filter(Boolean);
  const beside = [...(others.length ? looks : []), ahead].filter(Boolean);
  return (
    <>
      {questions?.kind === 'questions' ? (
        <Band ground="quiet">
          <QuestionsBand matter={questions} />
        </Band>
      ) : null}
      <Band>
        {wide ? (
          <Cols>
            <Col of={beside.length ? 7 : 12}>
              <Pile>
                {first}
              </Pile>
            </Col>
            {beside.length ? (
              <Col of={5}>
                <View style={{ paddingStart: 40 }}>
                  <Pile>{beside}</Pile>
                </View>
              </Col>
            ) : null}
          </Cols>
        ) : (
          <Pile>
            {others}
            {looks}
            {retrospective}
            {quietDay ? next(true) : ahead}
            {quietDay ? ahead : next(true)}
          </Pile>
        )}
        <Foot rule />
      </Band>
    </>
  );
}
