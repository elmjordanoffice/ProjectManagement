import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { callDayWords, clauseLabel, deliveryWords, isolate, ownDay, slipBasis, slipLateness, slipSoBy, type SlipBasis } from '@almodeer/i18n';
import { calendarDaysBetween, type CallBrief, type CallReview, type CallTopics } from '@almodeer/domain';
import { Act, Acts, Col, Cols, DatedRow, Heading, Loading, NotLoaded, NotSaved, Row, Rows, useLook, Words } from '../../kit';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { PAGE_HREF } from '../../shell/navOrder';
import { useDayPage } from '../day';
import { Aloud } from './Aloud';
import { TopicBody, useMeeting } from './Topic';

/**
 * What the client may raise, each opened by a line that can be read out, and go-live's three dates with what they rest on.
 * It holds a forecast of ours and colleagues' work, so it is read only once the manager opens the locked row.
 */
export function Alone({ call }: { call: CallBrief }) {
  const { layout, locale } = useLook();
  const { projectId, today } = useDayPage();
  const trpc = useTRPC();
  const topics = useQuery(trpc.briefs.forCallAlone.queryOptions({ projectId }));
  const w = callDayWords(locale, today);
  if (topics.isError && !topics.data) return <NotLoaded error={topics.error} onRetry={() => void topics.refetch()} />;
  if (!topics.data) return <Loading blocks={[{ kind: 'title' }, { kind: 'drawing', height: 120 }]} />;
  const { reviews, decisions, delivered, keyDate } = topics.data;
  const raised = reviews.length + decisions.length + delivered.length > 0;
  return (
    <View style={{ paddingTop: 4, paddingBottom: 8, gap: layout === 'phone' ? 28 : 24 }}>
      {raised || keyDate ? (
        <Cols apart={28}>
          {raised ? (
            <Col of={6} narrow={6}>
              <Raised delivered={delivered} reviews={reviews} decisions={decisions} />
            </Col>
          ) : null}
          {keyDate ? (
            <Col of={6} narrow={6}>
              <KeyDate of={keyDate} back={topics.data.bringsBack} />
            </Col>
          ) : null}
        </Cols>
      ) : (
        <Words tone="mute">{w.alone.nothing}</Words>
      )}
      {call.for ? <OneTopic partyId={call.for.partyId} partyName={call.for.partyName} /> : null}
    </View>
  );
}

/** What waits for their answer, their own review, which waits for late work of ours, and what the sponsor still has to decide about them. */
function Raised({ delivered, reviews, decisions }: { delivered: CallTopics['delivered']; reviews: readonly CallReview[]; decisions: CallTopics['decisions'] }) {
  const { locale } = useLook();
  const { go, openTask, today } = useDayPage();
  const w = callDayWords(locale, today);
  return (
    <View style={{ gap: 20 }}>
      {delivered.length ? (
        <View role="region" aria-label={w.alone.delivered}>
          <Heading size="name">{w.alone.delivered}</Heading>
          <Rows>
            {delivered.map((d) => (
              <DatedRow key={d.taskId} when={{ on: d.on }} today={today} name={d.name} note={w.askedOf(d.asked)} open={openTask(d.taskId)} />
            ))}
          </Rows>
        </View>
      ) : null}
      {reviews.map((review) => (
        <View key={review.taskId} role="region" aria-label={`${w.alone.review}${reviews.length > 1 ? `: ${review.name}` : ''}`}>
          <Heading size="name">{w.alone.review}</Heading>
          {reviews.length > 1 ? (
            <Words as="note" tone="mute" record="longer">
              {review.name}
            </Words>
          ) : null}
          <Aloud>
            {w.aloudOf({ days: review.workingDays, from: review.start, to: review.finish, after: review.after.length })}
            {review.clause ? (
              <>
                {' '}
                <Words as="small" tone="mute" piece>
                  {clauseLabel(locale, review.clause)}
                </Words>
              </>
            ) : null}
          </Aloud>
          <View style={{ marginTop: 4 }}>
            <Rows>
              {review.after.map((late) => (
                <DatedRow key={late.taskId} when={{ on: late.finish }} today={today} name={late.name} open={openTask(late.taskId)} />
              ))}
            </Rows>
          </View>
        </View>
      ))}
      {decisions.length ? (
        <View role="region" aria-label={w.alone.sponsor}>
          <Heading size="name">{w.alone.sponsor}</Heading>
          <Rows>
            {decisions.map((decision) => (
              <Row key={decision.decisionId} plain name={decision.question} note={w.decideOf(decision.decideBy)} open={go({ href: `${PAGE_HREF.decisions}/${decision.decisionId}` })} />
            ))}
          </Rows>
        </View>
      ) : null}
    </View>
  );
}

