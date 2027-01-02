import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { readsTeamChannel, type RecordKind } from '@almodeer/domain';
import { talkWords } from '@almodeer/i18n';
import { bandPad, WIDE as READ } from '@almodeer/tokens';
import { Act, Acts, Filter, Loading, Menu, NotLoaded, NotSaved, NotShared, Target, Tool, UnderTheBar, useInFrame, useLook, useScroller, useTabBarTop, useTell, Workbench, Words, type MenuWay, type Press } from '../kit';
import { PageArea, type Page } from '../kit/Page';
import { PageGround } from '../kit/PageGround';
import { Fade } from '../kit/Fade';
import type { Follow } from '../kit/frame/room';
import { slides } from '../kit/frame/useAside';
import { useFolding } from '../kit/frame/useFolding';
import { useKeysRoom } from '../kit/frame/useKeysRoom';
import { useTiled } from '../kit/tiles/look';
import { ToolTile } from '../kit/tiles/Tile';
import { useHeadRoom } from '../kit/tiles/TilePage';
import { useEdges } from '../kit/tiles/useEdges';
import { useRealWidth } from '../kit/tiles/useRealWidth';
import { BenchLine } from '../kit/Workbench';
import { httpStatus, useTRPC } from '../lib/trpc';
import { useShut } from '../state/goOn';
import { useSession, type ProjectSummary } from '../state/session';
import { Icon } from '../ui/Icon';
import { ArrowUpRightIcon, CaretDownIcon, CaretRightIcon, ChatCircleTextIcon, DotsThreeIcon, EyeIcon, EyeSlashIcon, ListChecksIcon, MagnifyingGlassIcon, MegaphoneIcon, PushPinIcon, QuotesIcon } from '../ui/icons';
import { OFF_PAPER } from '../ui/web';
import { useChannel, useKept, type RecordedView } from './data';
import { announcements, everyMessage, type Held, type Said } from './hold';
import { outbox, useOutboxPlace } from './outbox';
import { Keep } from './Keep';
import { Announce, FilesAndPins, Find, Photo, Remove, SaidElsewhere } from './Panels';
import { lineOf } from './record';
import { Recorded } from './Recorded';
import { SaidWords } from './Saying';
import { APART, CARDS, LEAN, Stream, type StreamHandle } from './Stream';
import { TalkContext, useActs, useTalk, type Answering, type Opened, type Talk } from './talk';
import { TurnInto } from './TurnInto';
import { Write } from './Write';

/** From this wide, what waits to be recorded stands beside the words it came from. */
const WIDE = 1200;
/** Letters this large leave no room to keep the page's head in sight. */
const LARGE = 1.6;
/** Nor does a window this low. */
const LOW = 560;
/** How long a message that was gone to stays lit. */
const LIT = 2400;
/** The messages pass out of sight over the writing box, so no line is cut through. */
const FADE = 28;

/** What the project's own people say about its work, and what of it becomes a commitment, a decision or another record (docs/conversation.md). */
export function ConversationPage() {
  const { m } = useLook();
  const { project, projectRole, org } = useSession();
  const name = m.conversation.title;
  useInFrame({ name });
  if (!project || !readsTeamChannel({ orgRole: org.role, projectRole })) return <NotYours name={name} />;
  return <Open key={project.id} project={project} name={name} />;
}

function NotYours({ name }: { name: string }) {
  const { m } = useLook();
  return (
    <Workbench name={name} flow>
      <NotShared back={{ words: m.nav.spaces.today, href: '/today' }} />
    </Workbench>
  );
}

function Open({ project, name }: { project: ProjectSummary; name: string }) {
  const { message } = useLocalSearchParams<{ message?: string }>();
  // Where it opens stays as it was: a message gone to from here is found in what is held, or read around.
  const [around, setAround] = useState<string | null>(message ?? null);
  const seen = useRef(message);
  useEffect(() => {
    if (message === seen.current) return;
    seen.current = message;
    if (message) setAround(message);
  }, [message]);
  const channel = useChannel(project.id, around);
  const { page } = channel;
  if (page.isError && !page.data) {
    if (httpStatus(page.error) === 404) return around ? <Gone name={name} onNewest={() => setAround(null)} /> : <NotYours name={name} />;
    return (
      <Workbench name={name} flow>
        <NotLoaded error={page.error} onRetry={() => void page.refetch()} />
      </Workbench>
    );
  }
  if (!page.data)
    return (
      <Workbench name={name} flow>
        <Loading blocks={[{ kind: 'button' }, { kind: 'rows', count: 6 }]} />
      </Workbench>
    );
  return <Channel key={around ?? 'newest'} project={project} held={page.data} channel={channel} around={setAround} at={around} />;
}

