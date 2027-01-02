import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { headlines, reviewPageWords, type ReviewPageWords } from '@almodeer/i18n';
import { Reach, Signs } from '../../drawings';
import { Act, BackTo, Band, Brief, Col, Cols, Go, Heading, LargeThing, Loading, Menu, NotLoaded, NotSaved, Panel, Row, Rows, Second, Acts, Tool, useInFrame, useLook, usePage, Words } from '../../kit';
import { httpStatus, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { NotYours, useToToday } from '../../today/call/CallBrief';
import { Icon } from '../../ui/Icon';
import { DotsThreeIcon, LockSimpleIcon, TrashIcon } from '../../ui/icons';
import { usePrivateReviews, type PrivateReview } from '../data';
import { decisionName, milestoneName, recordName } from '../reviewNames';
import { Habits } from './Habits';
import { OwnWords } from './OwnWords';
import { becameOf, daysOff, firstRows, firstToOpen, signRows, spanOf, type Became, type SignRow } from './read';
import { useKeep } from './useKeep';

/** While Deputy works on a suggestion, the review is read again this often. */
const POLL_MS = 1000;

/**
 * The private review of a milestone (docs/foresight.md section 9): what it can teach the project manager, for no one else. The
 * milestone is named first, and the large thing says what became of it; the reader's own words stand beside it, before any
 * evidence; then one picture of when the first sign of each thing came, and one habit to take from it. It names work and
 * never a person, and nothing in it is counted against anyone, scored, printed or shared.
 */
export function ReviewPage() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const trpc = useTRPC();
  const { locale } = useLook();
  const read = useQuery(trpc.privateReview.get.queryOptions({ id }, { enabled: !!id, refetchInterval: (q) => (q.state.data?.suggestion?.state === 'waiting' ? POLL_MS : false) }));
  if (read.data) return <TheReview key={read.data.id} review={read.data} />;
  // Another person's, or one that was deleted: the same as if it never was.
  if (read.isError && httpStatus(read.error) === 404) return <NotYours name={reviewPageWords(locale, '').name} />;
  return <OnItsWay top={read.isError ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : null} />;
}

/** The way to the reviews: the newest one that hasn't been read opens, and the others stand at its foot. Before the first there is the day it waits for. */
export function ReviewsPage() {
  const reviews = usePrivateReviews();
  const { locale } = useLook();
  const { projectRole } = useSession();
  if (!reviews.data) return <OnItsWay top={reviews.isError ? <NotLoaded error={reviews.error} onRetry={() => void reviews.refetch()} /> : null} />;
  const one = firstToOpen(reviews.data);
  if (one) return <Redirect href={`/today/review/${one.id}` as Href} />;
  // They are prepared for the project manager alone.
  return projectRole === 'manager' ? <NoneYet /> : <NotYours name={reviewPageWords(locale, '').name} />;
}

function useFrame(name: string) {
  const back = useToToday();
  useInFrame({ name, back: { words: back.words, href: back.href! } });
  return back;
}

function OnItsWay({ top }: { top: ReactNode }) {
  const { locale } = useLook();
  const { name } = reviewPageWords(locale, '');
  const back = useFrame(name);
  return <Brief name={name} waiting back={<BackTo {...back} />} top={top ?? <Loading blocks={[{ kind: 'large' }, { kind: 'title' }, { kind: 'drawing', height: 160 }, { kind: 'drawing', height: 240 }]} />} />;
}

/** The lock, and whose eyes it is for. */
function OnlyYou({ words }: { words: string }) {
  const { c, scale } = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
      <Icon icon={LockSimpleIcon} size={18 * Math.min(scale, 1.6)} color={c.mute} />
      <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
        {words}
      </Words>
    </View>
  );
}

const saysOf = (became: Became, words: Parameters<typeof headlines.review.passed>[0]) => ('n' in became ? headlines.review[became.is](words, { n: became.n }) : headlines.review[became.is](words));

