import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { deliveredOf } from '@almodeer/domain';
import { deliveryWords, headlines, slipWords } from '@almodeer/i18n';
import { Countdown } from '../../drawings';
import { Act, Band, Brief, LargeThing, NotLoaded, useInFrame, useLook, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { HowWeKnow } from '../../status/HowWeKnow';
import type { StatusView } from '../../status/data';
import { DayProvider, useDayPage } from '../day';
import { useDay, type Day } from '../dayData';
import { Panels } from '../Panels';
import { NoDay, SmallFoot } from '../was/Parts';
import { Around } from '../party/Around';
import { ANY_DAY, usePartyWords } from '../party/usePartyDay';
import { stoodOf } from '../sponsor/sponsor';
import { Standing, useStanding } from '../sponsor/Standing';

/** What someone who follows the project may read of it, each part waiting or failing by itself. */
function useFollowed(projectId: string) {
  const trpc = useTRPC();
  const { orgRole } = useSession();
  // The status stays on our side, so whoever follows from outside the organisation isn't asked about it and isn't told there is one.
  const told = orgRole !== 'guest';
  return {
    told,
    project: useQuery(trpc.projects.get.queryOptions({ projectId })),
    status: useQuery(trpc.status.read.queryOptions({ projectId }, { enabled: told })),
    papers: useQuery(trpc.projects.documents.queryOptions({ projectId })),
    people: useQuery(trpc.projects.people.queryOptions({ projectId })),
  };
}

type Followed = ReturnType<typeof useFollowed>;

/**
 * Today for whoever follows a project without working on it: an observer, from our side or from outside, and the
 * organisation's own leaders. Nothing here can need them, so the page is how the project stands, or for an outsider the
 * contract's date; then what was shared with them and who to ask.
 */
export function ObserverToday({ projectId }: { projectId: string }) {
  const { m } = useLook();
  const read = useDay(projectId, { plan: false, matters: false });
  const project = useSession().projects.find((p) => p.id === projectId)!;
  const reads = useFollowed(projectId);
  const today = reads.project.data?.today;
  if (!today || (reads.told && reads.status.isPending)) return <NoDay name={m.nav.spaces.today} read={today ? reads.status : reads.project} />;
  const day: Day = { ...read, list: { project, role: 'observer', today, matters: [], later: [], comingUp: [], people: 0 } };
  return (
    <DayProvider key={projectId} day={day} asked={null}>
      <TheDay reads={reads} />
      <Panels />
    </DayProvider>
  );
}

function TheDay({ reads }: { reads: Followed }) {
  const { layout, m } = useLook();
  const { go, me, over, say, shut, today } = useDayPage();
  const words = usePartyWords();
  useInFrame({ name: m.nav.spaces.today });
  const status = reads.status.data;
  const stands = !!status || reads.status.isError;
  return (
    <>
      <Brief name={say.greet(new Date().getHours(), me)} beside={say.day(today)} home ends={stands ? 'paper' : 'quiet'} end={layout === 'phone' ? <View /> : undefined} top={status ? <Stands status={status} /> : <GoLive reads={reads} />}>
        {stands ? <Band ground="quiet">{status ? <Standing home={stoodOf(status, today)} leads /> : <NotLoaded error={reads.status.error} onRetry={() => void reads.status.refetch()} />}</Band> : null}
        <Band ground={stands ? undefined : 'quiet'}>
          <Around reads={reads} />
          <SmallFoot>
            <Act small {...go({ href: '/report/stages' })}>
              {words.stageIs(m.stages[reads.project.data!.phase])}
            </Act>
          </SmallFoot>
        </Band>
      </Brief>
      {status ? <HowWeKnow open={over === 'know'} onClose={shut} view={status} budget={null} talk={false} /> : null}
    </>
  );
}

const Stands = ({ status }: { status: StatusView }) => <LargeThing says={useStanding(stoodOf(status, useDayPage().today))} />;

/** The contract's date for go-live with the days until it, or the day the project went live. That there is a forecast isn't said. */
function GoLive({ reads }: { reads: Followed }) {
  const { layout, locale } = useLook();
  const { say, today } = useDayPage();
  const { finishesOn, keyDate } = reads.project.data!;
  const at = { locale, today };
  const live = keyDate?.done ? (keyDate.doneOn ?? finishesOn) : null;
  const waits = !live && keyDate?.deliveredOn ? deliveredOf({ status: 'not_started', deliveredOn: keyDate.deliveredOn, deliveredTo: keyDate.deliveredTo, dates: finishesOn ? [finishesOn] : [] }) : null;
  const delivery = waits && deliveryWords(locale, today, waits);
  return (
    <>
      <LargeThing says={live ? headlines.project.live(at, { on: live }) : waits ? headlines.project.delivered(at, { on: waits.on }) : finishesOn ? headlines.project.goLive(at, { on: finishesOn }) : headlines.project.undated(at)} />
      {delivery ? (
        <Words as="note" tone="mute" style={{ marginTop: 12 }}>
          {[delivery.after, delivery.waits].filter((bit) => bit !== null).join(slipWords(locale).comma)}
        </Words>
      ) : null}
      {finishesOn && !live && !waits && finishesOn > today ? (
        <View style={{ marginTop: layout === 'phone' ? 28 : 32 }}>
          <Countdown today={today} until={finishesOn} calendar={ANY_DAY} notes={[{ on: finishesOn, words: say.clear.contract }]} />
        </View>
      ) : null}
    </>
  );
}