/** The message its address names isn't there, or not for this reader: the page opens at the newest. */
function Gone({ name, onNewest }: { name: string; onNewest: () => void }) {
  useEffect(onNewest, [onNewest]);
  return (
    <Workbench name={name} flow>
      <Loading blocks={[{ kind: 'button' }, { kind: 'rows', count: 6 }]} />
    </Workbench>
  );
}

interface ChannelProps {
  project: ProjectSummary;
  held: Held;
  channel: ReturnType<typeof useChannel>;
  around: (messageId: string | null) => void;
  at: string | null;
}

/** Its line stands on the page's ground, and all that is said and written on one tile. */
function Channel(props: ChannelProps) {
  return (
    <PageGround>
      <Talking {...props} />
    </PageGround>
  );
}

function Talking({ project, held, channel, around, at }: ChannelProps) {
  const { dir, layout, locale, scale, window } = useLook();
  const { space } = useTiled();
  const { over, sides } = useHeadRoom();
  const { projectRole } = useSession();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const router = useRouter();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const tell = useTell();
  const w = useMemo(() => talkWords(locale, held.today, held.timeZone), [locale, held.today, held.timeZone]);
  const { waiting, recorded } = useKept(project.id);
  const acts = useActs(project.id, w, channel);
  const phone = layout === 'phone';
  const edges = useEdges();
  // A phone's tile is a sheet as wide as its window.
  const [start, far] = phone ? [0, 0] : [edges.start, edges.end];
  const { width, ...measured } = useRealWidth(window.width - start - far - space.pad * 2);
  const page = useMemo<Page>(() => ({ width, wide: width / scale >= READ, pad: bandPad[layout] }), [width, scale, layout]);
  const wide = layout === 'desktop' && window.width >= WIDE && scale < LARGE;
  const [opened, setOpened] = useState<{ what: Opened; kind: RecordKind } | null>(null);
  const [answering, setAnswering] = useState<Answering>(null);
  const [lit, setLit] = useState<string | null>(at);
  const stream = useRef<StreamHandle | null>(null);
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  const does = waiting.data?.does ?? null;
  const cards = useMemo(() => waiting.data?.cards ?? [], [waiting.data]);
  const shows = view === 'recorded' ? 'recorded' : 'messages';

  // Deputy is asked to read what is new when a manager opens the page; the server says whether it does.
  const { mutate: prepare } = useMutation(trpc.conversationRecords.prepare.mutationOptions({ onSuccess: () => qc.invalidateQueries(trpc.conversationRecords.waiting.pathFilter()), meta: { saysWhy: true } }));
  const asks = manages && held.channel.may.write;
  useEffect(() => {
    if (asks) prepare({ projectId: project.id, language: locale });
  }, [asks, prepare, project.id, locale]);

  useEffect(() => {
    if (!lit) return;
    const wait = setTimeout(() => setLit(null), LIT);
    return () => clearTimeout(wait);
  }, [lit]);

  const show = useCallback((next: 'recorded' | 'messages') => router.setParams({ view: next === 'recorded' ? 'recorded' : undefined }), [router]);
  const asked = useRef<string | null>(null);
  const to = useCallback(
    (messageId: string) => {
      setOpened((now) => (now && layout !== 'desktop' ? null : now));
      if (!everyMessage(held).some((m) => m.id === messageId)) return around(messageId);
      setLit(messageId);
      if (shows === 'recorded') {
        // The messages are drawn again first.
        asked.current = messageId;
        show('messages');
      } else stream.current?.bring(messageId, true);
    },
    [held, around, layout, shows, show],
  );
  useEffect(() => {
    if (shows !== 'messages' || !asked.current) return;
    const messageId = asked.current;
    asked.current = null;
    requestAnimationFrame(() => stream.current?.bring(messageId, false));
  }, [shows]);

  const became = useMemo(() => {
    const by = new Map<string, RecordedView[]>();
    for (const one of recorded.data?.records ?? []) for (const m of one.messages) by.set(m.id, [...(by.get(m.id) ?? []), one]);
    return by;
  }, [recorded.data]);

  const open = useCallback(
    (what: Opened) => {
      const from = what.is === 'turn' ? what.from : null;
      const card = from && cards.find((one) => ('proposalId' in from ? one.id === from.proposalId : one.messageIds[0] === from.messageId));
      setOpened({ what, kind: card?.draft.kind ?? 'commitment' });
    },
    [cards],
  );
  const shut = useShut(opened, setOpened);

  // The first message of all is seen from its press on, and so is a first one that wasn't sent.
  const unsent = outbox.useAll(useOutboxPlace()).length > 0;
  const empty = !held.messages.length && !held.hasOlder && !unsent;
  // The cards keep their column while none waits, so nothing moves across the page as the last is dealt with.
  const beside = wide && !empty && shows === 'messages';
  const talk: Talk = { w, projectId: project.id, held, waiting: waiting.data ?? null, became, beside, manages, keeps: manages && held.channel.may.write, acts, lit, to, open, answer: setAnswering };

  // Each press goes on to the next of them, in the order of the messages.
  const next = useRef(0);
  const inOrder = useMemo(() => {
    const place = new Map(everyMessage(held).map((m, i) => [m.id, i]));
    return cards.map((card) => card.messageIds[0]!).sort((a, b) => (place.get(a) ?? -1) - (place.get(b) ?? -1));
  }, [cards, held]);
  const goNext = () => {
    const id = inOrder[next.current % inOrder.length];
    next.current += 1;
    if (!id) return;
    to(id);
    const card = cards.find((one) => one.messageIds[0] === id);
    if (card) tell(card.title);
  };

  const keys = useKeysRoom(phone);
  const tabs = useTabBarTop();
  // Where letters are large or the window low, the head goes with the messages and the writing box keeps its place.
  const goes = scale >= LARGE || window.height < LOW;
  const reading = waiting.data?.deputy.reading;
  const stopped = reading?.failed && !reading.running;
  const waits = !waiting.data || !does ? null : cards.length ? (
    <Acts>
      <Act small onPress={goNext}>
        {w.waitLine(cards.length, does, layout !== 'desktop')}
      </Act>
    </Acts>
  ) : empty || (phone && !reading?.running && !stopped) ? null : (
    <Words as="note" tone="mute">
      {reading?.running ? w.records.waiting.reading : stopped ? w.records.waiting.stopped : w.waitLine(0, does, false)}
    </Words>
  );
  // A phone has one line for all of it, and only what Deputy left undone takes one of its own.
  const under = phone && !cards.length && stopped;
  // Where the page's head keeps its place it stands on the ground, over the tile. On a phone, and where it goes with the messages, it is the tile's first line.
  const heads = !phone && !goes;
  const says = (
    <>
      <BenchLine name={w.conversation.title} beside={waits && !under ? <View style={{ flexShrink: 1 }}>{waits}</View> : null} end={<Tools shows={shows} show={show} empty={empty} />} />
      {under ? <View style={{ paddingBottom: 8 }}>{waits}</View> : null}
    </>
  );
  const line = heads ? null : (
    <>
      {says}
      <Rule />
    </>
  );
  const notices = shows === 'messages' ? <Notices /> : null;
  const top = (
    <View>
      {line}
      {notices}
    </View>
  );
  const streams = shows === 'messages' && !empty;
  // On a phone the line goes as one reads back and comes as one turns to the newest again. What is announced and not read yet stays.
  const folds = phone && streams && !goes;
  const { archived } = held;
  const below = (
    <View style={beside ? { flexDirection: 'row', gap: APART, alignItems: 'flex-start' } : null}>
      <View style={beside ? { flex: 1, minWidth: 0 } : null}>
        <Write to={answering} />
      </View>
      <View style={beside ? { width: CARDS } : null}>
        <ReadBy />
      </View>
    </View>
  );
  const round = { borderTopStartRadius: space.radius, borderTopEndRadius: space.radius, ...(phone ? null : { borderBottomStartRadius: space.radius, borderBottomEndRadius: space.radius }) };
  return (
    <TalkContext.Provider value={talk}>
      <PageArea page={page}>
        <View style={{ flex: 1, direction: dir }}>
          <UnderTheBar held={phone}>
            <View {...slides} style={{ flex: 1, minHeight: 0, paddingStart: start, paddingEnd: far, paddingTop: phone ? 6 : heads ? 0 : 12, paddingBottom: phone ? 0 : 12 }}>
              {heads ? <View style={{ paddingTop: over - 11, paddingHorizontal: sides, paddingBottom: 12 }}>{says}</View> : null}
              <ToolTile width={width} pad={space.pad} style={[round, { flex: 1, minHeight: 0, paddingTop: phone ? 4 : 10, paddingBottom: phone ? (keys.open ? 8 + keys.behind : tabs + (archived || !streams ? 14 : 2)) : 16 }]}>
                <View {...measured} style={{ flex: 1, minHeight: 0 }}>
                  {goes || folds ? null : top}
                  {!streams ? (
                    <Flow head={goes ? top : null}>
                      {shows === 'recorded' ? (
                        <>
                          {phone ? (
                            <Acts>
                              <Act small onPress={() => show('messages')}>
                                {w.menu.messages}
                              </Act>
                            </Acts>
                          ) : null}
                          <Recorded read={recorded} />
                        </>
                      ) : (
                        <First />
                      )}
                    </Flow>
                  ) : (
                    <Folding on={folds && !keys.open} line={line} notices={notices}>
                      {(cover, follow) => <Stream channel={channel} handle={stream} head={goes ? top : null} cover={cover} follow={follow} />}
                    </Folding>
                  )}
                  {archived || shows === 'recorded' ? null : (
                    <View {...OFF_PAPER} style={{ paddingTop: 8 }}>
                      <View pointerEvents="none" style={{ position: 'absolute', bottom: '100%', start: 0, end: 0 }}>
                        <Fade height={FADE} over={FADE} />
                      </View>
                      {below}
                    </View>
                  )}
                </View>
              </ToolTile>
            </View>
          </UnderTheBar>
          {opened ? <Over opened={opened} onClose={shut} /> : null}
        </View>
      </PageArea>
    </TalkContext.Provider>
  );
}

