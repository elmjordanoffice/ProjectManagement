/**
 * Knowledge (docs/knowledge-and-archive.md sections 13 to 15), for every member of the organisation and no guest: the lessons
 * of other projects that fit the open one, what each cost and what to do this time, or else the lessons themselves, and under
 * them the Library. An item, and adding one, stand beside the page, also at an address of their own.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { KNOWLEDGE_KINDS, type KnowledgeKind } from '@almodeer/domain';
import { formatNumber, headlines, interpolate, knowledgePageWords, lessonsFrom } from '@almodeer/i18n';
import { Act, Acts, Band, Brief, Go, LargeThing, Loading, Menu, NotLoaded, Tool, useInFrame, useLanding, useLook, useTell, Words, type Headline } from '../../kit';
import { useSpots } from '../../kit/sheet';
import { useShut } from '../../state/goOn';
import { useSession } from '../../state/session';
import { DotsThreeIcon } from '../../ui/icons';
import { useLibrary, useOffers, useOrgLessons, useReadsKnowledge, type Library as Kept, type Offer, type OrgLessons } from '../data';
import { itemHref, KNOWLEDGE_HOME } from '../place';
import { AddPanel } from './AddPanel';
import { ItemPanel } from './ItemPanel';
import { Library } from './Library';
import { answeredPlace, OfferRow } from './Offered';
import { LessonRows } from './Things';
import { OwnerPanel } from './OwnerPanel';
import { RiskPanel } from './RiskPanel';
import { ByPanel } from './panels';
import { useAddress } from './useAddress';
import { newest, tagsOf, thingsOf, WHOLE, worstFirst, type Narrowing, type Touch } from './ways';

const NO_OFFERS: readonly Offer[] = [];
/** How many lessons stand under the words that count them before the rest are a press away. */
const SHOWN = 5;

/** `at`: what its address opens beside it. */
export function KnowledgePage({ at }: { at?: 'item' | 'new' }) {
  const { m } = useLook();
  const name = m.knowledge.title;
  useInFrame({ name });
  const reads = useReadsKnowledge();
  const { project } = useSession();
  const lessons = useOrgLessons();
  const library = useLibrary();
  const offers = useOffers();
  if (!reads) return <Brief name={name} top={<LargeThing says={{ lines: [m.knowledge.guestsOnly] }} />} />;
  const failed = [lessons, library].find((q) => q.error && !q.data);
  // The lessons that fit decide what the page says first, so it waits for them where there are any to wait for.
  if (!lessons.data || !library.data || (offers.isLoading && !offers.data))
    return <Brief name={name} top={failed ? <NotLoaded error={failed.error} onRetry={() => (void lessons.refetch(), void library.refetch())} /> : <Loading blocks={[{ kind: 'large' }, { kind: 'rows', count: 4 }]} />} />;
  return <Kept key={project?.id} lessons={lessons.data} library={library.data} offers={offers.data?.canManage ? offers.data.offers : null} at={at} />;
}

type Beside = { is: 'item'; id: string } | { is: 'add'; kind: KnowledgeKind | null } | { is: 'by' } | { is: 'owner'; of: Touch } | { is: 'risk'; of: Offer };

