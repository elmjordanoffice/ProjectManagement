import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { headlines } from '@almodeer/i18n';
import { calendarDaysBetween } from '@almodeer/domain';
import { Countdown, Stone, Steps, Tick } from '../../drawings';
import { Act, Band, Brief, LargeThing, Pile, useInFrame, useLook, Words, type Headline } from '../../kit';
import { useSession } from '../../state/session';
import { AsideActs, AsideBody } from '../was/AsideParts';
import { isAside } from '../aside';
import { DayProvider, useDayPage, useSays } from '../day';
import { useDay, type Day } from '../dayData';
import { faceOf } from '../faces';
import { Panels } from '../Panels';
import { AsidePart, NoDay, SmallFoot, useStrip } from '../was/Parts';
import { Around } from './Around';
import { Deliveries } from './Deliveries';
import { AskThem } from './Letters';
import { Owed } from './Owed';
import { dayOf, partyLead, pathOf, sidesOf, whoToAsk, type AnswerMatter, type Owe, type PartyLead } from './party';
import { ClauseCards } from './Rights';
import { Time } from './Time';
import { ANY_DAY, PartyContext, useParty, usePartySides, usePartyWords, type PartySides } from './usePartyDay';

/**
 * Today for a client's or a vendor's representative: the delivery that waits for their answer, or what they owe next and
 * what it needs first; then what each side owes the other. Whose our work is, how late it is and when it is expected stay on
 * our side: the server never sends them, and no word or mark here lets on that there is more to know.
 */
export function PartyToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false });
  const reads = useParty(projectId);
  const day: Day = useMemo(() => ({ ...read, calendar: ANY_DAY }), [read]);
  const between = reads.between.data;
  const { org } = useSession();
  if (!day.list || !between) return <NoDay name={m.nav.spaces.today} read={!day.list ? day.read : reads.between} />;
  const sides: PartySides = { between, sides: sidesOf(between), reads, manager: whoToAsk(reads.people.data?.parties ?? []).find((p) => p.projectRole === 'manager') ?? null, us: org.name };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <PartyContext value={sides}>
        <ClauseCards>
          <TheDay />
        </ClauseCards>
        <Panels />
      </PartyContext>
    </DayProvider>
  );
}

function useLeadSays(lead: PartyLead): Headline {
  const { locale } = useLook();
  const { today, visit } = useDayPage();
  const says = useSays();
  const at = { locale, today };
  switch (lead.kind) {
    case 'answer':
      return headlines.client.answer(at, { n: lead.n });
    case 'past':
      return headlines.mine.past(at, { n: lead.late.length });
    case 'aside':
      return says(visit.shown.find((m) => m.key === lead.key)!);
    case 'ours':
      return headlines.client.ours(at, { n: lead.next.needs });
    case 'first':
    case 'next':
      return headlines.client[lead.kind](at, { on: dayOf(lead.next, today) });
    default:
      return headlines.client[lead.kind](at);
  }
}

function TheDay() {
  const { layout, m } = useLook();
  const { go, me, say, today, visit } = useDayPage();
  const { between, reads, sides } = usePartySides();
  const party = usePartyWords();
  const phone = layout === 'phone';
  useInFrame({ name: m.nav.spaces.today });
  const strip = useStrip();
  const [giving, setGiving] = useState(false);
  const lead = partyLead(sides, today, visit.shown, visit.settled);
  const deliveries = visit.shown.filter((matter): matter is AnswerMatter => matter.kind === 'answer');
  const asides = visit.shown.filter((matter) => isAside(matter) && !(lead.kind === 'aside' && lead.key === matter.key));
  const time = lead.kind !== 'answer' && (lead.kind === 'past' || 'next' in lead || (!deliveries.length && between.terms.length > 0));
  const owed = between.youOwe.length + between.youAreOwed.length > 0;
  const stage = reads.project.data?.phase;
  const rest = (
    <>
      <Pile>
        {asides.map((matter) => (
          <AsidePart key={matter.key} matter={matter} />
        ))}
        <Around reads={reads} />
      </Pile>
      <SmallFoot>
        {stage ? (
          <Act small {...go({ href: '/report/stages' })}>
            {party.stageIs(m.stages[stage])}
          </Act>
        ) : null}
      </SmallFoot>
    </>
  );
  return (
    <Brief name={say.greet(new Date().getHours(), me)} beside={say.day(today)} home end={strip ?? (phone ? <View /> : undefined)} top={<Lead lead={lead} deliveries={deliveries} asking={giving} />}>
      {time ? (
        <Band ground="quiet">
          <Time lead={lead} rights={!deliveries.length} giving={giving} onGive={setGiving} />
        </Band>
      ) : null}
      {owed ? (
        <Band ground={time ? undefined : 'quiet'}>
          <Owed />
        </Band>
      ) : null}
      <Band>{rest}</Band>
    </Brief>
  );
}

