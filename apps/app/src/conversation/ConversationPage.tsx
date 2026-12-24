import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { readsTeamChannel, type RecordKind } from '@almodeer/domain';
import { talkWords } from '@almodeer/i18n';
import { Act, Acts, Filter, Ground, Loading, Menu, NotLoaded, NotSaved, NotShared, Target, Tool, UnderTheBar, useInFrame, useLook, useScroller, useTabBarTop, useTell, Workbench, Words, type MenuWay } from '../kit';
import { PageArea, usePageWidth } from '../kit/Brief';
import { Fade } from '../kit/Fade';
import { useKeysRoom } from '../kit/frame/useKeysRoom';
import { BenchLine } from '../kit/Workbench';
import { httpStatus, useTRPC } from '../lib/trpc';
import { useSession, type ProjectSummary } from '../state/session';
import { Icon } from '../ui/Icon';
import { ArrowUpRightIcon, CaretRightIcon, ChatCircleTextIcon, DotsThreeIcon, ListChecksIcon, MagnifyingGlassIcon, MegaphoneIcon, PushPinIcon, QuotesIcon } from '../ui/icons';
import { useChannel, useKept, type RecordedView } from './data';
import { announcements, everyMessage, type Held, type Said } from './hold';
import { Announce, FilesAndPins, Find, Photo, Remove, SaidElsewhere } from './Panels';
import { lineOf } from './record';
import { Recorded } from './Recorded';
import { SaidWords } from './Saying';
import { APART, CARDS, Stream, type StreamHandle } from './Stream';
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

function Channel({ project, held, channel, around, at }: { project: ProjectSummary; held: Held; channel: ReturnType<typeof useChannel>; around: (messageId: string | null) => void; at: string | null }) {
  const { c, columns, dir, layout, locale, scale, window } = useLook();
  const { projectRole } = useSession();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const router = useRouter();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const tell = useTell();
  const w = useMemo(() => talkWords(locale, held.today, held.timeZone), [locale, held.today, held.timeZone]);
  const { waiting, recorded } = useKept(project.id);
  const acts = useActs(project.id, w, channel);
  const { page, measure } = usePageWidth();
  const phone = layout === 'phone';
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
  const shut = useCallback(() => setOpened(null), []);

  const empty = !held.messages.length && !held.hasOlder;
  // The cards keep their column while none waits, so nothing moves across the page as the last is dealt with.
  const beside = wide && !empty && shows === 'messages';
  const talk: Talk = { w, projectId: project.id, held, waiting: waiting.data ?? null, became, beside, manages, acts, lit, to, open, answer: setAnswering };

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
  const waits = !waiting.data || !does ? null : cards.length ? (
    <Acts>
      <Act small onPress={goNext}>
        {w.waitLine(cards.length, does, layout === 'tablet')}
      </Act>
    </Acts>
  ) : empty ? null : (
    <Words as="note" tone="mute">
      {waiting.data.deputy.reading?.running ? w.records.waiting.reading : waiting.data.deputy.reading?.failed ? w.records.waiting.stopped : w.waitLine(0, does, false)}
    </Words>
  );
  const top = (
    <View>
      <BenchLine
        name={w.conversation.title}
        beside={phone ? null : waits}
        end={<Tools shows={shows} show={show} empty={empty} />}
      />
      {phone && waits ? <View style={{ marginTop: -4, marginBottom: 6 }}>{waits}</View> : null}
      <View style={{ height: 1, backgroundColor: c.hair }} />
      {shows === 'messages' ? <Notices /> : null}
    </View>
  );
  const archived = held.archived;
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
  const side = phone ? { paddingStart: columns.start, paddingEnd: columns.end } : { marginStart: columns.start, marginEnd: columns.end, maxWidth: columns.max };
  return (
    <TalkContext.Provider value={talk}>
      <PageArea page={page}>
        <Ground of="paper" style={{ flex: 1, direction: dir }}>
          <UnderTheBar held={phone}>
            <View style={[{ flex: 1, minHeight: 0, paddingTop: phone ? 4 : 12, paddingBottom: phone ? (keys.open ? 8 + keys.behind : tabs + 14) : 18 }, side]}>
              <View onLayout={measure} style={{ flex: 1, minHeight: 0 }}>
                {goes ? null : top}
                {shows === 'recorded' || empty ? (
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
                  <Stream channel={channel} handle={stream} head={goes ? top : null} />
                )}
                {archived || shows === 'recorded' ? null : (
                  <View style={{ paddingTop: 8 }}>
                    <View pointerEvents="none" style={{ position: 'absolute', bottom: '100%', start: 0, end: 0 }}>
                      <Fade height={FADE} over={FADE} />
                    </View>
                    {below}
                  </View>
                )}
              </View>
            </View>
          </UnderTheBar>
          {opened ? <Over opened={opened} onClose={shut} /> : null}
        </Ground>
      </PageArea>
    </TalkContext.Provider>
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
      return <Photo file={what.file} onClose={onClose} />;
    case 'remove':
      return <Remove said={what.said} onClose={onClose} />;
  }
}