function TheReview({ review }: { review: PrivateReview }) {
  const { layout, locale } = useLook();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const { facts, today } = review;
  const w = useMemo(() => reviewPageWords(locale, today), [locale, today]);
  const back = useFrame(w.name);
  const keeping = useKeep(review);
  const [removing, setRemoving] = useState(false);
  // Once it is deleted there is nothing here to stay for, whether or not the panel that asked still stands.
  const atPress = useGoOn();
  useEffect(() => {
    // Opening it marks it read, so what waits to be read on Today is counted again.
    void qc.invalidateQueries(trpc.privateReview.list.pathFilter());
  }, [qc, trpc]);
  const phone = layout === 'phone';
  const { milestone } = facts;
  const name = milestone.occasion === 'closing' ? w.closing : milestoneName(locale, milestone);
  const became = becameOf(review);
  const rows = signRows(review);
  const more = (
    <Menu label={w.more} groups={[[{ words: w.remove.do, icon: TrashIcon, onPress: () => setRemoving(true) }]]} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} />
  );
  const foot = <Foot review={review} w={w} />;
  const quiet = useFootOf(review);
  const when = w.when({ on: milestone.on, from: facts.from < milestone.on ? facts.from : null, reached: milestone.occasion !== 'passed' });
  return (
    <Brief
      name={w.name}
      back={<BackTo {...back} />}
      end={
        phone ? (
          more
        ) : (
          <>
            <OnlyYou words={w.only} />
            {more}
          </>
        )
      }
      top={
        <>
          <LargeThing says={{ lines: [name] }} record line={when} />
          {phone ? (
            <View style={{ marginTop: 10 }}>
              <OnlyYou words={w.only} />
            </View>
          ) : null}
        </>
      }
      first={
        <Cols apart={28}>
          <Col of={6}>
            <LargeThing level={2} says={saysOf(became, { locale, today })} />
            {review.archived ? (
              <Words as="note" tone="mute" style={{ marginTop: 10 }}>
                {w.archived}
              </Words>
            ) : null}
            {became.is === 'late' && !rows.length ? (
              <View style={{ marginTop: 28, maxWidth: 440 }}>
                <Reach from={facts.from < milestone.due! ? facts.from : milestone.due!} due={{ on: milestone.due!, words: w.heldDue(milestone.due!) }} on={{ on: milestone.on, words: w.heldOn(milestone.on) }} />
              </View>
            ) : null}
          </Col>
          <Col of={6}>
            <OwnWords review={review} w={w} keeping={keeping} />
          </Col>
        </Cols>
      }
    >
      {rows.length ? (
        <Band>
          <FirstSigns rows={rows} today={today} w={w} />
        </Band>
      ) : null}
      <Band>
        <Habits review={review} w={w} keeping={keeping} />
      </Band>
      {quiet ? <Band>{foot}</Band> : null}
      {removing ? <Remove id={review.id} name={name} w={w} atPress={atPress} onClose={() => setRemoving(false)} /> : null}
    </Brief>
  );
}

/** When the first sign of each thing came, against its own date, and of what had none, that it had none and how late it was. */
function FirstSigns({ rows, today, w }: { rows: readonly SignRow[]; today: string; w: ReviewPageWords }) {
  const { locale } = useLook();
  const [all, setAll] = useState(false);
  const shown = all ? rows : firstRows(rows);
  const span = spanOf(shown, today);
  return (
    <View>
      <Heading>{w.signs.title}</Heading>
      <Words as="note" tone="mute" style={{ marginTop: 4, maxWidth: 560 }}>
        {w.signs.what}
      </Words>
      <View style={{ marginTop: 20 }}>
        <Signs
          today={today}
          now={span.now}
          from={span.from}
          to={span.to}
          label={w.signs.title}
          marks={w.signs.key}
          rows={shown.map(({ fact, came, sign, late, milestone, open }) => {
            const name = recordName(locale, fact);
            return { id: fact.id, name, on: fact.eventOn, said: w.row(name, fact.eventOn, came), sign: sign && { on: sign.on, ...w.sign({ ...sign, came }) }, none: { ...w.noSign(late, milestone), until: late?.on ?? null }, milestone, open };
          })}
        />
      </View>
      {shown.length < rows.length ? (
        <View style={{ marginTop: 14 }}>
          <Act small onPress={() => setAll(true)}>
            {w.allOf(rows.length)}
          </Act>
        </View>
      ) : null}
    </View>
  );
}

const useOthers = (id: string) => (usePrivateReviews().data ?? []).filter((r) => r.id !== id);

/** Whether the review has decisions or other reviews to end on. */
const useFootOf = ({ id, facts }: PrivateReview): boolean => useOthers(id).length + facts.decisions.length > 0;