function Lead({ lead, deliveries, asking }: { lead: PartyLead; deliveries: readonly AnswerMatter[]; /** The question under it is open, and its button is the page's action. */ asking: boolean }) {
  const { layout } = useLook();
  const { visit } = useDayPage();
  const phone = layout === 'phone';
  const says = useLeadSays(lead);
  const matter = lead.kind === 'aside' ? visit.shown.find((m) => m.key === lead.key) : undefined;
  return (
    <>
      <LargeThing says={says} />
      {deliveries.length ? <Deliveries of={deliveries} /> : null}
      {lead.kind === 'past' ? <Late of={lead.late} /> : null}
      {matter && isAside(matter) ? (
        <>
          <AsideBody matter={matter} lead above={phone ? 28 : 18} />
          <View style={{ marginTop: phone ? 24 : 28 }}>
            <AsideActs matter={matter} lead />
          </View>
        </>
      ) : null}
      {'next' in lead ? lead.next.needs > 0 ? <Way next={lead.next} leads={lead.kind === 'ours'} asking={asking} /> : <Until next={lead.next} /> : null}
    </>
  );
}

/** The reader's own late work: a tick for each day of it. */
function Late({ of }: { of: readonly Owe[] }) {
  const { today } = useDayPage();
  const say = usePartyWords();
  return (
    <View style={{ marginTop: 16, gap: 18 }}>
      {of.map((p) => {
        const days = calendarDaysBetween(p.due, today);
        return (
          <View key={p.taskId}>
            <Words as="name" record="longer">
              {p.name}
            </Words>
            <Words as="note" tone="mute">
              <Words weight="600" tone="lateInk" piece>
                {say.late(days)}
              </Words>
              {` · ${say.mine(p.due, p.agreed)}`}
            </Words>
            <View style={{ marginTop: 12 }}>
              <Tick days={days} tone="late" />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The days from today to the reader's next date. */
function Until({ next }: { next: Owe }) {
  const { layout } = useLook();
  const { today } = useDayPage();
  const on = dayOf(next, today);
  return (
    <View style={{ marginTop: layout === 'phone' ? 28 : 40 }}>
      <Countdown today={today} until={on} calendar={ANY_DAY} notes={[{ on, words: next.name }]} />
    </View>
  );
}

/** What the reader's next piece needs first, the piece itself, and what comes after their part. */
function Way({ next, leads, asking }: { next: Owe; leads: boolean; asking: boolean }) {
  const { layout } = useLook();
  const { me } = useDayPage();
  const { between, sides } = usePartySides();
  const say = usePartyWords();
  const phone = layout === 'phone';
  const { then, more } = pathOf(sides, next);
  const us = faceOf({ name: between.managerName ?? say.manager, side: 'internal' }, me);
  const note = (words: string) => (
    <Words as="note" tone="mute">
      {words}
    </Words>
  );
  const steps = (
    <Steps
      steps={[
        { id: 'needs', who: us, wide: 1.3, name: say.needs(next.needs), note: note(say.canSay(next.needs, between.managerName)) },
        {
          id: next.taskId,
          who: { ...faceOf({ name: me, side: 'client' }, me), side: 'you' },
          wide: 1.25,
          name: next.name,
          note: (
            <>
              {leads ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Stone state="risk" />
                  <Words as="note" weight="600" tone="riskInk">
                    {say.waits(next.needs, true)}
                  </Words>
                </View>
              ) : null}
              {note(say.mine(next.due, next.agreed))}
            </>
          ),
        },
        ...(then ? [{ id: then.taskId, who: us, name: then.name, note: note(say.follows(then.due, then.agreed)) }] : []),
      ]}
      after={more ? { count: more, words: say.more(more), rest: say.steps.after } : null}
    />
  );
  const ask = <AskThem id={`when.${next.taskId}`} about={{ name: next.name, needs: next.needs }} words={say.askWhen(next.needs, between.managerName)} as={leads && !asking ? 'go' : 'second'} wide={phone} />;
  return phone ? (
    <>
      <View style={{ marginTop: 20 }}>{ask}</View>
      <View style={{ marginTop: 28 }}>{steps}</View>
    </>
  ) : (
    <>
      <View style={{ marginTop: 32 }}>{steps}</View>
      <View style={{ marginTop: 26 }}>{ask}</View>
    </>
  );
}