function Rule() {
  const { c } = useLook();
  return <View style={{ height: 1, backgroundColor: c.hair }} />;
}

/**
 * On a phone the page's line stands over the messages and folds as one reads back, so they have its room; it comes as one
 * turns towards the newest, and for the keyboard. What is announced and not read yet moves up under the bar and stays.
 */
function Folding({ on, line, notices, children }: { on: boolean; line: ReactNode; notices: ReactNode; children: (cover: number, follow: Follow) => ReactNode }) {
  const { c } = useLook();
  const [tall, setTall] = useState({ line: 0, whole: 0 });
  const { away, unfold, follow } = useFolding(on, tall.line, true);
  const goes = useAnimatedStyle(() => ({ transform: [{ translateY: -away.get() }] }));
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      {children(on ? tall.whole : 0, follow)}
      {on ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, start: -LEAN, end: -LEAN, overflow: 'hidden' }}>
          <Animated.View onFocus={unfold} onLayout={(e) => setTall((was) => ({ ...was, whole: e.nativeEvent.layout.height }))} style={[{ paddingHorizontal: LEAN, backgroundColor: c.paper }, goes]}>
            <View onLayout={(e) => setTall((was) => ({ ...was, line: e.nativeEvent.layout.height }))}>{line}</View>
            {notices}
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

