/**
 * One lesson of the organisation (docs/knowledge-and-archive.md sections 13.2 and 15): the lesson itself, what it cost or saved
 * last time, what to do about it this time, and under that what happened where that adds to it, why it fits the open project and
 * what else is kept about it. Everyone reads it without who wrote it, the people in it or its records.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { interpolate, isolateName, joinList, knowledgePageWords, opening, recordedLine, slipDay, slipSum } from '@almodeer/i18n';
import { Act, Acts, BackTo, Band, Brief, Col, Cols, Facts, Heading, LargeThing, Loading, Menu, NotLoaded, NotShared, Row, Rows, Tool, useCopy, useInFrame, useLanding, useLook, useTell, Words, type MenuProps } from '../../kit';
import { errorCode } from '../../lib/trpc';
import { Subject, SubjectWhole } from '../../registers/Subject';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { Icon } from '../../ui/Icon';
import { DotsThreeIcon, LockSimpleIcon } from '../../ui/icons';
import { lostOf } from '../../ui/untilHere';
import { useLibrary, useOffers, useOrgLesson, useOrgLessons, useReadsKnowledge, type Offer, type OrgLesson } from '../data';
import { KNOWLEDGE_HOME } from '../place';
import { whyLines } from '../words';
import { Answers, answeredPlace, ThisTime, whyFits } from './Offered';
import { ItemPanel } from './ItemPanel';
import { OwnerPanel } from './OwnerPanel';
import { RiskPanel } from './RiskPanel';
import { ThingRow } from './Things';
import { near, saysMore, stepOf, tagsOf, thingsOf, type Touch } from './ways';

/** How much else is shown about the same thing before the rest is asked for. */
const NEAR = 5;

export function LessonPage() {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale);
  const back = { words: m.knowledge.title, href: KNOWLEDGE_HOME };
  useInFrame({ name: w.lesson.name, back });
  const reads = useReadsKnowledge();
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = useOrgLesson(id ?? null);
  const offers = useOffers();
  const name = w.lesson.name;
  if (!reads) return <Brief name={name} top={<LargeThing says={{ lines: [m.knowledge.guestsOnly] }} />} />;
  if (!lesson.data || (offers.isLoading && !offers.data))
    return (
      <Brief
        name={name}
        waiting
        back={<BackTo {...back} />}
        top={
          lesson.error && errorCode(lesson.error) === 'notFound' ? (
            <NotShared back={back} />
          ) : lesson.error ? (
            <NotLoaded error={lesson.error} onRetry={() => void lesson.refetch()} />
          ) : (
            <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 3 }]} />
          )
        }
      />
    );
  return <Read key={id} lesson={lesson.data.lesson} readsInProject={lesson.data.readsInProject} offer={offers.data?.canManage ? (offers.data.offers.find((o) => o.lessonId === id) ?? null) : null} />;
}