function Kept({ lessons: org, library, offers, at }: { lessons: OrgLessons; library: Kept; offers: readonly Offer[] | null; at: 'item' | 'new' | undefined }) {
  const { locale, layout, m } = useLook();
  const w = knowledgePageWords(locale);
  const { today } = library;
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; kind?: string; view?: string }>();
  const address = useAddress();
  const { looking, put } = address;
  const { project, orgRole } = useSession();
  const { spot, goTo } = useSpots();
  const asked = (KNOWLEDGE_KINDS as readonly string[]).includes(params.kind ?? '') ? (params.kind as KnowledgeKind) : null;
  const [open, setOpen] = useState<Beside | null>(at === 'item' && params.id ? { is: 'item', id: params.id } : at === 'new' ? { is: 'add', kind: asked } : null);
  // A panel that its own address opened leads back to the page it stands beside.
  const shut = useShut(open, (to) => (at ? router.replace(KNOWLEDGE_HOME) : setOpen(to)));
  const show = (id: string) => (at ? router.replace(itemHref(id) as Href) : setOpen({ is: 'item', id }));

  // What is answered here stays where it stood until the page is left.
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const stays = (lessonId: string) => setAnswered((was) => new Set([...was, lessonId]));
  const land = useLanding();
  const tell = useTell();
  const lessonOf = useMemo(() => new Map(org.lessons.map((l) => [l.id, l])), [org.lessons]);
  const costOf = (o: Offer) => lessonOf.get(o.lessonId)?.costOrSaving ?? null;
  const all = offers ?? NO_OFFERS;
  const waiting = all.filter((o) => o.answer === null);
  const used = all.filter((o) => o.answer === 'useful' || o.answer === 'made_risk');
  const here = waiting.length || answered.size ? all.filter((o) => o.answer === null || answered.has(o.lessonId)) : used;
  const rows = worstFirst(here, costOf);
  const lead = rows.find((o) => o.answer === null);
  const elsewhere = org.lessons.filter((l) => l.projectId !== project?.id);
  const others = elsewhere.length;
  const h = headlines.knowledge;
  const say = { locale, today };
  const says: Headline = waiting.length ? h.fit(say, { n: waiting.length }) : used.length ? h.used(say, { n: used.length }) : !org.lessons.length ? h.none(say) : others ? h.clear(say, { n: others }) : h.own(say, { n: org.lessons.length });
  // With none to answer here, the lessons that the page counts stand under it themselves.
  const named = rows.length ? [] : newest(thingsOf(others ? elsewhere : org.lessons, [])).flatMap((t) => ('lesson' in t ? [t.lesson] : []));
  const from = (of: readonly Offer[]) => lessonsFrom(locale, [...new Set(of.map((o) => o.projectName))], of.every((o) => o.why.some((r) => r.kind === 'client')));
  const line = waiting.length ? from(waiting) : used.length ? from(used) : !org.lessons.length ? w.first : offers && others ? w.clear : w.open;
  const manages = offers !== null;
  const phone = layout === 'phone';
  // A phone has the first lesson and its answer in sight, so where the lessons come from is said under them.
  const below = phone && rows.length > 0;

  // A page that sends its reader to the Library brings them to it, and one that starts looking begins at the field.
  const sent = params.view === 'library';
  const was = useRef(looking);
  useEffect(() => {
    if (!sent) return;
    const wait = setTimeout(() => goTo('library', true), 60);
    return () => clearTimeout(wait);
  }, [sent, goTo]);
  useEffect(() => {
    if (was.current === looking) return;
    was.current = looking;
    goTo('library', true);
  }, [looking, goTo]);

  const tags = tagsOf(thingsOf(org.lessons, library.items), 40);
  const narrow = (to: Narrowing) => {
    setOpen(null);
    put({ kind: 'lesson', tag: null, narrow: to });
    requestAnimationFrame(() => goTo('library'));
  };
  const fillsTemplates = orgRole === 'owner' || orgRole === 'admin';
  const ways = [...(org.lessons.length ? [{ words: w.more.lessons, onPress: () => setOpen({ is: 'by' }) }] : []), ...(fillsTemplates ? [{ words: w.more.templates, href: '/organisation/templates' as const }] : [])];
  return (
    <Brief
      name={m.knowledge.title}
      starts={looking ? 'quiet' : 'paper'}
      end={ways.length ? <Menu label={w.more.label} button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={w.more.label} opens={opens} onPress={onPress} />} groups={[ways]} /> : undefined}
      top={
        looking ? null : (
          <>
            <LargeThing says={says} />
            {below ? null : (
              <Words tone="mute" style={{ marginTop: 8, maxWidth: 640 }}>
                {line}
              </Words>
            )}
            {!org.lessons.length && manages ? (
              <View style={{ marginTop: 20 }}>
                <Acts>
                  <Go wide={phone} href="/plan/decisions?view=lessons">
                    {w.write}
                  </Go>
                </Acts>
              </View>
            ) : null}
            {rows.length ? (
              <View role="list" aria-label={says.lines.join(' ')} style={{ marginTop: phone ? 20 : 36 }}>
                {rows.map((offer, i) => (
                  <OfferRow
                    key={offer.lessonId}
                    offer={offer}
                    lesson={lessonOf.get(offer.lessonId) ?? null}
                    all={rows.map(costOf)}
                    today={today}
                    first={!i}
                    leads={offer === lead}
                    onOwner={(of) => setOpen({ is: 'owner', of })}
                    onRisk={() => setOpen({ is: 'risk', of: offer })}
                    onAnswered={() => stays(offer.lessonId)}
                  />
                ))}
              </View>
            ) : null}
            {below ? <Words tone="mute">{line}</Words> : null}
            {named.length ? (
              <View style={{ marginTop: phone ? 16 : 28 }}>
                <LessonRows of={named.slice(0, SHOWN)} label={says.lines.join(' ')} today={today} />
                {named.length > SHOWN ? (
                  <Acts>
                    <Act
                      small
                      onPress={() => {
                        put({ kind: 'lesson', narrow: WHOLE });
                        requestAnimationFrame(() => goTo('library'));
                      }}
                    >
                      {interpolate(w.library.all, { count: formatNumber(locale, named.length) })}
                    </Act>
                  </Acts>
                ) : null}
              </View>
            ) : null}
          </>
        )
      }
    >
      <Band ground="quiet" close={looking}>
        <View ref={spot('library')}>
          <Library lessons={org.lessons} items={library.items} above={new Set(rows.map((o) => o.lessonId))} named={new Set(named.map((l) => l.id))} today={today} address={address} onOpen={show} onAdd={(kind) => setOpen({ is: 'add', kind })} />
        </View>
      </Band>
      {open?.is === 'item' ? <ItemPanel key={open.id} id={open.id} today={today} tags={tags} onTag={(tag) => (at ? router.replace(`${KNOWLEDGE_HOME}?tag=${encodeURIComponent(tag)}`) : (setOpen(null), put({ tag })))} onClose={shut} /> : null}
      {open?.is === 'add' ? <AddPanel key={open.kind ?? 'any'} kind={open.kind} tags={tags} onAdded={show} onClose={shut} /> : null}
      {open?.is === 'by' ? <ByPanel lessons={org.lessons} onNarrow={narrow} onClose={shut} /> : null}
      {open?.is === 'owner' ? <OwnerPanel key={open.of.entryId} of={open.of} today={today} onClose={shut} /> : null}
      {open?.is === 'risk' && project ? (
        <RiskPanel
          key={open.of.lessonId}
          of={open.of}
          projectId={project.id}
          onClose={shut}
          onAdded={() => {
            stays(open.of.lessonId);
            if (shut()) land(answeredPlace(open.of.lessonId));
          }}
          onMade={() => {
            stays(open.of.lessonId);
            if (shut()) land(answeredPlace(open.of.lessonId));
            tell(w.did.made);
          }}
        />
      ) : null}
    </Brief>
  );
}