/** What is no conversation: a list, or the words before one begins. It scrolls as any page does. */
function Flow({ head, children }: { head: ReactNode; children: ReactNode }) {
  const scroller = useScroller();
  return (
    <ScrollView ref={scroller} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}>
      {head}
      <View style={{ flex: 1, paddingTop: 12 }}>{children}</View>
    </ScrollView>
  );
}

/** The panel that is open over the page. */
function Over({ opened: { what, kind }, onClose }: { opened: { what: Opened; kind: RecordKind }; onClose: () => void }) {
  const { to } = useTalk();
  switch (what.is) {
    case 'turn':
      return <TurnInto key={JSON.stringify(what.from)} from={what.from} first={kind} onClose={onClose} />;
    case 'said':
      return <SaidElsewhere onClose={onClose} />;
    case 'announce':
      return <Announce onClose={onClose} />;
    case 'files':
      return <FilesAndPins onClose={onClose} to={to} />;
    case 'find':
      return <Find onClose={onClose} to={to} />;
    case 'photo':
      return <Photo key={what.file.id} file={what.file} onClose={onClose} />;
    case 'keep':
      return <Keep key={what.files[0]!.id} files={what.files} onClose={onClose} />;
    case 'remove':
      return <Remove key={what.said.id} said={what.said} onClose={onClose} />;
  }
}