/** The key date in the contract, if the rest goes to plan and at the pace so far, one a line, with what would bring the contract's back. Once what it dates was delivered there is no forecast to give. */
function KeyDate({ of, back }: { of: NonNullable<CallTopics['keyDate']>; back: CallTopics['bringsBack'] }) {
  const { locale } = useLook();
  const { go, say, today } = useDayPage();
  const w = callDayWords(locale, today);
  const heading = w.namedOf(of.name ?? '');
  const own = of.contract && ownDay({ on: of.contract, off: of.off });
  const days: { on: string; basis: SlipBasis }[] = [
    ...(of.contract ? [{ on: of.contract, basis: 'due' as const }] : []),
    ...(of.delivered ? [] : [{ on: of.dates.earliest, basis: 'plan' as const }, ...(of.dates.likely ? [{ on: of.dates.likely, basis: 'pace' as const }] : [])]),
  ];
  const slips = of.contract !== null && !of.delivered && of.dates.earliest > of.contract;
  return (
    <View role="region" aria-label={heading}>
      <Heading size="name">{heading}</Heading>
      <View role="list" style={{ marginTop: 6, gap: 6 }}>
        {days.map(({ on, basis }) => {
          const late = of.contract !== null && on > of.contract ? calendarDaysBetween(of.contract, on) : 0;
          return (
            <View key={basis} role="listitem" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
              <Words as="name" tone={late ? 'lateInk' : 'ink'} piece>
                {say.date(basis === 'due' ? own! : on)}
              </Words>
              <Words as="note" tone="mute">
                {[slipBasis(locale, [basis], true), basis === 'due' && of.off ? slipSoBy({ locale, today }, of.off) : null, basis === 'due' ? of.source && clauseLabel(locale, of.source) : late ? slipLateness(locale, late) : null].filter(Boolean).join(' · ')}
              </Words>
            </View>
          );
        })}
      </View>
      {of.delivered ? <Words style={{ marginTop: 10 }}>{deliveryWords(locale, today, of.delivered).line}</Words> : null}
      {back.map((change) => (
        <View key={change.scenarioId} style={{ marginTop: 14 }}>
          <Words weight="500" record="longer">
            {change.name}
          </Words>
          <Words as="note" tone="mute">
            {w.bringsOf(own!)}
          </Words>
          <Acts>
            <Act small {...go({ href: `${PAGE_HREF.whatIf}/${change.scenarioId}` })}>
              {w.alone.see}
            </Act>
          </Acts>
        </View>
      ))}
      {slips && !back.length ? (
        <Acts>
          <Act small {...go({ href: PAGE_HREF.whatIf })}>
            {say.bringsBack(own!, false)}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

/** The one hard thing to say on this call, chosen by Deputy from everything on the project. It is kept as today's meeting with them, so it is there when the page is opened again. */
function OneTopic({ partyId, partyName }: { partyId: string; partyName: string }) {
  const { locale, m } = useLook();
  const { go, projectId, today } = useDayPage();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const w = callDayWords(locale, today);
  const offered = useQuery(trpc.ask.offered.queryOptions()).data?.offered === true;
  const briefs = useQuery(trpc.briefs.list.queryOptions({ projectId }));
  const create = useMutation({
    mutationFn: () => client.briefs.create.mutate({ projectId, with: 'client', partyId, meetsOn: today, title: null, language: locale }),
    meta: { saysWhy: true },
    onSuccess: () => qc.invalidateQueries(trpc.briefs.pathFilter()),
  });
  const kept = briefs.data?.find((b) => b.with === 'client' && b.meetsOn === today && b.partyName === partyName);
  if (kept) return <Kept id={kept.id} title={m.brief.topicTitle} whole={{ words: w.alone.whole, ...go({ href: `/today/brief/${kept.id}` }) }} />;
  if (!offered || !briefs.data) return null;
  return (
    <View style={{ gap: 8 }}>
      <Acts>
        <Act onPress={() => create.mutate()} waiting={create.isPending}>
          {w.alone.topic}
        </Act>
      </Acts>
      {create.error ? <NotSaved error={create.error} /> : null}
    </View>
  );
}

function Kept({ id, title, whole }: { id: string; title: string; whole: { words: string } & ReturnType<ReturnType<typeof useDayPage>['go']> }) {
  const brief = useMeeting(id);
  const { words, ...to } = whole;
  return (
    <View role="region" aria-label={isolate(title)}>
      <Heading size="name">{title}</Heading>
      {brief.data ? <TopicBody brief={brief.data} /> : brief.isError ? <NotLoaded error={brief.error} onRetry={() => void brief.refetch()} /> : <Loading blocks={[{ kind: 'drawing', height: 96 }]} />}
      <Acts>
        <Act small {...to}>
          {words}
        </Act>
      </Acts>
    </View>
  );
}