function Read({ lesson: l, readsInProject, offer }: { lesson: OrgLesson; readsInProject: boolean; offer: Offer | null }) {
  const { c, locale, m, layout } = useLook();
  const w = knowledgePageWords(locale);
  const { project: here, setProject } = useSession();
  const phone = layout === 'phone';
  const { copy, byHand } = useCopy(true);
  const library = useLibrary();
  const org = useOrgLessons();
  const [open, setOpen] = useState<{ is: 'owner'; of: Touch } | { is: 'item'; id: string } | { is: 'risk' } | null>(null);
  const shut = useShut(open, setOpen);
  const land = useLanding();
  const say = useTell();
  const today = library.data?.today ?? l.recordedOn;
  const at = { locale, today };
  const project = isolateName(locale, l.projectName);
  const cost = l.costOrSaving;
  const happened = saysMore(l.whatHappened, l.title, l.nextTime) ? l.whatHappened : null;
  const learned = saysMore(l.learned, l.title, l.nextTime, happened) ? l.learned : null;
  const things = thingsOf(org.data?.lessons ?? [], library.data?.items ?? []);
  const about = near(things, l);
  const lost = l.tags.length ? (lostOf(org) ?? lostOf(library)) : null;
  const more: MenuProps['groups'] = [
    [
      // Where the page already offers it, or it worked, or it has its answer, there is no risk to make of it.
      ...(offer && !offer.answer && cost?.kind !== 'saving' && stepOf(offer.touches, cost).is !== 'risk' ? [{ words: w.more.risk, onPress: () => setOpen({ is: 'risk' }) }] : []),
      { words: w.more.copy, onPress: () => void copy(globalThis.location?.href ?? '', w.lesson.copied) },
    ],
    l.tags.map((tag) => ({ words: interpolate(w.more.about, { tag }), href: `${KNOWLEDGE_HOME}?tag=${encodeURIComponent(tag)}` })),
  ].filter((group) => group.length);
  const written = (title: string, text: string | null, size: 'title' | 'name') =>
    text ? (
      <View style={{ gap: 6 }}>
        <Heading size={size}>{title}</Heading>
        <Words record="whole">{text}</Words>
      </View>
    ) : null;
  // The line over the answers says the first reason, so only what it leaves out stands further down.
  const fits = offer && !offer.answer ? whyFits(at, offer) : null;
  const why = whyLines(locale, offer?.touches.length ? offer.why.filter((r) => r.kind !== 'term') : (offer?.why ?? [])).filter((line) => line !== fits);
  return (
    <Brief
      name={w.lesson.name}
      beside={phone ? undefined : interpolate(w.lesson.beside, { project, date: slipDay(at, l.recordedOn) })}
      back={<BackTo words={m.knowledge.title} href={KNOWLEDGE_HOME} />}
      end={<Menu label={w.more.label} button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={w.more.label} opens={opens} onPress={onPress} />} groups={more} />}
      top={
        <>
          {byHand ? <View style={{ marginBottom: 20, maxWidth: 560 }}>{byHand}</View> : null}
          <Subject words={l.title} name={w.lesson.name} line={null} />
        </>
      }
      first={
        <>
          <SubjectWhole words={l.title} />
          <View style={{ gap: 16, maxWidth: 760 }}>
            {cost ? (
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10 }}>
                  <Words as="title" weight="600" figures>
                    {slipSum(locale, String(cost.amountMinor), l.digits, cost.currency)}
                  </Words>
                  <Words tone="mute">{w.last[cost.kind]}</Words>
                </View>
                {cost.how ? (
                  <Words tone="mute" record="whole" style={{ maxWidth: 640 }}>
                    {opening(cost.how)}
                  </Words>
                ) : null}
              </View>
            ) : null}
            {l.nextTime ? <ThisTime large>{l.nextTime}</ThisTime> : null}
            {offer ? (
              <View style={{ gap: 10 }}>
                {fits ? (
                  <Words as="note" tone="mute">
                    {fits}
                  </Words>
                ) : null}
                <Answers offer={offer} cost={cost} leads onOwner={(of) => setOpen({ is: 'owner', of })} onRisk={() => setOpen({ is: 'risk' })} />
              </View>
            ) : null}
            {phone ? (
              <Words as="note" tone="mute">
                {interpolate(w.lesson.beside, { project, date: slipDay(at, l.recordedOn) })}
              </Words>
            ) : null}
          </View>
        </>
      }
    >
      <Band ground="quiet">
        <Cols>
          <Col of={6}>
            <View style={{ gap: 28, maxWidth: 560 }}>
              {written(w.lesson.happened, happened, 'title')}
              {written(w.lesson.learned, learned, happened ? 'name' : 'title')}
              <View style={{ gap: 10 }}>
                <Words as="note" tone="mute">
                  {recordedLine(locale, l.recordedOn, l.stage)}
                </Words>
                {readsInProject ? (
                  <Acts>
                    <Act href={`/plan/decisions?view=lessons&entry=${l.id}`} before={() => setProject(l.projectId, { stay: true })}>
                      {interpolate(w.lesson.openIn, { project })}
                    </Act>
                  </Acts>
                ) : (
                  <View testID="lesson-source-closed" style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ paddingTop: 3 }}>
                      <Icon icon={LockSimpleIcon} size={16} color={c.mute} />
                    </View>
                    <Words as="note" tone="mute" style={{ flex: 1 }}>
                      {w.lesson.closed}
                    </Words>
                  </View>
                )}
              </View>
            </View>
          </Col>
          {offer && (why.length || offer.touches.length) ? (
            <Col of={6}>
              <Heading>{w.lesson.fits}</Heading>
              {why.length ? (
                <View style={{ marginTop: 4 }}>
                  {why.map((line) => (
                    <Words key={line} as="note" tone="mute">
                      {line}
                    </Words>
                  ))}
                </View>
              ) : null}
              {offer.touches.length ? (
                <View style={{ marginTop: 10 }}>
                  <Rows label={w.lesson.fits}>
                    {offer.touches.map((t) => (
                      <Row key={t.entryId} name={t.title} note={<Facts of={[w.lesson.kinds[t.kind], owns(t)]} />} open={{ href: `/plan/risks?entry=${t.entryId}` }} caret />
                    ))}
                  </Rows>
                </View>
              ) : null}
            </Col>
          ) : null}
        </Cols>
      </Band>
      {about.things.length ? (
        <Band>
          <Heading>{interpolate(w.lesson.about, { tags: joinList(locale, about.tags.map((tag) => isolateName(locale, tag))) })}</Heading>
          <Rows label={interpolate(w.lesson.about, { tags: joinList(locale, about.tags) })}>
            {about.things.slice(0, NEAR).map((t) => (
              <ThingRow key={t.id} of={t} labelled onOpen={(id) => setOpen({ is: 'item', id })} />
            ))}
          </Rows>
        </Band>
      ) : null}
      {lost ? <Band>{lost}</Band> : null}
      {open?.is === 'owner' ? <OwnerPanel key={open.of.entryId} of={open.of} today={today} onClose={shut} /> : null}
      {open?.is === 'risk' && here ? (
        <RiskPanel
          of={{ lessonId: l.id, title: l.title, nextTime: l.nextTime, projectName: l.projectName, touches: offer?.touches }}
          projectId={here.id}
          onClose={shut}
          onAdded={() => {
            if (shut()) land(answeredPlace(l.id));
          }}
          onMade={() => {
            if (shut()) land(answeredPlace(l.id));
            say(w.did.made);
          }}
        />
      ) : null}
      {open?.is === 'item' ? <ItemPanel key={open.id} id={open.id} today={today} tags={tagsOf(things, 40)} onTag={shut} onClose={shut} /> : null}
    </Brief>
  );

  function owns(t: Touch): string {
    const date = t.dueOn && t.kind === 'dependency' ? slipDay(at, t.dueOn) : null;
    if (!t.owner) return date ? interpolate(w.lesson.neededNoOwner, { date }) : w.lesson.noOwner;
    const name = isolateName(locale, t.owner.name);
    return date ? interpolate(w.lesson.neededFrom, { name, date }) : name;
  }
}