/** The line's other end: the two views, announcing for the manager, and everything done with the channel as a whole. */
function Tools({ shows, show, empty }: { shows: 'messages' | 'recorded'; show: (next: 'messages' | 'recorded') => void; empty: boolean }) {
  const { layout } = useLook();
  const { w, held, open } = useTalk();
  const { may, teamsUrl } = held.channel;
  const phone = layout === 'phone';
  const groups: MenuWay[][] = [
    phone && !empty ? [shows === 'messages' ? { words: w.menu.recorded, icon: ListChecksIcon, onPress: () => show('recorded') } : { words: w.menu.messages, icon: ChatCircleTextIcon, onPress: () => show('messages') }] : [],
    [
      ...(may.write ? [{ words: w.conversation.said.action, icon: QuotesIcon, onPress: () => open({ is: 'said' }) }] : []),
      { words: w.menu.files, icon: PushPinIcon, onPress: () => open({ is: 'files' }) },
      { words: w.menu.find, icon: MagnifyingGlassIcon, onPress: () => open({ is: 'find' }) },
      ...(teamsUrl ? [{ words: w.conversation.details.openInTeams, icon: ArrowUpRightIcon, directional: true, onPress: () => void Linking.openURL(teamsUrl) }] : []),
    ],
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
      {!may.run ? null : layout === 'desktop' ? (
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

/** What was announced and still stands: whole until the reader has seen it, and then one line that goes to it. */
function Notices() {
  const { held } = useTalk();
  const { whole, lines } = announcements(held);
  return (
    <>
      {whole.map((said) => (
        <Notice key={said.id} said={said} />
      ))}
      {lines.map((said) => (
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
  const { c, layout, locale, scale } = useLook();
  const { w, to } = useTalk();
  // Beside its day there is room for the start of its words.
  const beside = layout !== 'phone' && scale < LARGE;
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

/** Who reads what is written here, before it is written. */
function ReadBy() {
  const { w, held, beside, acts } = useTalk();
  const { layout } = useLook();
  const { deputyReads, may } = held.channel;
  const others = held.readers.filter((r) => r.personId !== held.me.personId).map((r) => r.name);
  const long = layout !== 'phone' && others.length <= 6;
  const why = acts.why('deputy');
  return (
    <View style={beside ? { gap: 0 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 20, minHeight: 44 }}>
      <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
        {long && others.length ? w.readers(others, deputyReads) : deputyReads ? w.readBy.teamAndDeputy : w.readBy.team}
      </Words>
      {may.run ? (
        <Acts>
          <Act small onPress={() => void acts.deputyReads(!deputyReads)}>
            {deputyReads ? w.readBy.stop : w.readBy.start}
          </Act>
        </Acts>
      ) : null}
      {why ? <NotSaved {...why} /> : null}
    </View>
  );
}