/** Whether Deputy reads the channel, as something to choose: nothing where this copy has no Deputy, or for whoever doesn't run the channel. */
function useDeputyWay() {
  const { w, held, acts } = useTalk();
  const { deputyReads, may } = held.channel;
  if (!held.deputy || !may.run) return null;
  return { words: deputyReads ? w.readBy.stop : w.readBy.start, icon: deputyReads ? EyeSlashIcon : EyeIcon, onPress: () => void acts.deputyReads(!deputyReads) };
}

/** The line's other end: the two views, announcing for the manager, and everything done with the channel as a whole. A phone has all of it in the one menu, with what is announced and was read. */
function Tools({ shows, show, empty }: { shows: 'messages' | 'recorded'; show: (next: 'messages' | 'recorded') => void; empty: boolean }) {
  const { layout } = useLook();
  const { w, held, open, to } = useTalk();
  const { may, teamsUrl } = held.channel;
  const deputy = useDeputyWay();
  const phone = layout === 'phone';
  const groups: MenuWay[][] = [
    phone && !empty ? [shows === 'messages' ? { words: w.menu.recorded, icon: ListChecksIcon, onPress: () => show('recorded') } : { words: w.menu.messages, icon: ChatCircleTextIcon, onPress: () => show('messages') }] : [],
    phone ? announcements(held).lines.map((said) => ({ words: w.announcedUntil(said.announcement!.until), icon: MegaphoneIcon, onPress: () => to(said.id) })) : [],
    [
      ...(phone && may.run ? [{ words: w.announce, icon: MegaphoneIcon, onPress: () => open({ is: 'announce' as const }) }] : []),
      ...(may.write ? [{ words: w.conversation.said.action, icon: QuotesIcon, onPress: () => open({ is: 'said' }) }] : []),
      { words: w.menu.files, icon: PushPinIcon, onPress: () => open({ is: 'files' }) },
      { words: w.menu.find, icon: MagnifyingGlassIcon, onPress: () => open({ is: 'find' }) },
      ...(teamsUrl ? [{ words: w.conversation.details.openInTeams, icon: ArrowUpRightIcon, directional: true, onPress: () => void Linking.openURL(teamsUrl) }] : []),
    ],
    phone && deputy ? [deputy] : [],
  ];
  return (
    <>
      {phone || empty ? null : (
        <Filter
          small
          label={w.views.label}
          kinds={[
            { id: 'messages', words: w.views.messages },
            { id: 'recorded', words: w.views.recorded },
          ]}
          chosen={shows}
          onChoose={show}
        />
      )}
      {!may.run || phone ? null : layout === 'desktop' ? (
        <View style={{ marginStart: 18, marginEnd: 6 }}>
          <Acts>
            <Act small onPress={() => open({ is: 'announce' })}>
              {w.announce}
            </Act>
          </Acts>
        </View>
      ) : (
        <Tool icon={MegaphoneIcon} label={w.announce} onPress={() => open({ is: 'announce' })} />
      )}
      <View style={{ marginEnd: -10 }}>
        <Menu label={w.more} groups={groups} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} />
      </View>
    </>
  );
}

/** What was announced and still stands: whole until the reader has seen it, and then one line that goes to it, which a phone has in its menu. */
function Notices() {
  const { layout } = useLook();
  const { held } = useTalk();
  const { whole, lines } = announcements(held);
  return (
    <>
      {whole.map((said) => (
        <Notice key={said.id} said={said} />
      ))}
      {(layout === 'phone' ? [] : lines).map((said) => (
        <NoticeLine key={said.id} said={said} />
      ))}
    </>
  );
}