/** One list at the end. By itself on a wide page it has its name beside it, as what stands over it has, so that no half is left empty. */
function Ending({ title, alone, children }: { title: string; alone: boolean; children: ReactNode }) {
  const { wide } = usePage();
  const name = <Heading size="name">{title}</Heading>;
  const rows = <Rows label={title}>{children}</Rows>;
  return alone && wide ? (
    <>
      <Col of={6}>{name}</Col>
      <Col of={6}>{rows}</Col>
    </>
  ) : (
    <Col of={6} narrow={alone ? 12 : 6}>
      {name}
      {rows}
    </Col>
  );
}

/** The end of the page, quiet: the questions decided on the way, each answered on its own page, and the other reviews, the newest first. */
function Foot({ review, w }: { review: PrivateReview; w: ReviewPageWords }) {
  const { locale } = useLook();
  const others = useOthers(review.id);
  const { decisions } = review.facts;
  return (
    <Cols>
      {decisions.length ? (
        <Ending title={w.decisions.title} alone={!others.length}>
          {decisions.map((d) => (
            // A decision opens for whoever still sees the project.
            <Row key={d.id} name={decisionName(locale, { name: d.question, on: d.decidedOn })} note={w.decided(d)} open={review.onProject ? { href: `/run/decisions/${d.id}` } : undefined} caret={review.onProject} />
          ))}
        </Ending>
      ) : null}
      {others.length ? (
        <Ending title={w.others.title} alone={!decisions.length}>
          {others.map((r) => (
            <Row key={r.id} name={milestoneName(locale, { name: r.milestone, on: r.milestoneOn })} note={w.other({ on: r.milestoneOn, reached: r.occasion !== 'passed', days: daysOff(r) })} open={{ href: `/today/review/${r.id}` }} caret />
          ))}
        </Ending>
      ) : null}
    </Cols>
  );
}

/** It asks once, because a review that is deleted can't be brought back. */
function Remove({ id, name, w, atPress, onClose }: { id: string; name: string; w: ReviewPageWords; atPress: ReturnType<typeof useGoOn>; onClose: () => void }) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const router = useRouter();
  const say = useSaid();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const goOn = atPress();
    try {
      await client.privateReview.remove.mutate({ id });
      goOn(() => router.replace('/today' as Href));
      say.success(w.remove.done);
      void qc.invalidateQueries(trpc.privateReview.list.pathFilter());
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.removeOf(name)}
      foot={
        <View style={{ gap: 12 }}>
          {error ? <NotSaved error={error} /> : null}
          <Acts>
            <Go onPress={() => void remove()} waiting={busy}>
              {w.remove.do}
            </Go>
            <Second onPress={onClose}>{w.remove.keep}</Second>
          </Acts>
        </View>
      }
    >
      <Words>{w.remove.why}</Words>
    </Panel>
  );
}

/** Before the first milestone: which one it waits for, and how far off that is. */
function NoneYet() {
  const { project } = useSession();
  const trpc = useTRPC();
  const next = useQuery(trpc.privateReview.next.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  // Null is the server's own word that no milestone is left to wait for.
  if (next.data !== undefined) return <StillToCome next={next.data} />;
  return <OnItsWay top={next.isError ? <NotLoaded error={next.error} onRetry={() => void next.refetch()} /> : null} />;
}

function StillToCome({ next }: { next: AppRouterOutputs['privateReview']['next'] }) {
  const { layout, locale } = useLook();
  const today = next?.today ?? '';
  const w = reviewPageWords(locale, today);
  const back = useFrame(w.name);
  const phone = layout === 'phone';
  return (
    <Brief
      name={w.name}
      back={<BackTo {...back} />}
      end={phone ? undefined : <OnlyYou words={w.only} />}
      top={
        <>
          <LargeThing says={headlines.review.none({ locale, today })} line={w.opensAt(next?.name ?? null)} />
          {phone ? (
            <View style={{ marginTop: 10 }}>
              <OnlyYou words={w.only} />
            </View>
          ) : null}
        </>
      }
      first={
        <>
          {next ? (
            <View style={{ marginBottom: 20, maxWidth: 560 }}>
              <Reach from={next.from < next.on ? next.from : next.today} due={{ on: next.on, words: w.heldDue(next.on) }} today={next.today} />
            </View>
          ) : null}
          <Act href="/plan/schedule">{w.first.schedule}</Act>
        </>
      }
    />
  );
}