function Notice({ said }: { said: Said }) {
  const { c } = useLook();
  const { w, acts } = useTalk();
  const why = acts.why(said.id);
  return (
    <View role="region" aria-label={w.conversation.announcement.name} style={{ borderBottomWidth: 1, borderColor: c.hair, paddingVertical: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <View style={{ paddingTop: 1 }}>
        <Icon icon={MegaphoneIcon} size={20} color={c.ink} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="small" tone="mute">
          {w.announcedBy(said.author, said.announcement!.until)}
        </Words>
        <SaidWords said={said} small />
        {why ? <NotSaved {...why} /> : null}
      </View>
      <Acts>
        <Act small onPress={() => void acts.gotIt(said)}>
          {w.conversation.announcement.gotIt}
        </Act>
      </Acts>
    </View>
  );
}

function NoticeLine({ said }: { said: Said }) {
  const { c, locale, scale } = useLook();
  const { w, to } = useTalk();
  // Beside its day there is room for the start of its words.
  const beside = scale < LARGE;
  const words = lineOf(locale, said, w.conversation.message.closedRecord);
  return (
    <Target to={{ onPress: () => to(said.id) }} ring="inside" style={{ borderBottomWidth: 1, borderColor: c.hair, minHeight: 46, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {({ hovered }) => (
        <>
          <Icon icon={MegaphoneIcon} size={20} color={c.ink} />
          <Words as="note" weight="500" style={[beside ? null : { flex: 1, minWidth: 0 }, hovered ? { textDecorationLine: 'underline' } : null]}>
            {w.announcedUntil(said.announcement!.until)}
          </Words>
          {beside ? (
            <Words as="note" tone="mute" record={1} style={{ flex: 1, minWidth: 0 }}>
              {words}
            </Words>
          ) : null}
          <Icon icon={CaretRightIcon} weight="bold" size={12} directional color={c.mute} />
        </>
      )}
    </Target>
  );
}

/** Before anything is said: what the page is for, and the one thing to begin with besides writing. */
function First() {
  const { w, held, open } = useTalk();
  return (
    <View style={{ flex: 1, justifyContent: 'center', maxWidth: 460, gap: 8, paddingVertical: 24 }}>
      <Words as="name" heading={2}>
        {w.empty.title}
      </Words>
      <Words tone="mute">{w.empty.body}</Words>
      {held.channel.may.write ? (
        <Acts>
          <Act small onPress={() => open({ is: 'said' })}>
            {w.conversation.said.action}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

/** Who reads what is written here, before it is written. On a phone the line itself opens the choice of whether Deputy does. */
function ReadBy() {
  const { w, held, beside, acts } = useTalk();
  const deputy = useDeputyWay();
  const { layout } = useLook();
  const deputyReads = held.deputy && held.channel.deputyReads;
  const others = held.readers.filter((r) => r.personId !== held.me.personId).map((r) => r.name);
  const long = layout !== 'phone' && others.length <= 6;
  const why = acts.why('deputy');
  if (layout === 'phone') {
    const words = deputyReads ? w.readBy.teamAndDeputy : w.readBy.team;
    return (
      <>
        {deputy ? <Menu label={words} groups={[[deputy]]} button={(way) => <ReadByLine words={words} to={way} />} /> : <ReadByLine words={words} />}
        {why ? <NotSaved {...why} /> : null}
      </>
    );
  }
  return (
    <View style={beside ? { gap: 0 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 20, minHeight: 44 }}>
      <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
        {long && others.length ? w.readers(others, deputyReads) : deputyReads ? w.readBy.teamAndDeputy : w.readBy.team}
      </Words>
      {deputy ? (
        <Acts>
          <Act small onPress={deputy.onPress}>
            {deputy.words}
          </Act>
        </Acts>
      ) : null}
      {why ? <NotSaved {...why} /> : null}
    </View>
  );
}

function ReadByLine({ words, to }: { words: string; to?: Press }) {
  const { c } = useLook();
  const line = (
    <>
      <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
        {words}
      </Words>
      {to ? <Icon icon={CaretDownIcon} weight="bold" size={10} color={c.mute} /> : null}
    </>
  );
  const stands = { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 } as const;
  return to ? (
    <Target to={to} style={stands}>
      {line}
    </Target>
  ) : (
    <View style={stands}>{line}</View>
  );
}
